import noteFormModule, {
  type NoteDraftImages,
  type NoteFormState,
  type PositionMode,
  type SaveIntent,
  type SaveSuccessHandler,
} from "./note-form";
import { useRef, useState } from "react";
import type UseNoteFormResult from "./use-note-form-types";
import collectionsModule from "./collections";
import noteFormClipboardModule from "./use-note-form-clipboard";
import noteFormEffectsModule from "./use-note-form-effects";
import noteFormFieldsModule from "./use-note-form-fields";
import noteFormHelpersModule from "./use-note-form-helpers";
import noteFormLoadModule from "./use-note-form-load";
import noteFormSaveModule from "./use-note-form-save";
import { useNavigate } from "react-router-dom";
import useNoteImages from "./use-note-images";
import useNotePlacement from "./use-note-placement";
import useNoteScrape from "./use-note-scrape";

interface UseNoteFormOptions {
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly noteId: number | string | undefined;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly onImagePreviewChange?: (isOpen: boolean) => void;
  readonly onReady?: () => void;
  readonly onSaveSuccess?: SaveSuccessHandler;
  readonly selectedCollectionId: number | undefined;
}

const { emptyNoteForm, isCollectionId, serializeEditorState } = noteFormModule,
  { useCollections } = collectionsModule,
  { collectionCancelHref, isEmptyNoteId } = noteFormHelpersModule,
  { useDirtyBaseline, useDirtyEffects, useReadyEffects } =
    noteFormEffectsModule,
  { useLoadKeyReset, useLoadNoteData } = noteFormLoadModule,
  { createNoteFormClipboard } = noteFormClipboardModule,
  { createNoteFormFields } = noteFormFieldsModule,
  { createNoteFormSave } = noteFormSaveModule,
  useNoteForm = function useNoteForm({
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    onDirtyChange,
    onImagePreviewChange,
    onReady,
    onSaveSuccess,
    selectedCollectionId,
  }: UseNoteFormOptions): UseNoteFormResult {
    const navigate = useNavigate(),
      { collections, setCollectionNoteCount } = useCollections(),
      isCreateMode = isEmptyNoteId(noteId),
      sourceCollectionSelected = isCollectionId(selectedCollectionId),
      cancelHref = collectionCancelHref(selectedCollectionId),
      [form, setForm] = useState<NoteFormState>(emptyNoteForm),
      [suggestions, setSuggestions] = useState<readonly string[]>([]),
      [tagCloudQuery, setTagCloudQuery] = useState(""),
      [loading, setLoading] = useState(true),
      [saving, setSaving] = useState(false),
      [error, setError] = useState(""),
      [saveAnnouncement, setSaveAnnouncement] = useState(""),
      formReference = useRef<NoteFormState>(form),
      firstFieldReference = useRef<HTMLInputElement | null>(null),
      formElementReference = useRef<HTMLFormElement | null>(null),
      saveIntentReference = useRef<SaveIntent>("stay"),
      images = useNoteImages({ denomination: form.denomination }),
      scrape = useNoteScrape({
        formRef: formReference,
        setForm,
        setPendingScrapedImages: images.setPendingScrapedImages,
      }),
      placement = useNotePlacement({
        collections,
        initialPositionMode,
        initialPositionReferenceId,
        isCreateMode,
        noteId,
        selectedCollectionId,
        setError,
        setSuggestions,
      }),
      currentDraftImages = function currentDraftImages(): NoteDraftImages {
        return {
          currentImages: images.currentImages,
          deletedSlots: images.deletedSlots,
          generatedThumbnails: images.generatedThumbnails,
          pendingImages: images.pendingImages,
          pendingScrapedImages: images.pendingScrapedImages,
        };
      },
      editorSnapshot = function editorSnapshot(): string {
        return serializeEditorState({
          ...currentDraftImages(),
          destinationCollectionId: placement.destinationCollectionId,
          form,
          positionMode: placement.positionMode,
          positionReferenceId: placement.positionReferenceId,
          scrapeDetails: scrape.scrapeDetails,
        });
      },
      { dirty, setBaselineSignature } = useDirtyBaseline(
        editorSnapshot,
        loading,
      );

    useDirtyEffects({
      dirty,
      form,
      formRef: formReference,
      imagePreviewKey: images.imagePreviewKey,
      onDirtyChange,
      onImagePreviewChange,
    });
    useLoadKeyReset({
      images,
      initialPositionMode,
      initialPositionReferenceId,
      noteId,
      placement,
      scrape,
      selectedCollectionId,
      setError,
      setForm,
      setLoading,
      setSaveAnnouncement,
    });
    useLoadNoteData({
      images,
      initialPositionMode,
      initialPositionReferenceId,
      noteId,
      placement,
      scrape,
      selectedCollectionId,
      setError,
      setForm,
      setLoading,
      setSuggestions,
      sourceCollectionSelected,
    });
    useReadyEffects({
      firstFieldRef: firstFieldReference,
      loading,
      noteId,
      onReady,
    });

    {
      const { copyNoteDetails, handlePasteNoteDetails } =
          createNoteFormClipboard({
            form,
            images,
            scrape,
            selectedCollectionId,
            setError,
            setForm,
          }),
        { handleFieldChange, handleOwnedChange, handleTagsChange } =
          createNoteFormFields({
            scrape,
            setForm,
          }),
        { handleSubmit: submitNoteForm } = createNoteFormSave({
          collections,
          editorSnapshot,
          form,
          images,
          isCreateMode,
          navigate,
          noteId,
          onSaveSuccess,
          placement,
          scrape,
          selectedCollectionId,
          setBaselineSignature,
          setCollectionNoteCount,
          setError,
          setSaveAnnouncement,
          setSaving,
        }),
        handleCopyNoteDetails =
          async function handleCopyNoteDetails(): Promise<void> {
            await copyNoteDetails(formElementReference.current);
          },
        handleSubmit = async function handleSubmit(
          event: LockedReactFormEvent<LockedHTMLFormElement>,
        ): Promise<void> {
          await submitNoteForm(
            event,
            (): SaveIntent => saveIntentReference.current,
          );
        },
        setSaveIntent = function setSaveIntent(intent: SaveIntent): void {
          saveIntentReference.current = intent;
        };

      return {
        cancelHref,
        collections,
        dirty,
        error,
        firstFieldRef: firstFieldReference,
        form,
        formElementRef: formElementReference,
        handleCopyNoteDetails,
        handleFieldChange,
        handleOwnedChange,
        handlePasteNoteDetails,
        handleSubmit,
        handleTagsChange,
        images,
        isCreateMode,
        loading,
        placement,
        saveAnnouncement,
        saving,
        scrape,
        setSaveIntent,
        setTagCloudQuery,
        suggestions,
        tagCloudQuery,
      };
    }
  };

export default useNoteForm;
