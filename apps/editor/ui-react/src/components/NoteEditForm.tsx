import type { Collection, Note } from "../types/domain";
import type { PositionMode, SaveIntent } from "../lib/noteForm";
import type { ScrapeProgress, ScrapeSummary } from "../lib/noteScrape";
import { useId, useRef } from "react";
import ImagePopover from "./ImagePopover";
import type { InputHTMLAttributes } from "react";
import NoteEditorHeader from "./noteForm/NoteEditorHeader";
import NoteImageSlots from "./noteForm/NoteImageSlots";
import NoteOwnershipField from "./noteForm/NoteOwnershipField";
import NoteTagsSection from "./noteForm/NoteTagsSection";
import ScrapeConflictOverlay from "./noteForm/ScrapeConflictOverlay";
import ScrapedDetailsPanel from "./noteForm/ScrapedDetailsPanel";
import type { TagsFieldHandle } from "./noteForm/NoteTagsSection";
import collectionPositionFieldsModule from "./CollectionPositionFields";
import desktopBridgeModule from "../lib/desktopBridge";
import noteIdentityFieldsModule from "./noteForm/NoteIdentityFields";
import noteScrapeModule from "../lib/noteScrape";
import toastModule from "./Toast";
import useNoteEditorShortcuts from "../lib/useNoteEditorShortcuts";
import useNoteForm from "../lib/useNoteForm";

interface NoteEditFormProps {
  cancelLabel?: string;
  currentNotePosition?: number;
  initialPositionMode?: PositionMode;
  initialPositionReferenceId?: number;
  nextNoteId?: number;
  noteId?: number | string;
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
    reorderedNotes: Note[] | undefined,
    collection?: Collection,
    intent?: SaveIntent,
    message?: string,
  ) => void;
  overlay?: boolean;
  previousNoteId?: number;
  selectedCollectionId?: number;
  showCounter?: boolean;
  shortcutsDisabled?: boolean;
  totalNotesInView?: number;
}

let { NoteIdentityFields, NoteNotesField, NoteUrlField } =
    noteIdentityFieldsModule,
  { CollectionPositionFields } = collectionPositionFieldsModule,
  { Toast } = toastModule,
  { formatScrapeSummary } = noteScrapeModule,
  { handleNoteEditorTextContextMenu } = desktopBridgeModule,
  resolveWrapperClassName = function resolveWrapperClassName(
    overlay: boolean,
  ): string {
    if (overlay) {
      return "edit-note-overlay-content";
    }
    return "screen-stack note-editor-screen";
  },
  canNavigateTo = function canNavigateTo(
    noteId: number | undefined,
    saving: boolean,
  ): boolean {
    return Boolean(noteId) && !saving;
  },
  resolveCanScrapeUrl = function resolveCanScrapeUrl(
    scraping: boolean,
    url: string,
  ): boolean {
    return !scraping && Boolean(url.trim());
  },
  // Create mode titles the screen with the mode's own wording; edit mode
  // Titles it with the note's denomination, falling back the same way the
  // Slideshow does when the note has none.
  resolveScreenTitle = function resolveScreenTitle(
    isCreateMode: boolean,
    denomination: string,
  ): string {
    if (isCreateMode) {
      return "Add note";
    }
    return denomination.trim() || "Untitled note";
  },
  resolveScrapeSummaryText = function resolveScrapeSummaryText(
    scrapeSummary: ScrapeSummary | undefined,
    scrapedCount: number,
    scrapeProgress: ScrapeProgress,
  ): string {
    if (scrapeSummary) {
      return formatScrapeSummary({
        ...scrapeSummary,
        count: scrapedCount,
        source: scrapeProgress.source,
      });
    }
    return "";
  },
  resolveEmptyPositionMessage = function resolveEmptyPositionMessage(
    destinationCollectionId: number | undefined,
    selectedCollectionId: number | undefined,
  ): string | undefined {
    if (destinationCollectionId !== selectedCollectionId) {
      return "This note will be the only one in the destination collection.";
    }
    return undefined;
  },
  loadingScreen = function loadingScreen(isCreateMode: boolean) {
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
  };

const NoteEditForm = function NoteEditForm({
  cancelLabel = "Cancel",
  currentNotePosition,
  initialPositionMode = "end",
  initialPositionReferenceId,
  nextNoteId,
  noteId,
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
  previousNoteId,
  selectedCollectionId,
  showCounter = true,
  shortcutsDisabled = false,
  totalNotesInView = 0,
}: NoteEditFormProps) {
  const imagesGroupId = useId(),
    tagsFieldRef = useRef<TagsFieldHandle | null>(null),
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
    } = scrape,
    wrapperClassName = resolveWrapperClassName(overlay),
    canNavigatePrevious = canNavigateTo(previousNoteId, saving),
    canNavigateNext = canNavigateTo(nextNoteId, saving),
    canScrapeUrl = resolveCanScrapeUrl(scraping, form.url),
    screenTitle = resolveScreenTitle(isCreateMode, form.denomination),
    scrapeSummaryText = resolveScrapeSummaryText(
      scrapeSummary,
      scrapedCount,
      scrapeProgress,
    );

  useNoteEditorShortcuts({
    canNavigateNext,
    canNavigatePrevious,
    imagePreviewOpen: imagePreviewKey != undefined,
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
    return loadingScreen(isCreateMode);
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
            emptyPositionMessage={resolveEmptyPositionMessage(
              destinationCollectionId,
              selectedCollectionId,
            )}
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

export default NoteEditForm;
