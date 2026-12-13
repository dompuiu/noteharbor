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

export interface NoteEditFormProps {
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

function NoteEditForm({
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
  const { id: routeNoteId } = useParams<{ id: string }>();
  const imagesGroupId = useId();
  const tagsFieldRef = useRef<TagsFieldHandle | null>(null);
  // An explicit null noteId means "create a new note" (the table overlay
  // passes null for create, a note id for edit). Only fall back to the route
  // param when no prop was given at all (the standalone /catalog/notes/:id
  // route). Using `??` here would mistake the collection id in
  // /catalog/collections/:id/view for a note id and open the first note for
  // edit instead of a blank form.
  const noteId: number | string | null =
    noteIdProp !== undefined ? noteIdProp : (routeNoteId ?? null);

  const editor = useNoteForm({
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    onCancel,
    onDirtyChange,
    onImagePreviewChange,
    onReady,
    onSaveSuccess,
    selectedCollectionId,
  });
  const { images, placement, scrape } = editor;
  const wrapperClassName = overlay
    ? "edit-note-overlay-content"
    : "screen-stack note-editor-screen";
  const canNavigatePrevious = Boolean(previousNoteId) && !editor.saving;
  const canNavigateNext = Boolean(nextNoteId) && !editor.saving;
  const canScrapeUrl = !scrape.scraping && Boolean(editor.form.url.trim());
  // Create mode titles the screen with the mode's own wording; edit mode
  // titles it with the note's denomination, falling back the same way the
  // slideshow does when the note has none.
  const screenTitle = editor.isCreateMode
    ? "Add note"
    : editor.form.denomination.trim() || "Untitled note";
  const scrapeSummaryText = scrape.scrapeSummary
    ? formatScrapeSummary({
        ...scrape.scrapeSummary,
        count: scrape.scrapedCount,
        source: scrape.scrapeProgress.source,
      })
    : "";

  useNoteEditorShortcuts({
    canNavigateNext,
    canNavigatePrevious,
    imagePreviewOpen: images.imagePreviewKey != null,
    isCreateMode: editor.isCreateMode,
    loading: editor.loading,
    onAddBefore,
    onDelete,
    onNavigateNext,
    onNavigatePrevious,
    onSaveRequest: (intent) => {
      editor.setSaveIntent(intent);
      editor.formElementRef.current?.requestSubmit();
    },
    positionInvalid: placement.positionInvalid,
    saving: editor.saving,
    scrapeConflictOpen: scrape.scrapeConflictOverlayOpen,
    shortcutsDisabled,
  });

  if (editor.loading) {
    return (
      <section className="panel narrow-stack note-editor-screen">
        <p>{editor.isCreateMode ? "Preparing form..." : "Loading note..."}</p>
      </section>
    );
  }

  return (
    <section className={wrapperClassName}>
      {scrape.scrapeConflictOverlayOpen ? (
        <ScrapeConflictOverlay scrape={scrape} />
      ) : null}

      <div className="panel">
        <NoteEditorHeader
          canNavigateNext={canNavigateNext}
          canNavigatePrevious={canNavigatePrevious}
          cancelLabel={cancelLabel}
          captionCollection={placement.captionCollection}
          currentNotePosition={currentNotePosition}
          hasTargetCollection={placement.hasTargetCollection}
          isCreateMode={editor.isCreateMode}
          onAddBefore={onAddBefore}
          onCancel={onCancel}
          onCopyDetails={editor.handleCopyNoteDetails}
          onJumpToPosition={onJumpToPosition}
          onNavigateNext={onNavigateNext}
          onNavigatePrevious={onNavigatePrevious}
          onPasteDetails={editor.handlePasteNoteDetails}
          onSaveIntent={editor.setSaveIntent}
          positionInvalid={placement.positionInvalid}
          saving={editor.saving}
          screenTitle={screenTitle}
          selectedCollectionId={selectedCollectionId}
          showCounter={showCounter}
          totalNotesInView={totalNotesInView}
        />

        {editor.error ? (
          <p className="error-text" role="alert">
            {editor.error}
          </p>
        ) : null}
        {/* Mounted even while empty so the region exists before a save
            reports into it. It is a bare live region rather than a status
            role so it never competes with the toast host's status. */}
        <p aria-atomic="true" aria-live="polite" className="note-editor-announcer">
          {editor.saveAnnouncement}
        </p>
        {scrape.scrapeToast ? (
          <Toast tone="danger">{scrape.scrapeToast}</Toast>
        ) : null}

        <form
          aria-busy={editor.saving || undefined}
          className="form-grid"
          id="edit-note-form"
          autoComplete="off"
          onSubmit={editor.handleSubmit}
          ref={editor.formElementRef}
        >
          <NoteIdentityFields
            firstFieldRef={editor.firstFieldRef}
            form={editor.form}
            onChange={editor.handleFieldChange}
            onContextMenu={handleNoteEditorTextContextMenu}
            scrapedFieldSource={scrape.scrapedFieldSource}
          />

          <NoteUrlField
            canScrape={canScrapeUrl}
            hasUndo={Boolean(scrape.scrapeSummary && scrape.scrapeUndo)}
            onChange={editor.handleFieldChange}
            onContextMenu={handleNoteEditorTextContextMenu}
            onScrape={() => scrape.handleAutoPopulate(editor.form.url)}
            onUndo={scrape.handleUndoScrape}
            scrapeSummaryText={scrapeSummaryText}
            scraping={scrape.scraping}
            url={editor.form.url}
          />

          <NoteNotesField
            form={editor.form}
            onChange={editor.handleFieldChange}
            onContextMenu={handleNoteEditorTextContextMenu}
            scrapedFieldSource={scrape.scrapedFieldSource}
          />

          <NoteOwnershipField
            owned={editor.form.owned}
            onChange={editor.handleOwnedChange}
          />

          <NoteImageSlots images={images} imagesGroupId={imagesGroupId} />

          <NoteTagsSection
            inputProps={
              // TS's InputHTMLAttributes has no data-* index of its own,
              // though JSX allows the attribute.
              {
                "data-note-editor-context-field": "true",
                onContextMenu: handleNoteEditorTextContextMenu,
              } as InputHTMLAttributes<HTMLInputElement>
            }
            onChange={editor.handleTagsChange}
            onSearch={editor.handleTagSearch}
            onSelectSuggestion={(tag) => tagsFieldRef.current?.add(tag)}
            selected={editor.form.tags}
            suggestions={editor.suggestions}
            tagCloudQuery={editor.tagCloudQuery}
            tagsFieldRef={tagsFieldRef}
          />

          <CollectionPositionFields
            collections={editor.collections}
            currentCollectionId={selectedCollectionId}
            emptyPositionMessage={
              placement.destinationCollectionId !== selectedCollectionId
                ? "This note will be the only one in the destination collection."
                : null
            }
            onCollectionChange={placement.handleDestinationCollectionChange}
            onPositionModeChange={placement.handlePositionModeChange}
            onPositionReferenceChange={placement.setPositionReferenceId}
            onShowCollectionAfterChange={placement.setShowCollectionAfterSave}
            positionError={placement.destinationNotesError}
            positionLoading={placement.destinationNotesLoading}
            positionMode={placement.positionMode}
            positionNotes={placement.otherNotes}
            positionReferenceId={placement.positionReferenceId}
            selectedCollectionId={placement.destinationCollectionId}
            showAfterAction="saving"
            showCollectionAfter={placement.showCollectionAfterSave}
            showKeepPosition={
              !editor.isCreateMode && !placement.movingToDifferentCollection
            }
          />
        </form>

        <ScrapedDetailsPanel scrapeDetails={scrape.scrapeDetails} />

        {/* Destructive, and it stays away from the save path: at the foot of
            the record, under a hairline, named for what it removes. */}
        {!editor.isCreateMode && onDelete ? (
          <div className="note-editor-danger-zone">
            <button
              className="button button-danger-soft"
              data-shortcut="Ctrl+D"
              disabled={editor.saving}
              onClick={onDelete}
              type="button"
            >
              Delete note
            </button>
          </div>
        ) : null}
      </div>

      {/* The enlarged scan is a layer above the draft: read-only, and it
          closes back onto the card that opened it. */}
      {images.imagePreviewItem ? (
        <ImagePopover
          alt={images.imagePreviewItem.alt}
          availableSides={images.imagePreviewItems.map((item) => item.type)}
          canGoNext={images.canPageImagePreview}
          canGoPrevious={images.canPageImagePreview}
          collectionName={placement.captionCollection?.name ?? ""}
          counterPosition={images.imagePreviewIndex + 1}
          counterTotal={images.imagePreviewItems.length}
          noteKey={Number(noteId) || 0}
          noteLabel={images.previewNoteLabel}
          onClose={images.closeImagePreview}
          onJump={(position) => images.showImagePreview(position - 1)}
          onNext={() => images.moveImagePreview(1)}
          onPreviewEnd={() =>
            images.showImagePreview(images.imagePreviewItems.length - 1)
          }
          onPreviewStart={() => images.showImagePreview(0)}
          onPrevious={() => images.moveImagePreview(-1)}
          onSelectSide={images.selectImagePreviewSide}
          side={images.imagePreviewItem.type}
          src={images.imagePreviewItem.src}
          thumb={images.imagePreviewItem.thumb}
        />
      ) : null}
    </section>
  );
}

export { TagSuggestionCloud } from "./noteForm/TagSuggestionCloud";
export { NoteEditForm };
