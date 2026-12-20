import { directionOf, hasModifierPressed, isNativeControl } from "./keyboard";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { Direction } from "./keyboard";
import type { Note } from "../types/domain";
import type { PreviewItem } from "./slideshowPreview";
import type { RefObject } from "react";
import { isEditableElement } from "./editableElement";
import { trapTabKey } from "./dialogFocus";

let escapeRule = function escapeRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (event.key !== "Escape") {
      return false;
    }

    options.cancelMove();
    options.onClose();
    return true;
  },
  noteActionRule = function noteActionRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (!options.note || options.readOnly) {
      return false;
    }

    if (event.key === "a" && options.onAdd) {
      event.preventDefault();
      options.onAdd(options.note.id);
      return true;
    }

    if (event.key === "e" && options.onEdit) {
      event.preventDefault();
      options.onEdit(options.note.id);
      return true;
    }

    return false;
  },
  horizontalRule = function horizontalRule(
    event: KeyboardEvent,
    direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (direction === "right") {
      options.move(1);
      return true;
    }

    if (direction === "left") {
      options.move(-1);
      return true;
    }

    return false;
  },
  jumpRule = function jumpRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (event.key !== "Home" && event.key !== "End") {
      return false;
    }

    let targetIndex;
    if (event.key === "Home") {
      targetIndex = 0;
    } else {
      targetIndex = options.notesLength - 1;
    }

    if (targetIndex === options.currentIndex) {
      return true;
    }

    options.cancelMove();
    event.preventDefault();
    options.onChangeIndex(targetIndex);
    return true;
  },
  scrollRule = function scrollRule(
    event: KeyboardEvent,
    direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (direction !== "down" && direction !== "up") {
      return false;
    }

    const screen = options.screenRef.current;

    if (screen && screen.scrollHeight > screen.clientHeight + 1) {
      event.preventDefault();
      let topValue;
      if (direction === "down") {
        topValue = KEY_SCROLL_STEP;
      } else {
        topValue = -KEY_SCROLL_STEP;
      }
      screen.scrollBy({
        top: topValue,
      });
    }

    return true;
  },
  openPreviewRule = function openPreviewRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (event.key !== "Enter" && event.key !== " ") {
      return false;
    }

    // A focused control owns Enter/Space: the browser activates it instead of
    // The slideshow opening the preview.
    if (isNativeControl(event.target ?? undefined)) {
      return true;
    }

    if (!options.note) {
      return true;
    }

    const openableItem = options.previewItems.find(
      (item) =>
        (item.kind === "front" || item.kind === "back") &&
        (!item.thumb || !options.failedPlateSources.has(item.thumb)),
    );

    if (!openableItem) {
      return true;
    }

    options.cancelMove();
    event.preventDefault();
    options.onOpenPreview?.(options.note.id, openableItem.kind);
    return true;
  },
  KEY_SCROLL_STEP = 80,
  slideshowRules: Rule[] = [
    escapeRule,
    noteActionRule,
    horizontalRule,
    jumpRule,
    scrollRule,
    openPreviewRule,
  ];

// The room's global shortcuts. A modified arrow is inert and left for the
// Platform; the editable counter and a focused control keep their own keys.
export const useSlideshowKeys = function useSlideshowKeys(
  options: SlideshowKeyOptions,
): void {
  // The listener subscribes once and reads the latest options through a ref,
  // So a note move or a pan re-render does not tear down the window handler.
  const optionsRef = useRef(options);

  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    const onKeyDown = function onKeyDown(event: KeyboardEvent): void {
      const { current } = optionsRef;

      if (!current.enabled || current.previewOpen || event.defaultPrevented) {
        return;
      }

      // Tab stays in the room; a sibling dialog keeps its own walk.
      if (trapTabKey(event, current.screenRef.current ?? undefined)) {
        return;
      }

      // The editable counter in the top bar owns its own keys while focused.
      if (isEditableElement(event.target)) {
        return;
      }

      {
        const direction = directionOf(event);

        // A modified arrow (or `h/j/k/l` alias) is inert and left for the
        // Platform. Only the arrows are affected: a bare Shift must not swallow
        // Shift+Enter/Space/Home/End, which keep their own meaning.
        if (direction && (hasModifierPressed(event) || event.shiftKey)) {
          return;
        }

        if (hasModifierPressed(event)) {
          return;
        }

        for (const rule of slideshowRules) {
          if (rule(event, direction, current)) {
            return;
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};

export interface SlideshowKeyOptions {
  cancelMove: () => void;
  currentIndex: number;
  enabled: boolean;
  failedPlateSources: Set<string>;
  move: (offset: number) => void;
  note: Note | undefined;
  notesLength: number;
  onAdd?: (noteId: number) => void;
  onChangeIndex: (position: number) => void;
  onClose: () => void;
  onEdit?: (noteId: number) => void;
  onOpenPreview?: (noteId: number, kind: string) => void;
  previewItems: PreviewItem[];
  previewOpen: boolean;
  readOnly: boolean;
  screenRef: RefObject<HTMLElement | null>;
}

type Rule = (
  event: KeyboardEvent,
  direction: Direction | undefined,
  options: SlideshowKeyOptions,
) => boolean;
