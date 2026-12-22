import {
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import noteFormModule, {
  type NoteDraftImages,
  type NoteFormState,
  type PositionMode,
  type SaveIntent,
  type SaveSuccessHandler,
  type TextFieldName,
} from "./note-form";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import collectionsModule from "./collections";
import errorsModule from "./errors";
import noteClipboardModule from "./note-clipboard";
import routesModule from "./routes";
import { useNavigate } from "react-router-dom";
import useNoteImages from "./use-note-images";
import useNotePlacement from "./use-note-placement";
import useNoteScrape from "./use-note-scrape";

interface UseNoteFormOptions {
  initialPositionMode: PositionMode;
  initialPositionReferenceId: number | undefined;
  noteId: number | string | undefined;
  onDirtyChange?: (isDirty: boolean) => void;
  onImagePreviewChange?: (isOpen: boolean) => void;
  onReady?: () => void;
  onSaveSuccess?: SaveSuccessHandler;
  selectedCollectionId: number | undefined;
}

interface LoadEditorDataOptions {
  noteId: number | string | undefined;
  selectedCollectionId: number | undefined;
  sourceCollectionSelected: boolean;
}

interface DirtyEffectsOptions {
  dirty: boolean;
  form: NoteFormState;
  formRef: { current: NoteFormState };
  imagePreviewKey: ReturnType<typeof useNoteImages>["imagePreviewKey"];
  onDirtyChange: ((isDirty: boolean) => void) | undefined;
  onImagePreviewChange: ((isOpen: boolean) => void) | undefined;
}

interface LoadKeyResetOptions {
  images: ReturnType<typeof useNoteImages>;
  initialPositionMode: PositionMode;
  initialPositionReferenceId: number | undefined;
  noteId: number | string | undefined;
  placement: ReturnType<typeof useNotePlacement>;
  scrape: ReturnType<typeof useNoteScrape>;
  selectedCollectionId: number | undefined;
  setError: Dispatch<SetStateAction<string>>;
  setForm: Dispatch<SetStateAction<NoteFormState>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setSaveAnnouncement: Dispatch<SetStateAction<string>>;
}

interface LoadNoteDataOptions {
  images: ReturnType<typeof useNoteImages>;
  initialPositionMode: PositionMode;
  initialPositionReferenceId: number | undefined;
  noteId: number | string | undefined;
  placement: ReturnType<typeof useNotePlacement>;
  scrape: ReturnType<typeof useNoteScrape>;
  selectedCollectionId: number | undefined;
  setError: Dispatch<SetStateAction<string>>;
  setForm: Dispatch<SetStateAction<NoteFormState>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setSuggestions: Dispatch<SetStateAction<string[]>>;
  sourceCollectionSelected: boolean;
}

interface ReadyEffectsOptions {
  firstFieldRef: { current: HTMLInputElement | null };
  loading: boolean;
  noteId: number | string | undefined;
  onReady: (() => void) | undefined;
}

interface CompleteSavedNoteOptions {
  destinationName: string;
  intent: SaveIntent;
  result: Awaited<ReturnType<typeof saveNoteDraft>>;
  targetCollectionId: number;
}

const {
    NOTE_TEXT_FIELD_NAMES,
    emptyNoteForm,
    isCollectionId,
    isTextFieldName,
    noteToForm,
    saveNoteDraft,
    serializeEditorState,
    validateNoteDraft,
  } = noteFormModule,
  {
    copyTextToClipboard,
    formatNoteAsTsvRow,
    parseNoteDetailsFromClipboardText,
    readTextFromClipboard,
  } = noteClipboardModule,
  { getNote, getNotes, getTags } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  { errorMessage } = errorsModule,
  { useCollections } = collectionsModule,
  collectionCancelHref = function collectionCancelHref(
    selectedCollectionId: number | undefined,
  ): string {
    if (isCollectionId(selectedCollectionId)) {
      return CATALOG_ROUTES.collection(selectedCollectionId);
    }
    return CATALOG_ROUTES.collections;
  },
  pastedDetailsText = function pastedDetailsText(
    details: Record<string, string | string[]>,
    name: TextFieldName,
  ): string {
    const value = details[name];
    if (Array.isArray(value)) {
      return value.join(", ");
    }
    return String(value);
  },
  pastedTagsFrom = function pastedTagsFrom(
    details: Record<string, string | string[]>,
  ): string[] {
    const pastedTags = details.tags;
    if (Array.isArray(pastedTags)) {
      return pastedTags;
    }
    return [];
  },
  pastedFieldsFrom = function pastedFieldsFrom(
    details: Record<string, string | string[]>,
  ): Record<string, string> {
    return Object.fromEntries(
      NOTE_TEXT_FIELD_NAMES.map((name) => {
        const returnValue: [string, string] = [
          name,
          pastedDetailsText(details, name),
        ];
        return returnValue;
      }),
    );
  },
  loadEditorData = function loadEditorData({
    noteId,
    selectedCollectionId,
    sourceCollectionSelected,
  }: LoadEditorDataOptions) {
    let tagsPromise, notesPromise;
    if (sourceCollectionSelected) {
      tagsPromise = getTags(selectedCollectionId);
      notesPromise = getNotes(selectedCollectionId);
    } else {
      tagsPromise = Promise.resolve({ tags: [] });
      notesPromise = Promise.resolve({ notes: [] });
    }
    if (noteId) {
      return Promise.all([
        getNote(Number(noteId), selectedCollectionId),
        tagsPromise,
        notesPromise,
      ]);
    }
    return Promise.all([Promise.resolve({}), tagsPromise, notesPromise]);
  },
  useDirtyBaseline = function useDirtyBaseline(
    editorSnapshot: () => string,
    isLoading: boolean,
  ) {
    const currentSignature = editorSnapshot(),
      [baselineSignature, setBaselineSignature] = useState<
        string | undefined
      >(),
      [baselineLoading, setBaselineLoading] = useState(isLoading);
    if (baselineLoading !== isLoading) {
      setBaselineLoading(isLoading);
      let nextBaseline;
      if (isLoading) {
        nextBaseline = undefined;
      } else {
        nextBaseline = currentSignature;
      }
      setBaselineSignature(nextBaseline);
    }
    return {
      dirty:
        !isLoading &&
        baselineSignature != undefined &&
        currentSignature !== baselineSignature,
      setBaselineSignature,
    };
  },
  useDirtyEffects = function useDirtyEffects({
    dirty,
    form,
    formRef,
    imagePreviewKey,
    onDirtyChange,
    onImagePreviewChange,
  }: DirtyEffectsOptions) {
    // The scrape resolves asynchronously, so it reads the latest form from a
    // Mirror rather than from the state captured when it started.
    useEffect(() => {
      formRef.current = form;
    }, [form, formRef]);

    useEffect(() => {
      onDirtyChange?.(dirty);
    }, [dirty, onDirtyChange]);

    useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

    // The editor overlay keys its Escape handling off this: the Image popover
    // Layers above the editor, so the press that closes it must not also close
    // The screen (and its draft) underneath.
    useEffect(() => {
      onImagePreviewChange?.(imagePreviewKey != undefined);
    }, [imagePreviewKey, onImagePreviewChange]);

    useEffect(
      () => () => onImagePreviewChange?.(false),
      [onImagePreviewChange],
    );
  },
  // eslint-disable-next-line eslint/max-statements -- Early-return guard adds a statement.
  useLoadKeyReset = function useLoadKeyReset({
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
  }: LoadKeyResetOptions) {
    const loadKey = `${noteId ?? ""}:${selectedCollectionId ?? ""}:${initialPositionMode}:${initialPositionReferenceId ?? ""}`,
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>();
    if (preparedLoadKey === loadKey) {
      return;
    }

    setPreparedLoadKey(loadKey);
    setLoading(true);
    setError("");
    setSaveAnnouncement("");
    setForm(emptyNoteForm);
    images.reset();
    placement.reset();
    scrape.reset();
  },
  useLoadNoteData = function useLoadNoteData({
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
  }: LoadNoteDataOptions) {
    const applyLoadedNote = useEffectEvent(
        (
          notePayload: { note?: DomainTypes.Note } | undefined,
          tags: { tags: { name: string }[] },
          notesPayload: { notes: DomainTypes.Note[] },
        ) => {
          if (notePayload?.note) {
            setForm(noteToForm(notePayload.note));
            images.loadNote(notePayload.note);
            if (notePayload.note.scraped_data) {
              scrape.setScrapeDetails(notePayload.note.scraped_data);
            }
          }
          setSuggestions(tags.tags.map((tag) => tag.name));
          placement.setAllNotes(notesPayload.notes);
        },
      ),
      cancelPendingScrape = useEffectEvent(() => {
        scrape.cancelPendingBrowser();
      });

    useEffect(() => {
      let isActive = true;
      const applyLoaded = function applyLoaded(
          loaded: Awaited<ReturnType<typeof loadEditorData>>,
        ): void {
          if (!isActive) {
            return;
          }

          const [notePayload, tagsPayload, notesPayload] = loaded;
          applyLoadedNote(notePayload, tagsPayload, notesPayload);
        },
        loadNoteData = async function loadNoteData(): Promise<void> {
          try {
            applyLoaded(
              await loadEditorData({
                noteId,
                selectedCollectionId,
                sourceCollectionSelected,
              }),
            );
          } catch (fetchError: unknown) {
            if (isActive) {
              setError(errorMessage(fetchError));
            }
          } finally {
            if (isActive) {
              setLoading(false);
            }
          }
        };
      void loadNoteData();

      return () => {
        isActive = false;
        cancelPendingScrape();
      };
    }, [
      initialPositionMode,
      initialPositionReferenceId,
      noteId,
      selectedCollectionId,
      setError,
      setLoading,
      sourceCollectionSelected,
    ]);
  },
  useReadyEffects = function useReadyEffects({
    firstFieldRef,
    loading,
    noteId,
    onReady,
  }: ReadyEffectsOptions) {
    useEffect(() => {
      if (!loading) {
        onReady?.();
      }
    }, [loading, onReady]);

    useEffect(() => {
      if (loading) {
        return;
      }

      firstFieldRef.current?.focus();
    }, [firstFieldRef, loading, noteId]);
  },
  useNoteForm = function useNoteForm({
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    onDirtyChange,
    onImagePreviewChange,
    onReady,
    onSaveSuccess,
    selectedCollectionId,
  }: UseNoteFormOptions) {
    const navigate = useNavigate(),
      { collections, setCollectionNoteCount } = useCollections(),
      isCreateMode = !noteId,
      sourceCollectionSelected = isCollectionId(selectedCollectionId),
      cancelHref = collectionCancelHref(selectedCollectionId),
      [form, setForm] = useState<NoteFormState>(emptyNoteForm),
      [suggestions, setSuggestions] = useState<string[]>([]),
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
      const handleFieldChange = function handleFieldChange(
          event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
        ): void {
          const { name, value } = event.target;

          if (!isTextFieldName(name)) {
            return;
          }

          setForm((current) => ({ ...current, [name]: value }));

          // Editing a harvested field makes the value the user's, not the page's:
          // Dropping it from the undo also drops its provenance mark.
          scrape.handleFieldEdited(name);
        },
        handleOwnedChange = function handleOwnedChange(isOwned: boolean): void {
          setForm((current) => ({ ...current, owned: isOwned }));
        },
        handleTagsChange = function handleTagsChange(tags: string[]): void {
          setForm((current) => ({ ...current, tags }));
        },
        handleCopyNoteDetails =
          async function handleCopyNoteDetails(): Promise<void> {
            let formData;
            if (formElementReference.current) {
              formData = new FormData(formElementReference.current);
            } else {
              formData = undefined;
            }

            const fieldValue = (name: string, fallback = ""): string => {
                if (!formData) {
                  return fallback;
                }

                const value = formData.get(name);
                if (typeof value === "string") {
                  return value;
                }
                return fallback;
              },
              // `noteClipboard` is typed against a full Note, but this row is the draft
              // Form's field subset (the helper reads only those fields).
              clipboardValue = formatNoteAsTsvRow({
                catalog_number: fieldValue(
                  "catalog_number",
                  form.catalog_number,
                ),
                denomination: fieldValue("denomination", form.denomination),
                grade: fieldValue("grade", form.grade),
                grading_company: fieldValue(
                  "grading_company",
                  form.grading_company,
                ),
                issue_date: fieldValue("issue_date", form.issue_date),
                notes: fieldValue("notes", form.notes),
                serial: fieldValue("serial", form.serial),
                tags: form.tags,
                url: fieldValue("url", form.url),
                watermark: fieldValue("watermark", form.watermark),
              } as unknown as DomainTypes.Note);

            try {
              await copyTextToClipboard(clipboardValue);
              setError("");
            } catch {
              setError("Could not copy note details to clipboard.");
            }
          },
        handlePasteNoteDetails =
          async function handlePasteNoteDetails(): Promise<void> {
            try {
              const clipboardValue = await readTextFromClipboard(),
                pastedDetails =
                  parseNoteDetailsFromClipboardText(clipboardValue);
              setForm((current) => {
                const returnValue = {
                  ...current,
                  ...pastedFieldsFrom(pastedDetails),
                  tags: pastedTagsFrom(pastedDetails),
                };
                return returnValue;
              });
              setError("");
            } catch (pasteError) {
              if (
                Error.isError(pasteError) &&
                pasteError.message ===
                  "Clipboard does not contain note details in the expected format."
              ) {
                setError(pasteError.message);
                return;
              }

              setError("Could not read note details from clipboard.");
            }
          },
        setSaveIntent = function setSaveIntent(intent: SaveIntent): void {
          saveIntentReference.current = intent;
        },
        // Landing in another collection: the default is to show it there, while the
        // Checkbox's opt-out reports the change here. The edit-move and
        // Create-into-another paths both end here, so the two cannot drift.
        landInCollection = function landInCollection({
          collection,
          collectionId,
          message,
          note,
          removing = false,
        }: {
          collection: DomainTypes.Collection | undefined;
          collectionId: number;
          message: string;
          note: DomainTypes.Note;
          removing?: boolean;
        }): void {
          reportLandedCounts(collectionId, { removing });

          if (placement.showCollectionAfterSave) {
            void navigate(CATALOG_ROUTES.collection(collectionId), {
              state: { highlightNoteIds: [note.id], toast: message },
            });
            return;
          }

          if (onSaveSuccess) {
            onSaveSuccess({
              collection,
              intent: saveIntentReference.current,
              message,
              note,
            });
            return;
          }

          void navigate(CATALOG_ROUTES.collection(collectionId));
        },
        // A cross-collection save leaves the rail behind: with "show after" on, this
        // Screen navigates away before the source table can report the note leaving,
        // And the showcase editor's table knows nothing about either collection.
        // One note is worth one either way, so the rows move by one from the counts
        // The rail already carries. The destination's own table confirms the exact
        // Number when it loads.
        decrementSourceCollectionCount =
          function decrementSourceCollectionCount(
            sourceCollectionId: number,
          ): void {
            if (typeof setCollectionNoteCount !== "function") {
              return;
            }

            const source =
              collections.find((entry) => entry.id === sourceCollectionId) ??
              undefined;

            if (source) {
              setCollectionNoteCount(
                sourceCollectionId,
                Math.max(0, Number(source.note_count) - 1),
              );
            }
          },
        incrementDestinationCollectionCount =
          function incrementDestinationCollectionCount(
            collectionId: number,
          ): void {
            if (typeof setCollectionNoteCount !== "function") {
              return;
            }

            const destination =
              collections.find((entry) => entry.id === collectionId) ??
              undefined;

            if (destination) {
              setCollectionNoteCount(
                collectionId,
                Number(destination.note_count) + 1,
              );
            }
          },
        reportLandedCounts = function reportLandedCounts(
          collectionId: number,
          { removing }: { removing: boolean },
        ): void {
          if (typeof setCollectionNoteCount !== "function") {
            return;
          }

          const sourceCollectionId = selectedCollectionId;

          if (removing && sourceCollectionId != undefined) {
            decrementSourceCollectionCount(sourceCollectionId);
          }

          incrementDestinationCollectionCount(collectionId);
        },
        navigateAfterSave = function navigateAfterSave(): void {
          if (isCollectionId(selectedCollectionId)) {
            void navigate(CATALOG_ROUTES.collection(selectedCollectionId));
            return;
          }
          void navigate(CATALOG_ROUTES.collections);
        },
        completeMovedSave = function completeMovedSave(
          destinationName: string,
          result: Awaited<ReturnType<typeof saveNoteDraft>>,
        ): void {
          if (placement.destinationCollectionId == undefined) {
            setError("Select a collection before saving the note.");
            return;
          }

          landInCollection({
            collection: placement.targetCollection,
            collectionId: placement.destinationCollectionId,
            message: `Moved to ${destinationName}.`,
            note: result.note,
            removing: true,
          });
        },
        completeElsewhereCreate = function completeElsewhereCreate(
          destinationName: string,
          result: Awaited<ReturnType<typeof saveNoteDraft>>,
          targetCollectionId: number,
        ): void {
          landInCollection({
            collection: placement.targetCollection,
            collectionId: targetCollectionId,
            message: `Note added to ${destinationName}.`,
            note: result.note,
          });
        },
        completeSaveSuccess = function completeSaveSuccess(
          intent: SaveIntent,
          result: Awaited<ReturnType<typeof saveNoteDraft>>,
        ): void {
          if (!onSaveSuccess) {
            navigateAfterSave();
            return;
          }

          onSaveSuccess({
            intent,
            note: result.note,
            reorderedNotes: result.reorderedNotes,
          });
          // Staying on an edited Note leaves no other signal that the save
          // Finished — the button only says it started and the route stays put.
          // A create switches into edit mode (a new route and title), so it
          // Already reports itself; this keeps the live region honest.
          if (intent === "stay" && !isCreateMode) {
            setSaveAnnouncement("Note saved.");
          }
        },
        completeSavedNote = function completeSavedNote({
          destinationName,
          intent,
          result,
          targetCollectionId,
        }: CompleteSavedNoteOptions): void {
          if (result.moved) {
            completeMovedSave(destinationName, result);
            return;
          }

          // Saving an edit keeps the same note loaded, so the snapshot has to be
          // Re-taken here; a create reloads the new note (and re-snapshots on
          // Load) because the overlay switches into edit mode.
          if (!isCreateMode) {
            setBaselineSignature(editorSnapshot());
          }

          // A create can pick another collection: the note was written straight
          // Into it, so the destination is either shown (default) or reported
          // With a toast while the table stays put.
          if (isCreateMode && placement.destinationDiffers) {
            completeElsewhereCreate(
              destinationName,
              result,
              targetCollectionId,
            );
            return;
          }

          completeSaveSuccess(intent, result);
        },
        submitValidatedNote = async function submitValidatedNote(
          targetCollectionId: number,
        ): Promise<void> {
          setSaving(true);
          setError("");
          setSaveAnnouncement("");

          const destinationName =
            placement.targetCollection?.name ?? "the collection";

          try {
            const result = await saveNoteDraft({
                destinationCollectionId: placement.destinationCollectionId,
                draft: {
                  deletedSlots: images.deletedSlots,
                  form,
                  generatedThumbnails: images.generatedThumbnails,
                  pendingImages: images.pendingImages,
                  pendingScrapedImages: images.pendingScrapedImages,
                  scrapeDetails: scrape.scrapeDetails,
                },
                isCreateMode,
                movingToDifferentCollection:
                  placement.movingToDifferentCollection,
                noteId,
                positionMode: placement.positionMode,
                positionReferenceId: placement.positionReferenceId,
                selectedCollectionId,
                targetCollectionId,
              }),
              intent = saveIntentReference.current;
            completeSavedNote({
              destinationName,
              intent,
              result,
              targetCollectionId,
            });
          } catch (saveError) {
            setError(errorMessage(saveError));
          }
          setSaving(false);
        },
        handleSubmit = async function handleSubmit(
          event: FormEvent<HTMLFormElement>,
        ): Promise<void> {
          event.preventDefault();

          const validationError = validateNoteDraft({
            targetCollectionId: placement.targetCollectionId,
          });

          if (validationError) {
            setError(validationError);
            return;
          }

          if (placement.targetCollectionId == undefined) {
            return;
          }

          await submitValidatedNote(placement.targetCollectionId);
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
