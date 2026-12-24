import slideshowPreviewModule, {
  type PreviewItem,
} from "../lib/slideshow-preview";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import imagePreloadModule from "../lib/image-preload";
import noteClipboardModule from "../lib/note-clipboard";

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
  itemAt = function itemAt<T>(
    items: readonly T[],
    index: number,
  ): T | undefined {
    if (index >= 0) {
      return items[index];
    }
    return undefined;
  },
  resolvePreviewItems = function resolvePreviewItems(
    note: DomainTypes.Note,
    notesLength: number,
  ): readonly PreviewItem[] {
    if (notesLength > 0) {
      return getPreviewItems(note, { includeMissingSides: true });
    }
    return [];
  },
  resolveSlideshowAriaModal = function resolveSlideshowAriaModal(
    hasPreview: boolean,
  ): "true" | undefined {
    if (hasPreview) {
      return undefined;
    }
    return "true";
  },
  preloadPreviewItem = function preloadPreviewItem(item: PreviewItem): void {
    if (item.src !== undefined && item.src.length > 0) {
      preloadImage({ priority: "high", source: item.src });
    }
  },
  createMoveSlideshowHandler = function createMoveSlideshowHandler(
    options: SlideshowActionsOptions,
  ): (offset: number) => void {
    return (offset): void => {
      const target = options.currentIndex + offset;
      if (target < 0 || target >= options.notesLength) {
        return;
      }
      options.requestRoomMove(() => {
        options.onChangeIndex((current) =>
          Math.min(Math.max(current + offset, 0), options.notesLength - 1),
        );
      });
    };
  },
  createLeavePreviewHandler = function createLeavePreviewHandler(
    options: SlideshowActionsOptions,
  ): () => void {
    return (): void => {
      options.cancelPreviewMove();
      options.onClosePreview?.(options.note.id);
    };
  },
  createShowToastHandler = function createShowToastHandler(
    shellToastReference: SlideshowActionsOptions["shellToastRef"],
  ): () => void {
    return (): void => {
      shellToastReference?.current?.show("Note fields copied");
    };
  },
  createCopyHandler = function createCopyHandler(
    options: SlideshowActionsOptions,
    showToast: () => void,
  ): () => Promise<void> {
    return async function handleCopyNoteDetails(): Promise<void> {
      const clipboardValue = formatNoteAsTsvRow(options.note);
      try {
        await copyTextToClipboard(clipboardValue);
        showToast();
      } catch {
        options.onCopy?.("Could not copy note details to clipboard.");
      }
    };
  },
  createSlideshowActions = function createSlideshowActions(
    options: SlideshowActionsOptions,
  ): SlideshowActions {
    const showToast = createShowToastHandler(options.shellToastRef);
    return {
      handleCopyNoteDetails: createCopyHandler(options, showToast),
      leavePreview: createLeavePreviewHandler(options),
      moveSlideshow: createMoveSlideshowHandler(options),
      preloadPreviewItem,
    };
  },
  previewSequenceIndexFor = function previewSequenceIndexFor(
    previewIndex: number,
    previewItem: PreviewItem | undefined,
  ): number {
    if (previewItem !== undefined) {
      return previewIndex + 1;
    }
    return 0;
  },
  // While an editor overlay is open the slideshow is a backdrop: it keeps
  // Rendering, but `inert` takes its controls out of the tab order and stops
  // Clicks, so a stray Tab cannot reach behind the modal and act (closing the
  // Slideshow or typing a counter jump) while the editor holds unsaved work.
  // The section is the room's dialog; the panel steps aside (but the nested
  // Image popover does not) while a plate is enlarged.
  buildSlideshowDisplayState = function buildSlideshowDisplayState(
    previewIndex: number,
    previewItem: PreviewItem | undefined,
  ): SlideshowDisplayState {
    return {
      previewSequenceIndex: previewSequenceIndexFor(previewIndex, previewItem),
      resolvedAriaModal: resolveSlideshowAriaModal(previewItem !== undefined),
    };
  },
  slideshowDisplayModule = {
    buildSlideshowDisplayState,
    createSlideshowActions,
    itemAt,
    preloadPreviewItem,
    resolvePreviewItems,
  };

export default slideshowDisplayModule;
