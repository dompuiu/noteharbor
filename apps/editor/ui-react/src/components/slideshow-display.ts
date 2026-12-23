import slideshowPreviewModule, {
  type PreviewItem,
} from "../lib/slideshow-preview";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import imagePreloadModule from "../lib/image-preload";
import noteClipboardModule from "../lib/note-clipboard";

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
  createSlideshowActions = function createSlideshowActions(options: {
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
  }): {
    handleCopyNoteDetails: () => Promise<void>;
    leavePreview: () => void;
    moveSlideshow: (offset: number) => void;
    preloadPreviewItem: (item: PreviewItem) => void;
  } {
    const {
        cancelPreviewMove,
        currentIndex,
        note,
        notesLength,
        onChangeIndex,
        onClosePreview,
        onCopy,
        requestRoomMove,
        shellToastRef,
      } = options,
      // The walk stops at the ends; it never wraps to the other end of the set.
      // The bound check runs now for the two turns and the arrow keys, while the
      // Index clamp inside the updater keeps a move queued by the pacing window
      // From overshooting the last note. Typed jumps still go through
      // `changeSlideshowIndex` and keep their modulo clamp.
      moveSlideshow = function moveSlideshow(offset: number): void {
        const target = currentIndex + offset;

        if (target < 0 || target >= notesLength) {
          return;
        }

        requestRoomMove(() => {
          onChangeIndex((current) =>
            Math.min(Math.max(current + offset, 0), notesLength - 1),
          );
        });
      },
      // Closing the popover and stepping out of it to the editor take the same
      // Route: drop any queued page, then strip the preview from the address.
      leavePreview = function leavePreview(): void {
        cancelPreviewMove();
        onClosePreview?.(note.id);
      },
      showToast = function showToast(): void {
        // Success confirms with the toast alone: an earlier copy failure's
        // Danger line stays until its own retry clears it.
        shellToastRef?.current?.show("Note fields copied");
      },
      handleCopyNoteDetails =
        async function handleCopyNoteDetails(): Promise<void> {
          const clipboardValue = formatNoteAsTsvRow(note);

          try {
            await copyTextToClipboard(clipboardValue);
            showToast();
          } catch {
            onCopy?.("Could not copy note details to clipboard.");
          }
        };

    return {
      handleCopyNoteDetails,
      leavePreview,
      moveSlideshow,
      preloadPreviewItem,
    };
  },
  buildSlideshowDisplayState = function buildSlideshowDisplayState(
    previewIndex: number,
    previewItem: PreviewItem | undefined,
  ): {
    previewSequenceIndex: number;
    resolvedAriaModal: "true" | undefined;
  } {
    let previewSequenceIndex = 0;
    if (previewItem !== undefined) {
      previewSequenceIndex = previewIndex + 1;
    }

    // While an editor overlay is open the slideshow is a backdrop: it keeps
    // Rendering, but `inert` takes its controls out of the tab order and stops
    // Clicks, so a stray Tab cannot reach behind the modal and act (closing the
    // Slideshow or typing a counter jump) while the editor holds unsaved work.
    // The section is the room's dialog; the panel steps aside (but the nested
    // Image popover does not) while a plate is enlarged.
    const resolvedAriaModal = resolveSlideshowAriaModal(
      previewItem !== undefined,
    );
    return { previewSequenceIndex, resolvedAriaModal };
  },
  slideshowDisplayModule = {
    buildSlideshowDisplayState,
    createSlideshowActions,
    itemAt,
    preloadPreviewItem,
    resolvePreviewItems,
  };

export default slideshowDisplayModule;
