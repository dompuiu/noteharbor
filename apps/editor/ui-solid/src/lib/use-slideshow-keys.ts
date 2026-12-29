/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import { onSettled } from "solid-js";
import keyboardModule, { type Direction } from "./keyboard";
import type DomainTypes from "../types/domain";
import type { PreviewItem } from "./slideshow-preview";
import editableElementModule from "./editable-element";
import trapTabKey from "./dialog-focus";

type SlideshowNoteAction = (noteId: number) => void;
type SlideshowPreviewAction = (noteId: number, kind: string) => void;

interface SlideshowKeyOptions {
  readonly cancelMove: () => void;
  readonly currentIndex: number;
  readonly enabled: boolean;
  readonly failedPlateSources: Readonly<Set<string>>;
  readonly move: (offset: number) => void;
  readonly note: DomainTypes.Note | undefined;
  readonly notesLength: number;
  readonly onAdd?: SlideshowNoteAction;
  readonly onChangeIndex: (position: number) => void;
  readonly onClose: () => void;
  readonly onEdit?: SlideshowNoteAction;
  readonly onOpenPreview?: SlideshowPreviewAction;
  readonly previewItems: readonly PreviewItem[];
  readonly previewOpen: boolean;
  readonly readOnly: boolean;
  readonly screenRef: LockedReferenceObject<LockedHTMLElement | null>;
}
type SlideshowKeyRule = (
  event: LockedDOMKeyboardEvent,
  direction: Direction | undefined,
  options: SlideshowKeyOptions,
) => boolean;

const KEY_SCROLL_STEP = 80,
  { directionOf, hasModifierPressed, isNativeControl } = keyboardModule,
  { isEditableElement } = editableElementModule,
  doesRunOptionalNoteActionSolid = function doesRunOptionalNoteActionSolid(
    eventSolid: LockedDOMKeyboardEvent,
    actionSolid: ((noteId: number) => void) | undefined,
    noteIdSolid: number,
  ): boolean {
    if (!actionSolid) {
      return false;
    }
    eventSolid.preventDefault();
    actionSolid(noteIdSolid);
    return true;
  },
  jumpTargetIndexSolid = function jumpTargetIndexSolid(
    eventSolid: LockedDOMKeyboardEvent,
    notesLengthSolid: number,
  ): number {
    if (eventSolid.key === "Home") {
      return 0;
    }
    return notesLengthSolid - 1;
  },
  scrollTopForDirectionSolid = function scrollTopForDirectionSolid(
    directionSolid: "down" | "up",
  ): number {
    if (directionSolid === "down") {
      return KEY_SCROLL_STEP;
    }
    return -KEY_SCROLL_STEP;
  },
  findOpenablePreviewItemSolid = function findOpenablePreviewItemSolid(
    optionsSolid: SlideshowKeyOptions,
  ): PreviewItem | undefined {
    return optionsSolid.previewItems.find((itemSolid) => {
      const isReturnValueSolid =
        (itemSolid.kind === "front" || itemSolid.kind === "back") &&
        (itemSolid.thumb === undefined ||
          itemSolid.thumb === "" ||
          !optionsSolid.failedPlateSources.has(itemSolid.thumb));
      return isReturnValueSolid;
    });
  },
  preparePreviewOpenSolid = function preparePreviewOpenSolid(
    eventSolid: LockedDOMKeyboardEvent,
    optionsSolid: SlideshowKeyOptions,
  ): void {
    optionsSolid.cancelMove();
    eventSolid.preventDefault();
  },
  shouldHandleEscapeRuleSolid = function shouldHandleEscapeRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: SlideshowKeyOptions,
  ): boolean {
    if (eventSolid.key !== "Escape") {
      return false;
    }
    optionsSolid.cancelMove();
    optionsSolid.onClose();
    return true;
  },
  shouldHandleNoteActionRuleSolid = function shouldHandleNoteActionRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: SlideshowKeyOptions,
  ): boolean {
    if (!optionsSolid.note || optionsSolid.readOnly) {
      return false;
    }
    if (eventSolid.key === "a") {
      return doesRunOptionalNoteActionSolid(
        eventSolid,
        optionsSolid.onAdd,
        optionsSolid.note.id,
      );
    }
    if (eventSolid.key === "e") {
      return doesRunOptionalNoteActionSolid(
        eventSolid,
        optionsSolid.onEdit,
        optionsSolid.note.id,
      );
    }
    return false;
  },
  shouldHandleHorizontalRuleSolid = function shouldHandleHorizontalRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    directionSolid: Direction | undefined,
    optionsSolid: SlideshowKeyOptions,
  ): boolean {
    if (directionSolid === "right") {
      optionsSolid.move(1);
      return true;
    }
    if (directionSolid === "left") {
      optionsSolid.move(-1);
      return true;
    }
    return false;
  },
  shouldHandleJumpRuleSolid = function shouldHandleJumpRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: SlideshowKeyOptions,
  ): boolean {
    if (eventSolid.key !== "Home" && eventSolid.key !== "End") {
      return false;
    }
    const targetIndexSolid = jumpTargetIndexSolid(
      eventSolid,
      optionsSolid.notesLength,
    );
    if (targetIndexSolid === optionsSolid.currentIndex) {
      return true;
    }
    optionsSolid.cancelMove();
    eventSolid.preventDefault();
    optionsSolid.onChangeIndex(targetIndexSolid);
    return true;
  },
  shouldHandleScrollRuleSolid = function shouldHandleScrollRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    directionSolid: Direction | undefined,
    optionsSolid: SlideshowKeyOptions,
  ): boolean {
    if (directionSolid !== "down" && directionSolid !== "up") {
      return false;
    }
    const screenSolid = optionsSolid.screenRef.current;
    if (
      screenSolid &&
      screenSolid.scrollHeight > screenSolid.clientHeight + 1
    ) {
      eventSolid.preventDefault();
      screenSolid.scrollBy({
        top: scrollTopForDirectionSolid(directionSolid),
      });
    }
    return true;
  },
  shouldHandleOpenPreviewRuleSolid = function shouldHandleOpenPreviewRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: SlideshowKeyOptions,
  ): boolean {
    if (eventSolid.key !== "Enter" && eventSolid.key !== " ") {
      return false;
    }
    if (isNativeControl(eventSolid.target ?? undefined) || !optionsSolid.note) {
      return true;
    }
    const openableItemSolid = findOpenablePreviewItemSolid(optionsSolid);
    if (!openableItemSolid) {
      return true;
    }
    preparePreviewOpenSolid(eventSolid, optionsSolid);
    optionsSolid.onOpenPreview?.(optionsSolid.note.id, openableItemSolid.kind);
    return true;
  },
  slideshowRulesSolid: readonly SlideshowKeyRule[] = [
    shouldHandleEscapeRuleSolid,
    shouldHandleNoteActionRuleSolid,
    shouldHandleHorizontalRuleSolid,
    shouldHandleJumpRuleSolid,
    shouldHandleScrollRuleSolid,
    shouldHandleOpenPreviewRuleSolid,
  ],
  runSlideshowKeySolid = function runSlideshowKeySolid(
    eventSolid: LockedDOMKeyboardEvent,
    optionsSolid: SlideshowKeyOptions,
  ): void {
    const directionSolid = directionOf(eventSolid);
    if (
      hasModifierPressed(eventSolid) ||
      (directionSolid && eventSolid.shiftKey)
    ) {
      return;
    }
    for (const ruleSolid of slideshowRulesSolid) {
      if (ruleSolid(eventSolid, directionSolid, optionsSolid)) {
        return;
      }
    }
  },
  handleSlideshowKeyDownSolid = function handleSlideshowKeyDownSolid(
    eventSolid: LockedDOMKeyboardEvent,
    optionsSolid: SlideshowKeyOptions,
  ): void {
    if (
      !optionsSolid.enabled ||
      optionsSolid.previewOpen ||
      eventSolid.defaultPrevented ||
      trapTabKey(eventSolid, optionsSolid.screenRef.current ?? undefined) ||
      isEditableElement(eventSolid.target)
    ) {
      return;
    }
    runSlideshowKeySolid(eventSolid, optionsSolid);
  },
  useSlideshowKeysSolid = function useSlideshowKeysSolid(
    getOptionsSolid: () => SlideshowKeyOptions,
  ): void {
    onSettled((): (() => void) => {
      const onKeyDownSolid = function onKeyDownSolid(
        eventSolid: LockedDOMKeyboardEvent,
      ): void {
        handleSlideshowKeyDownSolid(eventSolid, getOptionsSolid());
      };
      addEventListener("keydown", onKeyDownSolid);
      return (): void => {
        removeEventListener("keydown", onKeyDownSolid);
      };
    });
  };

export type { SlideshowKeyOptions };
export default useSlideshowKeysSolid;
