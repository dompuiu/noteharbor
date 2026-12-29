/* oxlint-disable eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import imagePreloadModule from "./image-preload";
import noteClipboardModule from "./note-clipboard";
import slideshowPreviewModule, { type PreviewItem } from "./slideshow-preview";

interface SlideshowActionsOptions {
  readonly cancelPreviewMove: () => void;
  readonly currentIndex: number;
  readonly note: DomainTypes.Note;
  readonly notesLength: number;
  readonly onChangeIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly onClosePreview: ((noteId: number) => void) | undefined;
  readonly onCopy: ((message: string) => void) | undefined;
  readonly requestRoomMove: (move: () => void) => void;
  readonly shellToastRef:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface SlideshowActions {
  readonly handleCopyNoteDetails: () => Promise<void>;
  readonly leavePreview: () => void;
  readonly moveSlideshow: (offset: number) => void;
  readonly preloadPreviewItem: (item: PreviewItem) => void;
}

interface SlideshowDisplayState {
  readonly previewSequenceIndex: number;
  readonly resolvedAriaModal: "true" | undefined;
}

const { copyTextToClipboard, formatNoteAsTsvRow } = noteClipboardModule,
  { getPreviewItems } = slideshowPreviewModule,
  { preloadImage } = imagePreloadModule,
  itemAtSolid = function itemAtSolid<Item>(
    itemsSolid: readonly Item[],
    indexSolid: number,
  ): Item | undefined {
    if (indexSolid >= 0) {
      return itemsSolid[indexSolid];
    }
    return undefined;
  },
  resolvePreviewItemsSolid = function resolvePreviewItemsSolid(
    noteSolid: DomainTypes.Note,
    notesLengthSolid: number,
  ): readonly PreviewItem[] {
    if (notesLengthSolid > 0) {
      return getPreviewItems(noteSolid, { includeMissingSides: true });
    }
    return [];
  },
  resolveSlideshowAriaModalSolid = function resolveSlideshowAriaModalSolid(
    hasPreviewSolid: boolean,
  ): "true" | undefined {
    if (hasPreviewSolid) {
      return undefined;
    }
    return "true";
  },
  preloadPreviewItemSolid = function preloadPreviewItemSolid(
    itemSolid: PreviewItem,
  ): void {
    if (itemSolid.src !== undefined && itemSolid.src.length > 0) {
      preloadImage({ priority: "high", source: itemSolid.src });
    }
  },
  createMoveSlideshowHandlerSolid = function createMoveSlideshowHandlerSolid(
    optionsSolid: SlideshowActionsOptions,
  ): (offset: number) => void {
    return (offsetSolid): void => {
      const targetSolid = optionsSolid.currentIndex + offsetSolid;
      if (targetSolid < 0 || targetSolid >= optionsSolid.notesLength) {
        return;
      }
      optionsSolid.requestRoomMove(() => {
        optionsSolid.onChangeIndex((currentSolid) =>
          Math.min(
            Math.max(currentSolid + offsetSolid, 0),
            optionsSolid.notesLength - 1,
          ),
        );
      });
    };
  },
  createLeavePreviewHandlerSolid = function createLeavePreviewHandlerSolid(
    optionsSolid: SlideshowActionsOptions,
  ): () => void {
    return (): void => {
      optionsSolid.cancelPreviewMove();
      optionsSolid.onClosePreview?.(optionsSolid.note.id);
    };
  },
  createShowToastHandlerSolid = function createShowToastHandlerSolid(
    shellToastReferenceSolid: SlideshowActionsOptions["shellToastRef"],
  ): () => void {
    return (): void => {
      shellToastReferenceSolid?.current?.show("Note fields copied");
    };
  },
  createCopyHandlerSolid = function createCopyHandlerSolid(
    optionsSolid: SlideshowActionsOptions,
    showToastSolid: () => void,
  ): () => Promise<void> {
    return async function handleCopyNoteDetailsSolid(): Promise<void> {
      const clipboardValueSolid = formatNoteAsTsvRow(optionsSolid.note);
      try {
        await copyTextToClipboard(clipboardValueSolid);
        showToastSolid();
      } catch {
        optionsSolid.onCopy?.("Could not copy note details to clipboard.");
      }
    };
  },
  createSlideshowActionsSolid = function createSlideshowActionsSolid(
    optionsSolid: SlideshowActionsOptions,
  ): SlideshowActions {
    const showToastSolid = createShowToastHandlerSolid(
      optionsSolid.shellToastRef,
    );
    return {
      handleCopyNoteDetails: createCopyHandlerSolid(
        optionsSolid,
        showToastSolid,
      ),
      leavePreview: createLeavePreviewHandlerSolid(optionsSolid),
      moveSlideshow: createMoveSlideshowHandlerSolid(optionsSolid),
      preloadPreviewItem: preloadPreviewItemSolid,
    };
  },
  previewSequenceIndexForSolid = function previewSequenceIndexForSolid(
    previewIndexSolid: number,
    previewItemSolid: PreviewItem | undefined,
  ): number {
    if (previewItemSolid !== undefined) {
      return previewIndexSolid + 1;
    }
    return 0;
  },
  buildSlideshowDisplayStateSolid = function buildSlideshowDisplayStateSolid(
    previewIndexSolid: number,
    previewItemSolid: PreviewItem | undefined,
  ): SlideshowDisplayState {
    return {
      previewSequenceIndex: previewSequenceIndexForSolid(
        previewIndexSolid,
        previewItemSolid,
      ),
      resolvedAriaModal: resolveSlideshowAriaModalSolid(
        previewItemSolid !== undefined,
      ),
    };
  },
  slideshowDisplayModuleSolid = {
    buildSlideshowDisplayState: buildSlideshowDisplayStateSolid,
    createSlideshowActions: createSlideshowActionsSolid,
    itemAt: itemAtSolid,
    preloadPreviewItem: preloadPreviewItemSolid,
    resolvePreviewItems: resolvePreviewItemsSolid,
  };

export type { SlideshowActions };
export default slideshowDisplayModuleSolid;
