import { type JSX, useId, useRef } from "react";
import type { PositionMode, SaveSuccessHandler } from "../lib/note-form";
import ImagePopover from "./image-popover";
import NoteEditorFormFields from "./note-edit-form-fields";
import NoteEditorHeader from "./note-form/note-editor-header";
import ScrapeConflictOverlay from "./note-form/scrape-conflict-overlay";
import ScrapedDetailsPanel from "./note-form/scraped-details-panel";
import type { TagsFieldHandle } from "./note-form/note-tags-section";
import noteEditFormHelpersModule from "./note-edit-form-helpers";
import toastModule from "./toast";
import useNoteEditorShortcuts from "../lib/use-note-editor-shortcuts";
import useNoteForm from "../lib/use-note-form";

interface NoteEditFormProperties {
  readonly cancelLabel?: string;
  readonly currentNotePosition?: number;
  readonly initialPositionMode?: PositionMode;
  readonly initialPositionReferenceId?: number;
  readonly nextNoteId?: number;
  readonly noteId?: number | string;
  readonly onAddBefore?: () => void;
  readonly onCancel?: () => void;
  readonly onDelete?: () => void;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly onImagePreviewChange?: (isOpen: boolean) => void;
  readonly onJumpToPosition?: (position: number) => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly onReady?: () => void;
  readonly onSaveSuccess?: SaveSuccessHandler;
  readonly overlay?: boolean;
  readonly previousNoteId?: number;
  readonly selectedCollectionId?: number;
  readonly showCounter?: boolean;
  readonly shortcutsDisabled?: boolean;
  readonly totalNotesInView?: number;
}

const { Toast } = toastModule,
  {
    NoteEditorDangerZone,
    canNavigateTo,
    loadingScreen,
    resolveScreenTitle,
    resolveWrapperClassName,
  } = noteEditFormHelpersModule,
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
  }: NoteEditFormProperties): JSX.Element {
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
      imagePreviewOpen: imagePreviewKey !== undefined,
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
        {scrapeConflictOverlayOpen && <ScrapeConflictOverlay scrape={scrape} />}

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
            onCopyDetails={() => {
              void handleCopyNoteDetails();
            }}
            onJumpToPosition={onJumpToPosition}
            onNavigateNext={onNavigateNext}
            onNavigatePrevious={onNavigatePrevious}
            onPasteDetails={() => {
              void handlePasteNoteDetails();
            }}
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
            onJump={(position) => {
              showImagePreview(position - 1);
            }}
            onNext={() => {
              moveImagePreview(1);
            }}
            onPreviewEnd={() => showImagePreview(imagePreviewItems.length - 1)}
            onPreviewStart={() => showImagePreview(0)}
            onPrevious={() => {
              moveImagePreview(-1);
            }}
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
