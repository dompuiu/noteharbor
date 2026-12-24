import keyboardModule, { type Direction } from "./keyboard";
import { useEffect, useLayoutEffect, useRef } from "react";
import type DomainTypes from "../types/domain";
import type { PreviewItem } from "./slideshow-preview";
import editableElementModule from "./editable-element";
import trapTabKey from "./dialog-focus";

// The room's global shortcuts. A modified arrow is inert and left for the
// Platform; the editable counter and a focused control keep their own keys.
const KEY_SCROLL_STEP = 80,
  { directionOf, hasModifierPressed, isNativeControl } = keyboardModule,
  { isEditableElement } = editableElementModule,
  doesRunOptionalNoteAction = function doesRunOptionalNoteAction(
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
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
    return options.previewItems.find((item) => {
      const isReturnValue =
        (item.kind === "front" || item.kind === "back") &&
        (item.thumb === undefined ||
          item.thumb === "" ||
          !options.failedPlateSources.has(item.thumb));
      return isReturnValue;
    });
  },
  preparePreviewOpen = function preparePreviewOpen(
    event: LockedDOMKeyboardEvent,
    options: SlideshowKeyOptions,
  ): void {
    options.cancelMove();
    event.preventDefault();
  },
  shouldHandleEscapeRule = function shouldHandleEscapeRule(
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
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
  // A focused control owns Enter/Space: the browser activates it instead of
  // The slideshow opening the preview.
  shouldHandleOpenPreviewRule = function shouldHandleOpenPreviewRule(
    event: LockedDOMKeyboardEvent,
    _direction: Direction | undefined,
    options: SlideshowKeyOptions,
  ): boolean {
    if (event.key !== "Enter" && event.key !== " ") {
      return false;
    }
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
  slideshowRules: Rule[] = [
    shouldHandleEscapeRule,
    shouldHandleNoteActionRule,
    shouldHandleHorizontalRule,
    shouldHandleJumpRule,
    shouldHandleScrollRule,
    shouldHandleOpenPreviewRule,
  ],
  // A modified arrow (or `h/j/k/l` alias) is inert and left for the platform.
  // Only the arrows are affected: a bare Shift must not swallow
  // Shift+Enter/Space/Home/End, which keep their own meaning.
  runSlideshowKey = function runSlideshowKey(
    event: LockedDOMKeyboardEvent,
    options: SlideshowKeyOptions,
  ): void {
    const direction = directionOf(event);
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
  handleSlideshowKeyDown = function handleSlideshowKeyDown(
    event: LockedDOMKeyboardEvent,
    optionsReference: LockedReferenceObject<SlideshowKeyOptions>,
  ): void {
    const { current } = optionsReference;
    if (
      !current.enabled ||
      current.previewOpen ||
      event.defaultPrevented ||
      trapTabKey(event, current.screenRef.current ?? undefined) ||
      isEditableElement(event.target)
    ) {
      return;
    }
    runSlideshowKey(event, current);
  },
  // The listener subscribes once and reads the latest options through a ref,
  // So a note move or a pan re-render does not tear down the window handler.
  useSlideshowKeys = function useSlideshowKeys(
    options: SlideshowKeyOptions,
  ): void {
    const optionsReference = useRef(options);
    useLayoutEffect(() => {
      optionsReference.current = options;
    });
    useEffect(() => {
      const onKeyDown = function onKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        handleSlideshowKeyDown(event, optionsReference);
      };
      addEventListener("keydown", onKeyDown);
      return (): void => {
        removeEventListener("keydown", onKeyDown);
      };
    }, []);
  };

interface SlideshowKeyOptions {
  readonly cancelMove: () => void;
  readonly currentIndex: number;
  readonly enabled: boolean;
  readonly failedPlateSources: Readonly<Set<string>>;
  readonly move: (offset: number) => void;
  readonly note: DomainTypes.Note | undefined;
  readonly notesLength: number;
  readonly onAdd?: (noteId: number) => void;
  readonly onChangeIndex: (position: number) => void;
  readonly onClose: () => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onOpenPreview?: (noteId: number, kind: string) => void;
  readonly previewItems: readonly PreviewItem[];
  readonly previewOpen: boolean;
  readonly readOnly: boolean;
  readonly screenRef: LockedReferenceObject<LockedHTMLElement | null>;
}

type Rule = (
  event: LockedDOMKeyboardEvent,
  direction: Direction | undefined,
  options: SlideshowKeyOptions,
) => boolean;

export default useSlideshowKeys;
