import type {
  PreviewItem,
  PreviewSequenceItem,
} from "../lib/slideshow-preview";
import type DomainTypes from "../types/domain";
import ImagePopover from "./image-popover";
import noteLabelsModule from "../lib/note-labels";

interface SlideshowPreviewProps {
  cancelPreviewMove: () => void;
  canGoNext: boolean;
  canGoPrevious: boolean;
  collectionName: string;
  counterPosition: number;
  counterTotal: number;
  note: DomainTypes.Note | undefined;
  onClose: () => void;
  onEdit?: (noteId: number) => void;
  onJumpPreview?: (position: number) => void;
  onMovePreview?: (offset: number) => void;
  onPreviewEnd?: () => boolean | void;
  onPreviewStart?: () => boolean | void;
  previewItem: PreviewSequenceItem | undefined;
  previewItems: PreviewItem[];
  previewKind: string | undefined;
  readOnly: boolean;
  requestPreviewMove: (move: () => void) => void;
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
  }: SlideshowPreviewProps) {
    if (!previewItem || !note) {
      return undefined;
    }

    const noteId = note.id,
      availableSides = previewItems
        .filter((item) => item.src)
        .map((item) => item.kind);
    let editPreview;
    if (readOnly || !onEdit) {
      editPreview = undefined;
    } else {
      editPreview = () => {
        // The editor is the fix for a missing scan: leave the preview first
        // So the editor is not a layer behind it.
        onClose();
        onEdit(noteId);
      };
    }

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
        onNext={() => requestPreviewMove(() => onMovePreview?.(1))}
        onPrevious={() => requestPreviewMove(() => onMovePreview?.(-1))}
        onPreviewEnd={() => {
          cancelPreviewMove();
          return onPreviewEnd?.();
        }}
        onPreviewStart={() => {
          cancelPreviewMove();
          return onPreviewStart?.();
        }}
        onSelectSide={(kind) =>
          // The slideshow sequence keeps both slots for every note, so the other
          // Face is always one step away.
          requestPreviewMove(() => {
            let value;
            if (kind === "back") {
              value = 1;
            } else {
              value = -1;
            }
            return onMovePreview?.(value);
          })
        }
        placeholderText={`No scraped ${previewItem.label.toLowerCase()} image exists for this note yet.`}
        side={previewKind}
        src={previewItem.src}
        thumb={previewItem.thumb}
      />
    );
  };

export default SlideshowPreview;
