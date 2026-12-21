import { type InputHTMLAttributes, type RefObject, useId, useRef } from "react";
import NoteTagsSection, {
  type TagsFieldHandle,
} from "./note-form/note-tags-section";
import type { PositionMode, SaveSuccessHandler } from "../lib/note-form";
import noteScrapeModule, {
  type ScrapeProgress,
  type ScrapeSummary,
} from "../lib/note-scrape";
import ImagePopover from "./image-popover";
import NoteEditorHeader from "./note-form/note-editor-header";
import NoteImageSlots from "./note-form/note-image-slots";
import NoteOwnershipField from "./note-form/note-ownership-field";
import ScrapeConflictOverlay from "./note-form/scrape-conflict-overlay";
import ScrapedDetailsPanel from "./note-form/scraped-details-panel";
import collectionPositionFieldsModule from "./collection-position-fields";
import desktopBridgeModule from "../lib/desktop-bridge";
import noteIdentityFieldsModule from "./note-form/note-identity-fields";
import toastModule from "./toast";
import useNoteEditorShortcuts from "../lib/use-note-editor-shortcuts";
import useNoteForm from "../lib/use-note-form";

interface NoteEditFormProperties {
  cancelLabel?: string;
  currentNotePosition?: number;
  initialPositionMode?: PositionMode;
  initialPositionReferenceId?: number;
  nextNoteId?: number;
  noteId?: number | string;
  onAddBefore?: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onImagePreviewChange?: (isOpen: boolean) => void;
  onJumpToPosition?: (position: number) => void;
  onNavigateNext?: () => void;
  onNavigatePrevious?: () => void;
  onReady?: () => void;
  onSaveSuccess?: SaveSuccessHandler;
  overlay?: boolean;
  previousNoteId?: number;
  selectedCollectionId?: number;
  showCounter?: boolean;
  shortcutsDisabled?: boolean;
  totalNotesInView?: number;
}

const { NoteIdentityFields, NoteNotesField, NoteUrlField } =
    noteIdentityFieldsModule,
  { CollectionPositionFields } = collectionPositionFieldsModule,
  { Toast } = toastModule,
  { formatScrapeSummary } = noteScrapeModule,
  { handleNoteEditorTextContextMenu } = desktopBridgeModule,
  resolveWrapperClassName = function resolveWrapperClassName(
    isOverlay: boolean,
  ): string {
    if (isOverlay) {
      return "edit-note-overlay-content";
    }
    return "screen-stack note-editor-screen";
  },
  canNavigateTo = function canNavigateTo(
    noteId: number | undefined,
    isSaving: boolean,
  ): boolean {
    return Boolean(noteId) && !isSaving;
  },
  canResolveScrapeUrl = function canResolveScrapeUrl(
    isScraping: boolean,
    url: string,
  ): boolean {
    return !isScraping && Boolean(url.trim());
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
  },
  NoteEditorFormFields = function NoteEditorFormFields({
    editor,
    imagesGroupId,
    selectedCollectionId,
    tagsFieldRef,
  }: {
    editor: ReturnType<typeof useNoteForm>;
    imagesGroupId: string;
    selectedCollectionId: number | undefined;
    tagsFieldRef: RefObject<TagsFieldHandle | null>;
  }) {
    const {
        collections,
        firstFieldRef,
        form,
        formElementRef,
        handleFieldChange,
        handleOwnedChange,
        handleSubmit,
        handleTagsChange,
        isCreateMode,
        saving,
        setTagCloudQuery,
        suggestions,
        tagCloudQuery,
      } = editor,
      { images, placement, scrape } = editor,
      {
        destinationCollectionId,
        destinationNotesError,
        destinationNotesLoading,
        handleDestinationCollectionChange,
        handlePositionModeChange,
        movingToDifferentCollection,
        otherNotes,
        positionMode,
        positionReferenceId,
        setPositionReferenceId,
        setShowCollectionAfterSave,
        showCollectionAfterSave,
      } = placement,
      {
        handleAutoPopulate,
        handleUndoScrape,
        scrapeProgress,
        scrapeSummary,
        scrapeUndo,
        scrapedCount,
        scrapedFieldSource,
        scraping,
      } = scrape,
      canScrapeUrl = canResolveScrapeUrl(scraping, form.url),
      scrapeSummaryText = resolveScrapeSummaryText(
        scrapeSummary,
        scrapedCount,
        scrapeProgress,
      );
    return (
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
    );
  },
  NoteEditorDangerZone = function NoteEditorDangerZone({
    onDelete,
    saving,
  }: {
    onDelete: (() => void) | undefined;
    saving: boolean;
  }) {
    return (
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
    );
  },
  NoteEditForm = function NoteEditForm({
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
  }: NoteEditFormProperties) {
    const imagesGroupId = useId(),
      tagsFieldReference = useRef<TagsFieldHandle | null>(null),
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
        error,
        form,
        formElementRef,
        handleCopyNoteDetails,
        handlePasteNoteDetails,
        isCreateMode,
        loading,
        saveAnnouncement,
        saving,
        setSaveIntent,
      } = editor,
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
      { captionCollection, hasTargetCollection, positionInvalid } = placement,
      { scrapeConflictOverlayOpen, scrapeDetails, scrapeToast } = scrape,
      wrapperClassName = resolveWrapperClassName(overlay),
      canNavigatePrevious = canNavigateTo(previousNoteId, saving),
      canNavigateNext = canNavigateTo(nextNoteId, saving),
      screenTitle = resolveScreenTitle(isCreateMode, form.denomination);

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

          <NoteEditorFormFields
            editor={editor}
            imagesGroupId={imagesGroupId}
            selectedCollectionId={selectedCollectionId}
            tagsFieldRef={tagsFieldReference}
          />

          <ScrapedDetailsPanel scrapeDetails={scrapeDetails} />

          {/* Destructive, and it stays away from the save path: at the foot of
            the record, under a hairline, named for what it removes. */}
          {Boolean(!isCreateMode && onDelete) && (
            <NoteEditorDangerZone onDelete={onDelete} saving={saving} />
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
