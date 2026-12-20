import type { FilterCondition, Note } from "../types/domain";
import { copyTextToClipboard, formatNoteAsTsvRow } from "../lib/noteClipboard";
import {
  findPreviewIndex,
  getNeighbourNote,
  getNeighbouringThumbs,
  getNoteAnnouncement,
  getPreviewItems,
  getPreviewSequence,
  getSlideshowTitle,
  getWalkProgressCopy,
  resolveNoteCollectionName,
} from "../lib/slideshowPreview";
import {
  neighbouringImageSources,
  preloadImage,
  useImagePreload,
} from "../lib/imagePreload";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PERCENT_SCALE } from "../lib/percent";
import type { PreviewItem } from "../lib/slideshowPreview";
import { SlideImages } from "./SlideImages";
import { SlideMeta } from "./SlideMeta";
import { SlideshowPreview } from "./SlideshowPreview";
import { SlideshowTopbar } from "./SlideshowTopbar";
import { SlideshowTurn } from "./SlideshowTurn";
import { usePacedMove } from "../lib/usePacedMove";
import { useSlideshowKeys } from "../lib/useSlideshowKeys";
import { useToastHost } from "./Toast";

interface SlideshowProps {
  collectionName?: string;
  collectionNames?: Record<number, string>;
  currentIndex: number;
  filterConditions?: FilterCondition[];
  keyboardDisabled?: boolean;
  notes: Note[];
  onAdd?: (noteId: number) => void;
  onChangeIndex: (updater: number | ((current: number) => number)) => void;
  onClose: () => void;
  onCopy?: (message: string) => void;
  onEdit?: (noteId: number) => void;
  onJump?: (position: number) => void;
  onJumpPreview?: (position: number) => void;
  onClosePreview?: (noteId: number) => void;
  onMovePreview?: (offset: number) => void;
  onOpenPreview?: (noteId: number, kind: string) => void;
  onPreviewEnd?: () => boolean | void;
  onPreviewStart?: () => boolean | void;
  perNoteCollection?: boolean;
  previewKind?: string;
  readOnly?: boolean;
}

let itemAt = function itemAt<T>(
  items: readonly T[],
  index: number,
): T | undefined {
  if (index >= 0) {
    return items[index];
  }
  return undefined;
};

const Slideshow = function Slideshow({
  collectionName = "Notes",
  collectionNames,
  currentIndex,
  filterConditions = [],
  keyboardDisabled = false,
  notes,
  onAdd,
  onChangeIndex,
  onClose,
  onCopy,
  onEdit,
  onJump,
  onJumpPreview,
  onClosePreview,
  onMovePreview,
  onOpenPreview,
  onPreviewEnd,
  onPreviewStart,
  perNoteCollection = false,
  previewKind,
  readOnly = false,
}: SlideshowProps) {
  const note = notes[currentIndex],
    noteCollectionName = resolveNoteCollectionName(
      note,
      collectionNames,
      collectionName,
    ),
    screenRef = useRef<HTMLElement | null>(null),
    // Plates whose image file failed to load, keyed by the versioned source, so
    // A replaced file gets its own attempt instead of inheriting the failure.
    [failedPlateSources, setFailedPlateSources] = useState<Set<string>>(
      () => new Set(),
    );
  {
    const markPlateFailed = useCallback((source: string) => {
        setFailedPlateSources((current) => {
          if (current.has(source)) {
            return current;
          }
          return new Set(current).add(source);
        });
      }, []),
      shellToastRef = useToastHost(),
      // The thumbnail the popover was opened from, so closing it returns the
      // Keyboard to that control rather than the room's section.
      previewTriggerRef = useRef<HTMLButtonElement | undefined>(undefined),
      wasPreviewRef = useRef(Boolean(previewKind)),
      // The room walk and the popover paging keep separate budgets: opening the
      // Preview right after a note move must not defer the first page.
      {
        cancelPendingMove: cancelRoomMove,
        requestMove: requestRoomMove,
        walking,
      } = usePacedMove(),
      {
        cancelPendingMove: cancelPreviewMove,
        requestMove: requestPreviewMove,
      } = usePacedMove(),
      // The open note's two faces, used by the slide plates, the popover, and the
      // Keyboard hand-off. One derivation per note change.
      previewItems = useMemo(() => {
        if (notes.length > 0) {
          return getPreviewItems(note, { includeMissingSides: true });
        }
        return [];
      }, [note, notes.length]),
      // The flattened image sequence the popover pages through. One memo drives
      // The counters and the neighbour prefetches instead of recomputing the walk
      // Per render.
      previewSequence = useMemo(
        () => getPreviewSequence(notes, previewKind),
        [notes, previewKind],
      ),
      previewIndex = findPreviewIndex(previewSequence, note, previewKind),
      previewItem = itemAt(previewSequence, previewIndex),
      // The next/previous slides are what a held arrow key reaches for. Preload
      // Their 500px thumbnails at idle: cheap enough that a walk is instant, and
      // The visible slide never waits behind them.
      neighbouringThumbs = useMemo(
        () => getNeighbouringThumbs(notes, currentIndex),
        [currentIndex, notes],
      );
    useImagePreload(neighbouringThumbs, { cache: "thumbnail" });

    // The slide plates warm their own full scans after the thumbnails paint, so
    // There is no separate full-plate prefetch here: it would decode the same
    // Two images a second time and compete with the plate the reader is looking
    // At. Hovering or focusing a plate still warms the face Enter will open.

    // While the popover is open, warm and decode the previous/next plate in its
    // Sequence. The delay outlasts the paging interval, so a held arrow key
    // Never queues a download for a page it is about to skip; the current page
    // Still probes at high priority. The idle decode is what makes a normal
    // Arrow press swap a frame that is ready.
    {
      const neighbouringPreviewImages = useMemo(
        () => neighbouringImageSources(previewSequence, previewIndex),
        [previewIndex, previewSequence],
      );
      useImagePreload(neighbouringPreviewImages, {
        decode: true,
        delay: 250,
        priority: "low",
      });
    }

    let preloadPreviewItem = function preloadPreviewItem(
        item: PreviewItem,
      ): void {
        if (item.src) {
          preloadImage(item.src, { priority: "high" });
        }
      },
      // The walk stops at the ends; it never wraps to the other end of the set.
      // The bound check runs now for the two turns and the arrow keys, while the
      // Index clamp inside the updater keeps a move queued by the pacing window
      // From overshooting the last note. Typed jumps still go through
      // `changeSlideshowIndex` and keep their modulo clamp.
      moveSlideshow = function moveSlideshow(offset: number): void {
        const target = currentIndex + offset;

        if (target < 0 || target >= notes.length) {
          return;
        }

        requestRoomMove(() =>
          onChangeIndex((current) =>
            Math.min(Math.max(current + offset, 0), notes.length - 1),
          ),
        );
      },
      // Closing the popover and stepping out of it to the editor take the same
      // Route: drop any queued page, then strip the preview from the address.
      leavePreview = function leavePreview() {
        cancelPreviewMove();
        onClosePreview?.(note.id);
      },
      handleCopyNoteDetails = async function handleCopyNoteDetails() {
        const clipboardValue = formatNoteAsTsvRow(note);

        try {
          await copyTextToClipboard(clipboardValue);
          // Success confirms with the toast alone: an earlier copy failure's
          // Danger line stays until its own retry clears it.
          shellToastRef?.current?.show("Note fields copied");
        } catch {
          onCopy?.("Could not copy note details to clipboard.");
        }
      };

    useEffect(() => {
      const wasPreview = wasPreviewRef.current;
      wasPreviewRef.current = Boolean(previewKind);

      if (keyboardDisabled || previewKind) {
        return;
      }

      // Focus moves into the room when it opens, and again when a nested layer
      // (the Image popover or the Note editor) hands the keyboard back. Closing
      // The popover returns to the thumbnail that opened it when that control is
      // Still on screen.
      {
        const screen = screenRef.current,
          active = document.activeElement;

        if (
          !screen ||
          (active instanceof HTMLElement && screen.contains(active))
        ) {
          return;
        }

        {
          let trigger;
          if (wasPreview) {
            trigger = previewTriggerRef.current;
          } else {
            trigger = undefined;
          }

          previewTriggerRef.current = undefined;

          if (trigger?.isConnected) {
            trigger.focus({ preventScroll: true });
            return;
          }
        }

        screen.focus({ preventScroll: true });
      }
      return;
    }, [keyboardDisabled, previewKind]);

    useSlideshowKeys({
      cancelMove: cancelRoomMove,
      currentIndex,
      enabled: !keyboardDisabled,
      failedPlateSources,
      move: moveSlideshow,
      note,
      notesLength: notes.length,
      onAdd,
      onChangeIndex,
      onClose,
      onEdit,
      onOpenPreview,
      previewItems,
      previewOpen: Boolean(previewKind),
      readOnly,
      screenRef,
    });

    if (notes.length === 0) {
      return undefined;
    }

    {
      const totalPreviewCount = previewSequence.length;
      let previewSequenceIndex,
        noteAnnouncement,
        previousNote,
        nextNote,
        progressPercent,
        walkingCopy,
        resolvedAriaModal: "true" | undefined;
      if (previewItem) {
        previewSequenceIndex = previewIndex + 1;
      } else {
        previewSequenceIndex = 0;
      }

      noteAnnouncement = getNoteAnnouncement(note, currentIndex, notes.length);
      // The walk does not wrap, so an edge has no neighbour to name: the turn is
      // Inert and says the set ends there.
      previousNote = getNeighbourNote(notes, currentIndex, -1);
      nextNote = getNeighbourNote(notes, currentIndex, 1);
      progressPercent = ((currentIndex + 1) / notes.length) * PERCENT_SCALE;
      walkingCopy = getWalkProgressCopy(notes.length);

      // While an editor overlay is open the slideshow is a backdrop: it keeps
      // Rendering, but `inert` takes its controls out of the tab order and stops
      // Clicks, so a stray Tab cannot reach behind the modal and act (closing the
      // Slideshow or typing a counter jump) while the editor holds unsaved work.
      // The section is the room's dialog; the panel steps aside (but the nested
      // Image popover does not) while a plate is enlarged.

      if (previewItem) {
        resolvedAriaModal = undefined;
      } else {
        resolvedAriaModal = "true";
      }
      return (
        <section
          aria-label={getSlideshowTitle(note)}
          aria-modal={resolvedAriaModal}
          className="slideshow-screen slideshow-screen--overlay"
          inert={keyboardDisabled}
          ref={screenRef}
          role="dialog"
          tabIndex={-1}
        >
          <span aria-live="polite" className="slideshow-announcer">
            {noteAnnouncement}
          </span>

          <SlideshowPreview
            cancelPreviewMove={cancelPreviewMove}
            canGoNext={totalPreviewCount > 1}
            canGoPrevious={totalPreviewCount > 1}
            collectionName={noteCollectionName}
            counterPosition={previewSequenceIndex}
            counterTotal={totalPreviewCount}
            note={note}
            onClose={leavePreview}
            onEdit={onEdit}
            onJumpPreview={onJumpPreview}
            onMovePreview={onMovePreview}
            onPreviewEnd={onPreviewEnd}
            onPreviewStart={onPreviewStart}
            previewItem={previewItem}
            previewItems={previewItems}
            previewKind={previewKind}
            readOnly={readOnly}
            requestPreviewMove={requestPreviewMove}
          />

          <div className="slideshow-panel" inert={Boolean(previewItem)}>
            <SlideshowTopbar
              collectionName={collectionName}
              currentIndex={currentIndex}
              filterConditions={filterConditions}
              note={note}
              noteCollectionName={noteCollectionName}
              notesLength={notes.length}
              onAdd={onAdd}
              onClose={onClose}
              onCopy={handleCopyNoteDetails}
              onEdit={onEdit}
              onJump={(position) => {
                cancelRoomMove();
                onJump?.(position);
              }}
              perNoteCollection={perNoteCollection}
              progressPercent={progressPercent}
              readOnly={readOnly}
              walkingCopy={walkingCopy}
            />

            <div className="slideshow-layout">
              <div className="slide-card">
                <SlideImages
                  failedSources={failedPlateSources}
                  holdFull={walking || Boolean(previewItem)}
                  items={previewItems}
                  onFail={markPlateFailed}
                  onOpen={(kind, trigger) => {
                    previewTriggerRef.current = trigger;
                    cancelRoomMove();
                    onOpenPreview?.(note.id, kind);
                  }}
                  onPreload={preloadPreviewItem}
                  readOnly={readOnly || !onEdit}
                />

                <SlideMeta note={note} />
              </div>
            </div>

            <footer className="slideshow-foot">
              <SlideshowTurn
                direction="previous"
                edgeCopy="Start of set"
                note={previousNote}
                onTurn={() => moveSlideshow(-1)}
              />
              <SlideshowTurn
                direction="next"
                edgeCopy="End of set"
                note={nextNote}
                onTurn={() => moveSlideshow(1)}
              />
            </footer>
          </div>
        </section>
      );
    }
  }
};

export { ImagePopover } from "./ImagePopover";
export { Slideshow };
