import { type ComponentProps, useEffect, useRef, useState } from "react";
import slideshowPreviewModule, {
  type PreviewItem,
} from "../lib/slideshow-preview";
import type DomainTypes from "../types/domain";
import PERCENT_SCALE from "../lib/percent";
import SlideImages from "./slide-images";
import SlideMeta from "./slide-meta";
import SlideshowPreview from "./slideshow-preview";
import SlideshowTopbar from "./slideshow-topbar";
import SlideshowTurn from "./slideshow-turn";
import imagePreloadModule from "../lib/image-preload";
import noteClipboardModule from "../lib/note-clipboard";
import toastModule from "./toast";
import usePacedMove from "../lib/use-paced-move";
import useSlideshowKeys from "../lib/use-slideshow-keys";

interface SlideshowProperties {
  collectionName?: string;
  collectionNames?: Record<number, string>;
  currentIndex: number;
  filterConditions?: DomainTypes.FilterCondition[];
  keyboardDisabled?: boolean;
  notes: DomainTypes.Note[];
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

const { copyTextToClipboard, formatNoteAsTsvRow } = noteClipboardModule,
  {
    findPreviewIndex,
    getNeighbourNote,
    getNeighbouringThumbs,
    getNoteAnnouncement,
    getPreviewItems,
    getPreviewSequence,
    getSlideshowTitle,
    getWalkProgressCopy,
    resolveNoteCollectionName,
  } = slideshowPreviewModule,
  { neighbouringImageSources, preloadImage, useImagePreload } =
    imagePreloadModule,
  { useToastHost } = toastModule,
  itemAt = function itemAt<T>(
    items: readonly T[],
    index: number,
  ): T | undefined {
    if (index >= 0) {
      return items[index];
    }
    return;
  },
  wasPreviewOpen = function wasPreviewOpen(
    previewOpenReference: { current: boolean },
    previewKind: string | undefined,
  ): boolean {
    const wasPreview = previewOpenReference.current;
    previewOpenReference.current = Boolean(previewKind);
    return wasPreview;
  },
  resolvePreviewTrigger = function resolvePreviewTrigger(
    previewTriggerReference: { current: HTMLButtonElement | undefined },
    wasPreview: boolean,
  ): HTMLButtonElement | undefined {
    let trigger;
    if (wasPreview) {
      trigger = previewTriggerReference.current;
    } else {
      trigger = undefined;
    }
    previewTriggerReference.current = undefined;
    if (trigger?.isConnected) {
      return trigger;
    }
    return;
  },
  restoreRoomFocus = function restoreRoomFocus(
    screen: HTMLElement,
    trigger: HTMLButtonElement | undefined,
  ): void {
    if (trigger) {
      trigger.focus({ preventScroll: true });
      return;
    }
    screen.focus({ preventScroll: true });
  },
  syncSlideshowFocus = function syncSlideshowFocus(options: {
    keyboardDisabled: boolean;
    previewKind: string | undefined;
    previewTriggerRef: { current: HTMLButtonElement | undefined };
    screenRef: { current: HTMLElement | null };
    previewOpenRef: { current: boolean };
  }): void {
    const {
        keyboardDisabled,
        previewKind,
        previewTriggerRef,
        screenRef,
        previewOpenRef,
      } = options,
      wasPreview = wasPreviewOpen(previewOpenRef, previewKind);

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
        const trigger = resolvePreviewTrigger(previewTriggerRef, wasPreview);
        restoreRoomFocus(screen, trigger);
      }
    }
  },
  useSlideshowFoundation = function useSlideshowFoundation(
    previewKind: string | undefined,
  ) {
    const screenReference = useRef<HTMLElement | null>(null),
      [failedPlateSources, setFailedPlateSources] = useState<Set<string>>(
        () => new Set(),
      ),
      shellToastReference = useToastHost(),
      // The thumbnail the popover was opened from, so closing it returns the
      // Keyboard to that control rather than the room's section.
      previewTriggerReference = useRef<HTMLButtonElement | undefined>(
        undefined,
      ),
      previewOpenReference = useRef(Boolean(previewKind));
    {
      const markPlateFailed = function markPlateFailed(source: string) {
        setFailedPlateSources((current) => {
          if (current.has(source)) {
            return current;
          }
          const next = new Set([...current, source]);
          return next;
        });
      };

      return {
        failedPlateSources,
        markPlateFailed,
        previewOpenRef: previewOpenReference,
        previewTriggerRef: previewTriggerReference,
        screenRef: screenReference,
        shellToastRef: shellToastReference,
      };
    }
  },
  useSlideshowPacedMoves = function useSlideshowPacedMoves() {
    const {
        cancelPendingMove: cancelRoomMove,
        requestMove: requestRoomMove,
        walking,
      } = usePacedMove(),
      {
        cancelPendingMove: cancelPreviewMove,
        requestMove: requestPreviewMove,
      } = usePacedMove();

    return {
      cancelPreviewMove,
      cancelRoomMove,
      requestPreviewMove,
      requestRoomMove,
      walking,
    };
  },
  resolvePreviewItems = function resolvePreviewItems(
    note: DomainTypes.Note,
    notesLength: number,
  ): PreviewItem[] {
    if (notesLength > 0) {
      return getPreviewItems(note, { includeMissingSides: true });
    }
    return [];
  },
  createSlideshowActions = function createSlideshowActions(options: {
    cancelPreviewMove: () => void;
    currentIndex: number;
    note: DomainTypes.Note;
    notesLength: number;
    onChangeIndex: SlideshowProperties["onChangeIndex"];
    onClosePreview: SlideshowProperties["onClosePreview"];
    onCopy: SlideshowProperties["onCopy"];
    requestRoomMove: (move: () => void) => void;
    shellToastRef: ReturnType<typeof useToastHost>;
  }) {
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
          const returnValue = onChangeIndex((current) =>
            Math.min(Math.max(current + offset, 0), notesLength - 1),
          );
          return returnValue;
        });
      },
      // Closing the popover and stepping out of it to the editor take the same
      // Route: drop any queued page, then strip the preview from the address.
      leavePreview = function leavePreview() {
        cancelPreviewMove();
        onClosePreview?.(note.id);
      },
      showToast = function showToast() {
        // Success confirms with the toast alone: an earlier copy failure's
        // Danger line stays until its own retry clears it.
        shellToastRef?.current?.show("Note fields copied");
      },
      handleCopyNoteDetails = async function handleCopyNoteDetails() {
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
    let previewSequenceIndex, resolvedAriaModal: "true" | undefined;
    if (previewItem) {
      previewSequenceIndex = previewIndex + 1;
    } else {
      previewSequenceIndex = 0;
    }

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
    return { previewSequenceIndex, resolvedAriaModal };
  },
  SlideshowLayout = function SlideshowLayout({
    failedSources,
    holdFull,
    items,
    note,
    onFail,
    onOpen,
    onPreload,
    readOnly,
  }: ComponentProps<typeof SlideImages> & { note: DomainTypes.Note }) {
    return (
      <div className="slideshow-layout">
        <div className="slide-card">
          <SlideImages
            failedSources={failedSources}
            holdFull={holdFull}
            items={items}
            onFail={onFail}
            onOpen={onOpen}
            onPreload={onPreload}
            readOnly={readOnly}
          />
          <SlideMeta note={note} />
        </div>
      </div>
    );
  },
  SlideshowFoot = function SlideshowFoot({
    nextNote,
    onTurnNext,
    onTurnPrevious,
    previousNote,
  }: {
    nextNote: DomainTypes.Note | undefined;
    onTurnNext: () => void;
    onTurnPrevious: () => void;
    previousNote: DomainTypes.Note | undefined;
  }) {
    return (
      <footer className="slideshow-foot">
        <SlideshowTurn
          direction="previous"
          edgeCopy="Start of set"
          note={previousNote}
          onTurn={onTurnPrevious}
        />
        <SlideshowTurn
          direction="next"
          edgeCopy="End of set"
          note={nextNote}
          onTurn={onTurnNext}
        />
      </footer>
    );
  },
  Slideshow = function Slideshow({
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
  }: SlideshowProperties) {
    const note = notes[currentIndex],
      noteCollectionName = resolveNoteCollectionName(
        note,
        collectionNames,
        collectionName,
      ),
      {
        failedPlateSources,
        markPlateFailed,
        previewTriggerRef,
        screenRef,
        shellToastRef,
        previewOpenRef,
      } = useSlideshowFoundation(previewKind),
      {
        cancelPreviewMove,
        cancelRoomMove,
        requestPreviewMove,
        requestRoomMove,
        walking,
      } = useSlideshowPacedMoves(),
      slideshowTitle = getSlideshowTitle(note),
      // The walk does not wrap, so an edge has no neighbour to name: the turn is
      // Inert and says the set ends there.
      nextNote = getNeighbourNote(notes, currentIndex, 1),
      noteAnnouncement = getNoteAnnouncement(note, currentIndex, notes.length),
      previousNote = getNeighbourNote(notes, currentIndex, -1),
      progressPercent = ((currentIndex + 1) / notes.length) * PERCENT_SCALE,
      walkingCopy = getWalkProgressCopy(notes.length),
      {
        handleCopyNoteDetails,
        leavePreview,
        moveSlideshow,
        preloadPreviewItem,
      } = createSlideshowActions({
        cancelPreviewMove,
        currentIndex,
        note,
        notesLength: notes.length,
        onChangeIndex,
        onClosePreview,
        onCopy,
        requestRoomMove,
        shellToastRef,
      }),
      // The flattened image sequence the popover pages through. One memo drives
      // The counters and the neighbour prefetches instead of recomputing the walk
      // Per render.
      previewSequence = getPreviewSequence(notes, previewKind),
      previewIndex = findPreviewIndex(previewSequence, note, previewKind),
      previewItem = itemAt(previewSequence, previewIndex),
      previewItems = resolvePreviewItems(note, notes.length),
      totalPreviewCount = previewSequence.length,
      { previewSequenceIndex, resolvedAriaModal } = buildSlideshowDisplayState(
        previewIndex,
        previewItem,
      ),
      // The next/previous slides are what a held arrow key reaches for. Preload
      // Their 500px thumbnails at idle: cheap enough that a walk is instant, and
      // The visible slide never waits behind them.
      neighbouringThumbs = getNeighbouringThumbs(notes, currentIndex),
      // While the popover is open, warm and decode the previous/next plate in its
      // Sequence. The delay outlasts the paging interval, so a held arrow key
      // Never queues a download for a page it is about to skip; the current page
      // Still probes at high priority. The idle decode is what makes a normal
      // Arrow press swap a frame that is ready.
      neighbouringPreviewImages = neighbouringImageSources(
        previewSequence,
        previewIndex,
      );

    useImagePreload(neighbouringThumbs, { cache: "thumbnail" });
    useImagePreload(neighbouringPreviewImages, {
      decode: true,
      delay: 250,
      priority: "low",
    });

    useEffect(() => {
      syncSlideshowFocus({
        keyboardDisabled,
        previewKind,
        previewOpenRef,
        previewTriggerRef,
        screenRef,
      });
    }, [
      keyboardDisabled,
      previewKind,
      previewTriggerRef,
      screenRef,
      previewOpenRef,
    ]);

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
      return;
    }

    return (
      <section
        aria-label={slideshowTitle}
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

          <SlideshowLayout
            failedSources={failedPlateSources}
            holdFull={walking || Boolean(previewItem)}
            items={previewItems}
            note={note}
            onFail={markPlateFailed}
            onOpen={(kind, trigger) => {
              previewTriggerRef.current = trigger;
              cancelRoomMove();
              onOpenPreview?.(note.id, kind);
            }}
            onPreload={preloadPreviewItem}
            readOnly={readOnly || !onEdit}
          />

          <SlideshowFoot
            nextNote={nextNote}
            onTurnNext={() => moveSlideshow(1)}
            onTurnPrevious={() => moveSlideshow(-1)}
            previousNote={previousNote}
          />
        </div>
      </section>
    );
  },
  preloadPreviewItem = function preloadPreviewItem(item: PreviewItem): void {
    if (item.src) {
      preloadImage({ priority: "high", source: item.src });
    }
  };

export default Slideshow;
