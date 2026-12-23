import type {
  PreviewItem,
  PreviewSequenceItem,
} from "../lib/slideshow-preview";
import type DomainTypes from "../types/domain";
import ImagePopover from "./image-popover";
import type { JSX } from "react";
import noteLabelsModule from "../lib/note-labels";

interface SlideshowPreviewProperties {
  readonly cancelPreviewMove: () => void;
  readonly canGoNext: boolean;
  readonly canGoPrevious: boolean;
  readonly collectionName: string;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly note: DomainTypes.Note | undefined;
  readonly onClose: () => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onJumpPreview?: (position: number) => void;
  readonly onMovePreview?: (offset: number) => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly previewItem: PreviewSequenceItem | undefined;
  readonly previewItems: readonly PreviewItem[];
  readonly previewKind: string | undefined;
  readonly readOnly: boolean;
  readonly requestPreviewMove: (move: () => void) => void;
}

// The nested image popover and the paging it drives. It renders nothing when
// No preview is open, so the room can always mount it.
const { getNoteDisplayLabel } = noteLabelsModule,
  SlideshowPreview = function SlideshowPreview({
    cancelPreviewMove,
    canGoNext,
    canGoPrevious,
    collectionName,
    counterPosition,
    counterTotal,
    note,
    onClose,
    onEdit,
    onJumpPreview,
    onMovePreview,
    onPreviewEnd,
    onPreviewStart,
    previewItem,
    previewItems,
    previewKind,
    readOnly,
    requestPreviewMove,
  }: SlideshowPreviewProperties): JSX.Element | undefined {
    if (!previewItem || !note) {
      return undefined;
    }

    const noteId = note.id,
      availableSides = previewItems
        .filter((item) => item.src !== undefined && item.src !== "")
        .map((item) => item.kind),
      editPreview = (function resolveEditPreview(): (() => void) | undefined {
        if (readOnly || !onEdit) {
          return undefined;
        }
        return (): void => {
          // The editor is the fix for a missing scan: leave the preview first
          // So the editor is not a layer behind it.
          onClose();
          onEdit(noteId);
        };
      })();

    return (
      <ImagePopover
        alt={previewItem.alt}
        availableSides={availableSides}
        canGoNext={canGoNext}
        canGoPrevious={canGoPrevious}
        collectionName={collectionName}
        counterPosition={counterPosition}
        counterTotal={counterTotal}
        noteKey={noteId}
        noteLabel={getNoteDisplayLabel(note)}
        onClose={onClose}
        onEdit={editPreview}
        onJump={(position) => {
          cancelPreviewMove();
          onJumpPreview?.(position);
        }}
        onNext={() => {
          requestPreviewMove(() => onMovePreview?.(1));
        }}
        onPrevious={() => {
          requestPreviewMove(() => onMovePreview?.(-1));
        }}
        onPreviewEnd={() => {
          cancelPreviewMove();
          return onPreviewEnd?.();
        }}
        onPreviewStart={() => {
          cancelPreviewMove();
          return onPreviewStart?.();
        }}
        onSelectSide={(kind) => {
          requestPreviewMove(() => {
            let value = -1;
            if (kind === "back") {
              value = 1;
            }
            return onMovePreview?.(value);
          });
        }}
        placeholderText={`No scraped ${previewItem.label.toLowerCase()} image exists for this note yet.`}
        side={previewKind}
        src={previewItem.src}
        thumb={previewItem.thumb}
      />
    );
  };

export default SlideshowPreview;
