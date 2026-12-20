import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { getNote, getNotes, getTags } from "./api";
import { useCollections } from "./collections";
import { errorMessage } from "./errors";
import {
  emptyNoteForm,
  isCollectionId,
  isTextFieldName,
  NOTE_TEXT_FIELD_NAMES,
  noteToForm,
  saveNoteDraft,
  serializeEditorState,
  validateNoteDraft,
} from "./noteForm";
import type {
  NoteDraftImages,
  NoteFormState,
  PositionMode,
  SaveIntent,
  TextFieldName,
} from "./noteForm";
import { useNoteImages } from "./useNoteImages";
import { useNotePlacement } from "./useNotePlacement";
import { useNoteScrape } from "./useNoteScrape";
import {
  copyTextToClipboard,
  formatNoteAsTsvRow,
  parseNoteDetailsFromClipboardText,
  readTextFromClipboard,
} from "./noteClipboard";
import { CATALOG_ROUTES } from "./routes";
import type { Collection, Note } from "../types/domain";

type SaveSuccessHandler = (
  note: Note,
  reorderedNotes: Note[] | undefined,
  collection?: Collection,
  intent?: SaveIntent,
  message?: string,
) => void;

interface UseNoteFormOptions {
  initialPositionMode: PositionMode;
  initialPositionReferenceId: number | undefined;
  noteId: number | string | undefined;
  onDirtyChange?: (dirty: boolean) => void;
  onImagePreviewChange?: (open: boolean) => void;
  onReady?: () => void;
  onSaveSuccess?: SaveSuccessHandler;
  selectedCollectionId: number | undefined;
}

let collectionCancelHref = function collectionCancelHref(
  selectedCollectionId: number | undefined,
): string {
  if (isCollectionId(selectedCollectionId)) {
    return CATALOG_ROUTES.collection(selectedCollectionId);
  }
  return CATALOG_ROUTES.collections;
};

export const useNoteForm = function useNoteForm({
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
    formRef = useRef<NoteFormState>(form),
    firstFieldRef = useRef<HTMLInputElement | null>(null),
    formElementRef = useRef<HTMLFormElement | null>(null),
    saveIntentRef = useRef<SaveIntent>("stay"),
    images = useNoteImages({ denomination: form.denomination }),
    scrape = useNoteScrape({
      formRef,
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
    });

  let currentDraftImages = function currentDraftImages(): NoteDraftImages {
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
    };

  {
    const currentSignature = editorSnapshot(),
      [baselineSignature, setBaselineSignature] = useState<string | undefined>(
        undefined,
      ),
      [baselineLoading, setBaselineLoading] = useState(loading);
    if (baselineLoading !== loading) {
      setBaselineLoading(loading);
      let value2;
      if (loading) {
        value2 = undefined;
      } else {
        value2 = currentSignature;
      }
      setBaselineSignature(value2);
    }
    {
      const dirty =
        !loading &&
        baselineSignature != undefined &&
        currentSignature !== baselineSignature;

      // The scrape resolves asynchronously, so it reads the latest form from a
      // Mirror rather than from the state captured when it started.
      useEffect(() => {
        formRef.current = form;
      }, [form]);

      useEffect(() => {
        onDirtyChange?.(dirty);
      }, [dirty, onDirtyChange]);

      useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

      // The editor overlay keys its Escape handling off this: the Image popover
      // Layers above the editor, so the press that closes it must not also close
      // The screen (and its draft) underneath.
      useEffect(() => {
        onImagePreviewChange?.(images.imagePreviewKey != undefined);
      }, [images.imagePreviewKey, onImagePreviewChange]);

      useEffect(
        () => () => onImagePreviewChange?.(false),
        [onImagePreviewChange],
      );

      {
        const loadKey = `${noteId ?? ""}:${selectedCollectionId ?? ""}:${initialPositionMode}:${initialPositionReferenceId ?? ""}`,
          [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>(
            undefined,
          );
        if (preparedLoadKey !== loadKey) {
          setPreparedLoadKey(loadKey);
          setLoading(true);
          setError("");
          setSaveAnnouncement("");
          setForm(emptyNoteForm);
          images.reset();
          placement.reset();
          scrape.reset();
        }
      }

      {
        const applyLoadedNote = useEffectEvent(
            (
              notePayload: { note?: Note } | undefined,
              tags: { tags: { name: string }[] },
              notesPayload: { notes: Note[] },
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
          let active = true,
            tagsPromise,
            notesPromise,
            dataPromise;

          if (sourceCollectionSelected) {
            tagsPromise = getTags(selectedCollectionId);
          } else {
            tagsPromise = Promise.resolve({ tags: [] });
          }

          if (sourceCollectionSelected) {
            notesPromise = getNotes(selectedCollectionId);
          } else {
            notesPromise = Promise.resolve({ notes: [] });
          }

          if (noteId) {
            dataPromise = Promise.all([
              getNote(Number(noteId), selectedCollectionId),
              tagsPromise,
              notesPromise,
            ]);
          } else {
            dataPromise = Promise.all([
              Promise.resolve(undefined),
              tagsPromise,
              notesPromise,
            ]);
          }

          dataPromise
            .then(([notePayload, tagsPayload, notesPayload]) => {
              if (!active) {
                return;
              }

              applyLoadedNote(notePayload, tagsPayload, notesPayload);
            })
            .catch((fetchError: unknown) => {
              if (active) {
                setError(errorMessage(fetchError));
              }
            })
            .finally(() => {
              if (active) {
                setLoading(false);
              }
            });

          return () => {
            active = false;
            cancelPendingScrape();
          };
        }, [
          initialPositionMode,
          initialPositionReferenceId,
          noteId,
          selectedCollectionId,
          sourceCollectionSelected,
        ]);
      }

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
      }, [loading, noteId]);

      let handleFieldChange = function handleFieldChange(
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
        handleOwnedChange = function handleOwnedChange(owned: boolean): void {
          setForm((current) => ({ ...current, owned }));
        },
        handleTagsChange = function handleTagsChange(tags: string[]): void {
          setForm((current) => ({ ...current, tags }));
        },
        handleCopyNoteDetails =
          async function handleCopyNoteDetails(): Promise<void> {
            let formData, fieldValue, clipboardValue;
            if (formElementRef.current) {
              formData = new FormData(formElementRef.current);
            } else {
              formData = undefined;
            }

            fieldValue = (name: string, fallback = ""): string => {
              if (!formData) {
                return fallback;
              }

              const value = formData.get(name);
              if (typeof value === "string") {
                return value;
              }
              return fallback;
            };
            // `noteClipboard` is typed against a full Note, but this row is the draft
            // Form's field subset (the helper reads only those fields).
            clipboardValue = formatNoteAsTsvRow({
              catalog_number: fieldValue("catalog_number", form.catalog_number),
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
            } as unknown as Note);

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
                  parseNoteDetailsFromClipboardText(clipboardValue),
                textValue = (name: TextFieldName): string => {
                  const value = pastedDetails[name];
                  if (Array.isArray(value)) {
                    return value.join(", ");
                  }
                  return String(value);
                },
                pastedTags = pastedDetails.tags;
              let tags: string[], pastedFields;
              if (Array.isArray(pastedTags)) {
                tags = pastedTags;
              } else {
                tags = [];
              }

              pastedFields = Object.fromEntries(
                NOTE_TEXT_FIELD_NAMES.map((name) => [name, textValue(name)]),
              );

              setForm((current) => ({
                ...current,
                ...pastedFields,
                tags,
              }));
              setError("");
            } catch (pasteError) {
              if (
                pasteError instanceof Error &&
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
          saveIntentRef.current = intent;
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
          collection: Collection | undefined;
          collectionId: number;
          message: string;
          note: Note;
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
            onSaveSuccess(
              note,
              undefined,
              collection,
              saveIntentRef.current,
              message,
            );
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
        reportLandedCounts = function reportLandedCounts(
          collectionId: number,
          { removing }: { removing: boolean },
        ): void {
          if (typeof setCollectionNoteCount !== "function") {
            return;
          }

          const sourceCollectionId = selectedCollectionId;

          if (removing && sourceCollectionId != undefined) {
            const source =
              collections.find((entry) => entry.id === sourceCollectionId) ??
              undefined;

            if (source) {
              setCollectionNoteCount(
                sourceCollectionId,
                Math.max(0, Number(source.note_count) - 1),
              );
            }
          }

          {
            const destination =
              collections.find((entry) => entry.id === collectionId) ??
              undefined;

            if (destination) {
              setCollectionNoteCount(
                collectionId,
                Number(destination.note_count) + 1,
              );
            }
          }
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

          setSaving(true);
          setError("");
          setSaveAnnouncement("");

          try {
            const destinationName =
                placement.targetCollection?.name ?? "the collection",
              result = await saveNoteDraft({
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
                targetCollectionId: placement.targetCollectionId,
              }),
              intent = saveIntentRef.current;

            if (result.moved) {
              if (placement.destinationCollectionId == undefined) {
                setError("Select a collection before saving the note.");
                setSaving(false);
                return;
              }

              landInCollection({
                collection: placement.targetCollection,
                collectionId: placement.destinationCollectionId,
                message: `Moved to ${destinationName}.`,
                note: result.note,
                removing: true,
              });
              setSaving(false);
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
              landInCollection({
                collection: placement.targetCollection,
                collectionId: placement.targetCollectionId,
                message: `Note added to ${destinationName}.`,
                note: result.note,
              });
              setSaving(false);
              return;
            }

            if (onSaveSuccess) {
              onSaveSuccess(
                result.note,
                result.reorderedNotes,
                undefined,
                intent,
              );
              // Staying on an edited Note leaves no other signal that the save
              // Finished — the button only says it started and the route stays put.
              // A create switches into edit mode (a new route and title), so it
              // Already reports itself; this keeps the live region honest.
              if (intent === "stay" && !isCreateMode) {
                setSaveAnnouncement("Note saved.");
              }
              setSaving(false);
              return;
            }

            let value;
            if (isCollectionId(selectedCollectionId)) {
              value = CATALOG_ROUTES.collection(selectedCollectionId);
            } else {
              value = CATALOG_ROUTES.collections;
            }
            void navigate(value);
          } catch (saveError) {
            setError(errorMessage(saveError));
          }
          setSaving(false);
        };

      return {
        cancelHref,
        collections,
        dirty,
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
  }
};
