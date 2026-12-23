import { type JSX, useEffect } from "react";
import type DomainTypes from "../types/domain";
import PERCENT_SCALE from "../lib/percent";
import SlideshowPreview from "./slideshow-preview";
import SlideshowTopbar from "./slideshow-topbar";
import imagePreloadModule from "../lib/image-preload";
import slideshowDisplayModule from "./slideshow-display";
import slideshowFocusModule from "./slideshow-focus";
import slideshowFoundationModule from "./use-slideshow-foundation";
import slideshowLayoutModule from "./slideshow-layout";
import slideshowPreviewModule from "../lib/slideshow-preview";
import useSlideshowKeys from "../lib/use-slideshow-keys";

interface SlideshowProperties {
  readonly collectionName?: string;
  readonly collectionNames?: Readonly<Record<number, string>>;
  readonly currentIndex: number;
  readonly filterConditions?: readonly DomainTypes.FilterCondition[];
  readonly keyboardDisabled?: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAdd?: (noteId: number) => void;
  readonly onChangeIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly onClose: () => void;
  readonly onCopy?: (message: string) => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onJump?: (position: number) => void;
  readonly onJumpPreview?: (position: number) => void;
  readonly onClosePreview?: (noteId: number) => void;
  readonly onMovePreview?: (offset: number) => void;
  readonly onOpenPreview?: (noteId: number, kind: string) => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly perNoteCollection?: boolean;
  readonly previewKind?: string;
  readonly readOnly?: boolean;
}

const {
    findPreviewIndex,
    getNeighbourNote,
    getNeighbouringThumbs,
    getNoteAnnouncement,
    getPreviewSequence,
    getSlideshowTitle,
    getWalkProgressCopy,
    resolveNoteCollectionName,
  } = slideshowPreviewModule,
  { neighbouringImageSources, useImagePreload } = imagePreloadModule,
  {
    buildSlideshowDisplayState,
    createSlideshowActions,
    itemAt,
    resolvePreviewItems,
  } = slideshowDisplayModule,
  { syncSlideshowFocus } = slideshowFocusModule,
  { useSlideshowFoundation, useSlideshowPacedMoves } =
    slideshowFoundationModule,
  { SlideshowFoot, SlideshowLayout } = slideshowLayoutModule,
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
  }: SlideshowProperties): JSX.Element | undefined {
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
        preloadPreviewItem: preloadItem,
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
      return undefined;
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
            onCopy={() => {
              void handleCopyNoteDetails();
            }}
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
            onPreload={preloadItem}
            readOnly={readOnly || !onEdit}
          />

          <SlideshowFoot
            nextNote={nextNote}
            onTurnNext={() => {
              moveSlideshow(1);
            }}
            onTurnPrevious={() => {
              moveSlideshow(-1);
            }}
            previousNote={previousNote}
          />
        </div>
      </section>
    );
  };

export default Slideshow;
