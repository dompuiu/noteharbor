import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import keyboardModule, { type Direction } from "./keyboard";
import type DomainTypes from "../types/domain";
import type { PreviewItem } from "./slideshow-preview";
import editableElementModule from "./editable-element";
import trapTabKey from "./dialog-focus";

// The room's global shortcuts. A modified arrow is inert and left for the
// Platform; the editable counter and a focused control keep their own keys.
const { directionOf, hasModifierPressed, isNativeControl } = keyboardModule,
  { isEditableElement } = editableElementModule,
  doesRunOptionalNoteAction = function doesRunOptionalNoteAction(
    event: KeyboardEvent,
    action: ((noteId: number) => void) | undefined,
    noteId: number,
  ): boolean {
    if (!action) {
      return false;
    }

    event.preventDefault();
    action(noteId);
    return true;
  },
  jumpTargetIndex = function jumpTargetIndex(
    event: KeyboardEvent,
    notesLength: number,
  ): number {
    if (event.key === "Home") {
      return 0;
    }
    return notesLength - 1;
  },
  scrollTopForDirection = function scrollTopForDirection(
    direction: "down" | "up",
  ): number {
    if (direction === "down") {
      return KEY_SCROLL_STEP;
    }
    return -KEY_SCROLL_STEP;
  },
  findOpenablePreviewItem = function findOpenablePreviewItem(
    options: SlideshowKeyOptions,
  ): PreviewItem | undefined {
    return options.previewItems.find(
      (item) =>
        (item.kind === "front" || item.kind === "back") &&
        (!item.thumb || !options.failedPlateSources.has(item.thumb)),
    );
  },
  preparePreviewOpen = function preparePreviewOpen(
    event: KeyboardEvent,
    options: SlideshowKeyOptions,
  ): void {
    options.cancelMove();
    event.preventDefault();
  },
  runSlideshowKey = function runSlideshowKey(
    event: KeyboardEvent,
    options: SlideshowKeyOptions,
  ): void {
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
      if (rule(event, direction, options)) {
        return;
      }
    }
  },
  shouldHandleEscapeRule = function shouldHandleEscapeRule(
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
  shouldHandleNoteActionRule = function shouldHandleNoteActionRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (!options.note || options.readOnly) {
      return false;
    }

    if (event.key === "a") {
      return doesRunOptionalNoteAction(event, options.onAdd, options.note.id);
    }

    if (event.key === "e") {
      return doesRunOptionalNoteAction(event, options.onEdit, options.note.id);
    }

    return false;
  },
  shouldHandleHorizontalRule = function shouldHandleHorizontalRule(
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
  shouldHandleJumpRule = function shouldHandleJumpRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (event.key !== "Home" && event.key !== "End") {
      return false;
    }

    const targetIndex = jumpTargetIndex(event, options.notesLength);

    if (targetIndex === options.currentIndex) {
      return true;
    }

    options.cancelMove();
    event.preventDefault();
    options.onChangeIndex(targetIndex);
    return true;
  },
  shouldHandleScrollRule = function shouldHandleScrollRule(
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
      screen.scrollBy({
        top: scrollTopForDirection(direction),
      });
    }

    return true;
  },
  shouldHandleOpenPreviewRule = function shouldHandleOpenPreviewRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (event.key !== "Enter" && event.key !== " ") {
      return false;
    }

    // A focused control owns Enter/Space: the browser activates it instead of
    // The slideshow opening the preview.
    if (isNativeControl(event.target ?? undefined) || !options.note) {
      return true;
    }

    const openableItem = findOpenablePreviewItem(options);

    if (!openableItem) {
      return true;
    }

    preparePreviewOpen(event, options);
    options.onOpenPreview?.(options.note.id, openableItem.kind);
    return true;
  },
  KEY_SCROLL_STEP = 80,
  slideshowRules: Rule[] = [
    shouldHandleEscapeRule,
    shouldHandleNoteActionRule,
    shouldHandleHorizontalRule,
    shouldHandleJumpRule,
    shouldHandleScrollRule,
    shouldHandleOpenPreviewRule,
  ],
  useSlideshowKeys = function useSlideshowKeys(
    options: SlideshowKeyOptions,
  ): void {
    // The listener subscribes once and reads the latest options through a ref,
    // So a note move or a pan re-render does not tear down the window handler.
    const optionsReference = useRef(options);

    useLayoutEffect(() => {
      optionsReference.current = options;
    });

    useEffect(() => {
      const onKeyDown = function onKeyDown(event: KeyboardEvent): void {
        const { current } = optionsReference;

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

        runSlideshowKey(event, current);
      };

      addEventListener("keydown", onKeyDown);

      return () => removeEventListener("keydown", onKeyDown);
    }, []);
  };

interface SlideshowKeyOptions {
  cancelMove: () => void;
  currentIndex: number;
  enabled: boolean;
  failedPlateSources: Set<string>;
  move: (offset: number) => void;
  note: DomainTypes.Note | undefined;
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

export default useSlideshowKeys;
