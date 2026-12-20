import { useId, useRef } from "react";
import type { InputHTMLAttributes } from "react";
import { useParams } from "react-router-dom";
import { handleNoteEditorTextContextMenu } from "../lib/desktopBridge";
import { formatScrapeSummary } from "../lib/noteScrape";
import { useNoteEditorShortcuts } from "../lib/useNoteEditorShortcuts";
import { useNoteForm } from "../lib/useNoteForm";
import type { PositionMode, SaveIntent } from "../lib/noteForm";
import { CollectionPositionFields } from "./CollectionPositionFields";
import { ImagePopover } from "./Slideshow";
import { Toast } from "./Toast";
import { NoteEditorHeader } from "./noteForm/NoteEditorHeader";
import {
  NoteIdentityFields,
  NoteNotesField,
  NoteUrlField,
} from "./noteForm/NoteIdentityFields";
import { NoteImageSlots } from "./noteForm/NoteImageSlots";
import { NoteOwnershipField } from "./noteForm/NoteOwnershipField";
import { NoteTagsSection } from "./noteForm/NoteTagsSection";
import type { TagsFieldHandle } from "./noteForm/NoteTagsSection";
import { ScrapedDetailsPanel } from "./noteForm/ScrapedDetailsPanel";
import { ScrapeConflictOverlay } from "./noteForm/ScrapeConflictOverlay";
import type { Collection, Note } from "../types/domain";
import { chooseLazy } from "../lib/chooseLazy";

interface NoteEditFormProps {
  cancelLabel?: string;
  currentNotePosition?: number | null;
  initialPositionMode?: PositionMode;
  initialPositionReferenceId?: number | null;
  nextNoteId?: number | null;
  noteId?: number | null;
  onAddBefore?: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onImagePreviewChange?: (open: boolean) => void;
  onJumpToPosition?: (position: number) => void;
  onNavigateNext?: () => void;
  onNavigatePrevious?: () => void;
  onReady?: () => void;
  onSaveSuccess?: (
    note: Note,
    reorderedNotes: Note[] | null,
    collection?: Collection | null,
    intent?: SaveIntent,
    message?: string | null,
  ) => void;
  overlay?: boolean;
  previousNoteId?: number | null;
  selectedCollectionId?: number | null;
  showCounter?: boolean;
  shortcutsDisabled?: boolean;
  totalNotesInView?: number;
}

const NoteEditForm = function NoteEditForm({
  cancelLabel = "Cancel",
  currentNotePosition = null,
  initialPositionMode = "end",
  initialPositionReferenceId = null,
  nextNoteId = null,
  noteId: noteIdProp,
  onAddBefore,
  onCancel,
  onDelete,
  onDirtyChange,
  onImagePreviewChange,
  onJumpToPosition,
  onNavigateNext,
  onNavigatePrevious,
  onReady,
  onSaveSuccess,
  overlay = false,
  previousNoteId = null,
  selectedCollectionId = null,
  showCounter = true,
  shortcutsDisabled = false,
  totalNotesInView = 0,
}: NoteEditFormProps) {
  const { id: routeNoteId } = useParams<{ id: string }>(),
    imagesGroupId = useId(),
    tagsFieldRef = useRef<TagsFieldHandle | null>(null),
    // An explicit null noteId means "create a new note" (the table overlay
    // Passes null for create, a note id for edit). Only fall back to the route
    // Param when no prop was given at all (the standalone /catalog/notes/:id
    // Route). Using `??` here would mistake the collection id in
    // /catalog/collections/:id/view for a note id and open the first note for
    // Edit instead of a blank form.
    noteId: number | string | null = chooseLazy<number | string | null>(
      noteIdProp !== undefined,
      () => noteIdProp ?? null,
      () => routeNoteId ?? null,
    ),
    editor = useNoteForm({
      initialPositionMode,
      initialPositionReferenceId,
      noteId,
      onDirtyChange,
      onImagePreviewChange,
      onReady,
      onSaveSuccess,
      selectedCollectionId,
    }),
    { images, placement, scrape } = editor,
    {
      cancelHref,
      collections,
      error,
      firstFieldRef,
      form,
      formElementRef,
      handleCopyNoteDetails,
      handleFieldChange,
      handleOwnedChange,
      handlePasteNoteDetails,
      handleSubmit,
      handleTagsChange,
      isCreateMode,
      loading,
      saveAnnouncement,
      saving,
      setSaveIntent,
      setTagCloudQuery,
      suggestions,
      tagCloudQuery,
    } = editor,
    {
      captionCollection,
      destinationCollectionId,
      destinationNotesError,
      destinationNotesLoading,
      handleDestinationCollectionChange,
      handlePositionModeChange,
      hasTargetCollection,
      movingToDifferentCollection,
      otherNotes,
      positionInvalid,
      positionMode,
      positionReferenceId,
      setPositionReferenceId,
      setShowCollectionAfterSave,
      showCollectionAfterSave,
    } = placement,
    {
      canPageImagePreview,
      closeImagePreview,
      imagePreviewIndex,
      imagePreviewItem,
      imagePreviewItems,
      imagePreviewKey,
      moveImagePreview,
      previewNoteLabel,
      selectImagePreviewSide,
      showImagePreview,
    } = images,
    {
      handleAutoPopulate,
      handleUndoScrape,
      scrapeConflictOverlayOpen,
      scrapeDetails,
      scrapeProgress,
      scrapeSummary,
      scrapeToast,
      scrapeUndo,
      scrapedCount,
      scrapedFieldSource,
      scraping,
    } = scrape;
  let wrapperClassName,
    canNavigatePrevious,
    canNavigateNext,
    canScrapeUrl,
    screenTitle,
    scrapeSummaryText,
    resolvedEmptyPositionMessage;
  if (overlay) {
    wrapperClassName = "edit-note-overlay-content";
  } else {
    wrapperClassName = "screen-stack note-editor-screen";
  }

  canNavigatePrevious = Boolean(previousNoteId) && !saving;
  canNavigateNext = Boolean(nextNoteId) && !saving;
  canScrapeUrl = !scraping && Boolean(form.url.trim());
  // Create mode titles the screen with the mode's own wording; edit mode
  // Titles it with the note's denomination, falling back the same way the
  // Slideshow does when the note has none.
  if (isCreateMode) {
    screenTitle = "Add note";
  } else {
    screenTitle = form.denomination.trim() || "Untitled note";
  }

  if (scrapeSummary) {
    scrapeSummaryText = formatScrapeSummary({
      ...scrapeSummary,
      count: scrapedCount,
      source: scrapeProgress.source,
    });
  } else {
    scrapeSummaryText = "";
  }

  useNoteEditorShortcuts({
    canNavigateNext,
    canNavigatePrevious,
    imagePreviewOpen: imagePreviewKey != null,
    isCreateMode,
    loading,
    onAddBefore,
    onDelete,
    onNavigateNext,
    onNavigatePrevious,
    onSaveRequest: (intent) => {
      setSaveIntent(intent);
      formElementRef.current?.requestSubmit();
    },
    positionInvalid,
    saving,
    scrapeConflictOpen: scrapeConflictOverlayOpen,
    shortcutsDisabled,
  });

  if (loading) {
    let content;
    if (isCreateMode) {
      content = "Preparing form...";
    } else {
      content = "Loading note...";
    }
    return (
      <section className="panel narrow-stack note-editor-screen">
        <p>{content}</p>
      </section>
    );
  }

  if (destinationCollectionId !== selectedCollectionId) {
    resolvedEmptyPositionMessage =
      "This note will be the only one in the destination collection.";
  } else {
    resolvedEmptyPositionMessage = null;
  }
  return (
    <section className={wrapperClassName}>
      {Boolean(scrapeConflictOverlayOpen) && (
        <ScrapeConflictOverlay scrape={scrape} />
      )}

      <div className="panel">
        <NoteEditorHeader
          canNavigateNext={canNavigateNext}
          canNavigatePrevious={canNavigatePrevious}
          cancelHref={cancelHref}
          cancelLabel={cancelLabel}
          captionCollection={captionCollection}
          currentNotePosition={currentNotePosition}
          hasTargetCollection={hasTargetCollection}
          isCreateMode={isCreateMode}
          onAddBefore={onAddBefore}
          onCancel={onCancel}
          onCopyDetails={handleCopyNoteDetails}
          onJumpToPosition={onJumpToPosition}
          onNavigateNext={onNavigateNext}
          onNavigatePrevious={onNavigatePrevious}
          onPasteDetails={handlePasteNoteDetails}
          onSaveIntent={setSaveIntent}
          positionInvalid={positionInvalid}
          saving={saving}
          screenTitle={screenTitle}
          showCounter={showCounter}
          totalNotesInView={totalNotesInView}
        />

        {Boolean(error) && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        {/* Mounted even while empty so the region exists before a save
            reports into it. It is a bare live region rather than a status
            role so it never competes with the toast host's status. */}
        <p
          aria-atomic="true"
          aria-live="polite"
          className="note-editor-announcer"
        >
          {saveAnnouncement}
        </p>
        {Boolean(scrapeToast) && <Toast tone="danger">{scrapeToast}</Toast>}

        <form
          aria-busy={saving || undefined}
          className="form-grid"
          id="edit-note-form"
          autoComplete="off"
          onSubmit={handleSubmit}
          ref={formElementRef}
        >
          <NoteIdentityFields
            firstFieldRef={firstFieldRef}
            form={form}
            onChange={handleFieldChange}
            onContextMenu={handleNoteEditorTextContextMenu}
            scrapedFieldSource={scrapedFieldSource}
          />

          <NoteUrlField
            canScrape={canScrapeUrl}
            hasUndo={Boolean(scrapeSummary && scrapeUndo)}
            onChange={handleFieldChange}
            onContextMenu={handleNoteEditorTextContextMenu}
            onScrape={() => handleAutoPopulate(form.url)}
            onUndo={handleUndoScrape}
            scrapeSummaryText={scrapeSummaryText}
            scraping={scraping}
            url={form.url}
          />

          <NoteNotesField
            form={form}
            onChange={handleFieldChange}
            onContextMenu={handleNoteEditorTextContextMenu}
            scrapedFieldSource={scrapedFieldSource}
          />

          <NoteOwnershipField owned={form.owned} onChange={handleOwnedChange} />

          <NoteImageSlots images={images} imagesGroupId={imagesGroupId} />

          <NoteTagsSection
            inputProps={
              // TS's InputHTMLAttributes has no data-* index of its own,
              // Though JSX allows the attribute.
              {
                "data-note-editor-context-field": "true",
                onContextMenu: handleNoteEditorTextContextMenu,
              } as InputHTMLAttributes<HTMLInputElement>
            }
            onChange={handleTagsChange}
            onSearch={setTagCloudQuery}
            onSelectSuggestion={(tag) => tagsFieldRef.current?.add(tag)}
            selected={form.tags}
            suggestions={suggestions}
            tagCloudQuery={tagCloudQuery}
            tagsFieldRef={tagsFieldRef}
          />

          <CollectionPositionFields
            collections={collections}
            currentCollectionId={selectedCollectionId}
            emptyPositionMessage={resolvedEmptyPositionMessage}
            onCollectionChange={handleDestinationCollectionChange}
            onPositionModeChange={handlePositionModeChange}
            onPositionReferenceChange={setPositionReferenceId}
            onShowCollectionAfterChange={setShowCollectionAfterSave}
            positionError={destinationNotesError}
            positionLoading={destinationNotesLoading}
            positionMode={positionMode}
            positionNotes={otherNotes}
            positionReferenceId={positionReferenceId}
            selectedCollectionId={destinationCollectionId}
            showAfterAction="saving"
            showCollectionAfter={showCollectionAfterSave}
            showKeepPosition={!isCreateMode && !movingToDifferentCollection}
          />
        </form>

        <ScrapedDetailsPanel scrapeDetails={scrapeDetails} />

        {/* Destructive, and it stays away from the save path: at the foot of
            the record, under a hairline, named for what it removes. */}
        {Boolean(!isCreateMode && onDelete) && (
          <div className="note-editor-danger-zone">
            <button
              className="button button-danger-soft"
              data-shortcut="Ctrl+D"
              disabled={saving}
              onClick={onDelete}
              type="button"
            >
              Delete note
            </button>
          </div>
        )}
      </div>

      {/* The enlarged scan is a layer above the draft: read-only, and it
          closes back onto the card that opened it. */}
      {imagePreviewItem && (
        <ImagePopover
          alt={imagePreviewItem.alt}
          availableSides={imagePreviewItems.map((item) => item.type)}
          canGoNext={canPageImagePreview}
          canGoPrevious={canPageImagePreview}
          collectionName={captionCollection?.name ?? ""}
          counterPosition={imagePreviewIndex + 1}
          counterTotal={imagePreviewItems.length}
          noteKey={Number(noteId) || 0}
          noteLabel={previewNoteLabel}
          onClose={closeImagePreview}
          onJump={(position) => showImagePreview(position - 1)}
          onNext={() => moveImagePreview(1)}
          onPreviewEnd={() => showImagePreview(imagePreviewItems.length - 1)}
          onPreviewStart={() => showImagePreview(0)}
          onPrevious={() => moveImagePreview(-1)}
          onSelectSide={selectImagePreviewSide}
          side={imagePreviewItem.type}
          src={imagePreviewItem.src}
          thumb={imagePreviewItem.thumb}
        />
      )}
    </section>
  );
};

export { NoteEditForm };
