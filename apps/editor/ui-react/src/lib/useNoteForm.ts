import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { getNote, getNotes, getTags } from "./api";
import { useCollections } from "./collections";
import { errorMessage } from "./errors";
import {
  emptyNoteForm,
  isCollectionId,
  isTextFieldName,
  noteToForm,
  saveNoteDraft,
  serializeEditorState,
  validateNoteDraft,
} from "./noteForm";
import type {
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
  reorderedNotes: Note[] | null,
  collection?: Collection | null,
  intent?: SaveIntent,
  message?: string | null,
) => void;

interface UseNoteFormOptions {
  initialPositionMode: PositionMode;
  initialPositionReferenceId: number | null;
  noteId: number | string | null;
  onCancel?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onImagePreviewChange?: (open: boolean) => void;
  onReady?: () => void;
  onSaveSuccess?: SaveSuccessHandler;
  selectedCollectionId: number | null;
}

export function useNoteForm({
  initialPositionMode,
  initialPositionReferenceId,
  noteId,
  onCancel,
  onDirtyChange,
  onImagePreviewChange,
  onReady,
  onSaveSuccess,
  selectedCollectionId,
}: UseNoteFormOptions) {
  const navigate = useNavigate();
  const { collections, setCollectionNoteCount } = useCollections();
  const isCreateMode = !noteId;
  const sourceCollectionSelected = Number.isInteger(selectedCollectionId);
  const [form, setForm] = useState<NoteFormState>(emptyNoteForm);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [tagCloudQuery, setTagCloudQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveAnnouncement, setSaveAnnouncement] = useState("");
  const formRef = useRef<NoteFormState>(form);
  const firstFieldRef = useRef<HTMLInputElement | null>(null);
  const formElementRef = useRef<HTMLFormElement | null>(null);
  const saveIntentRef = useRef<SaveIntent>("stay");
  const baselineSignatureRef = useRef<string | null>(null);

  const images = useNoteImages({ denomination: form.denomination });
  const scrape = useNoteScrape({
    formRef,
    setForm,
    setPendingScrapedImages: images.setPendingScrapedImages,
  });
  const placement = useNotePlacement({
    collections,
    initialPositionMode,
    initialPositionReferenceId,
    isCreateMode,
    noteId,
    selectedCollectionId,
    setError,
    setSuggestions,
  });

  function editorSnapshot(): string {
    return serializeEditorState({
      currentImages: images.currentImages,
      deletedSlots: images.deletedSlots,
      destinationCollectionId: placement.destinationCollectionId,
      form,
      generatedThumbnails: images.generatedThumbnails,
      pendingImages: images.pendingImages,
      pendingScrapedImages: images.pendingScrapedImages,
      positionMode: placement.positionMode,
      positionReferenceId: placement.positionReferenceId,
      scrapeDetails: scrape.scrapeDetails,
    });
  }

  const currentSignature = editorSnapshot();
  const dirty =
    !loading &&
    baselineSignatureRef.current != null &&
    currentSignature !== baselineSignatureRef.current;

  // The snapshot is taken once the note's data has loaded, and is not
  // refreshed on every edit: it is the state the form started from, which is
  // what "changed" is measured against.
  useEffect(() => {
    if (loading) {
      baselineSignatureRef.current = null;
      return;
    }

    baselineSignatureRef.current = editorSnapshot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // The scrape resolves asynchronously, so it reads the latest form from a
  // mirror rather than from the state captured when it started.
  useEffect(() => {
    formRef.current = form;
  }, [form]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  // The editor overlay keys its Escape handling off this: the Image popover
  // layers above the editor, so the press that closes it must not also close
  // the screen (and its draft) underneath.
  useEffect(() => {
    onImagePreviewChange?.(images.imagePreviewKey != null);
  }, [images.imagePreviewKey, onImagePreviewChange]);

  useEffect(() => {
    return () => onImagePreviewChange?.(false);
  }, [onImagePreviewChange]);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setSaveAnnouncement("");
    setForm(emptyNoteForm);
    images.reset();
    placement.reset();
    scrape.reset();

    const tagsPromise = sourceCollectionSelected
      ? getTags(selectedCollectionId)
      : Promise.resolve({ tags: [] });
    const notesPromise = sourceCollectionSelected
      ? getNotes(selectedCollectionId)
      : Promise.resolve({ notes: [] });
    const dataPromise = noteId
      ? Promise.all([
          getNote(Number(noteId), selectedCollectionId),
          tagsPromise,
          notesPromise,
        ])
      : Promise.all([Promise.resolve(null), tagsPromise, notesPromise]);

    dataPromise
      .then(([notePayload, tagsPayload, notesPayload]) => {
        if (!active) {
          return;
        }

        if (notePayload?.note) {
          setForm(noteToForm(notePayload.note));
          images.loadNote(notePayload.note);
          if (notePayload.note.scraped_data) {
            scrape.setScrapeDetails(notePayload.note.scraped_data);
          }
        }
        setSuggestions(tagsPayload.tags.map((tag) => tag.name));
        placement.setAllNotes(notesPayload.notes ?? []);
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
      scrape.cancelPendingBrowser();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    selectedCollectionId,
    sourceCollectionSelected,
  ]);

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

  function handleFieldChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ): void {
    const { name, value } = event.target;

    if (!isTextFieldName(name)) {
      return;
    }

    setForm((current) => ({ ...current, [name]: value }));

    // Editing a harvested field makes the value the user's, not the page's:
    // dropping it from the undo also drops its provenance mark.
    scrape.handleFieldEdited(name);
  }

  function handleOwnedChange(owned: boolean): void {
    setForm((current) => ({ ...current, owned }));
  }

  function handleTagsChange(tags: string[]): void {
    setForm((current) => ({ ...current, tags }));
  }

  function handleTagSearch(query: string): void {
    setTagCloudQuery(query);
  }

  function handleCancel(): void {
    if (onCancel) {
      onCancel();
      return;
    }

    navigate(
      isCollectionId(selectedCollectionId)
        ? CATALOG_ROUTES.collection(selectedCollectionId)
        : CATALOG_ROUTES.collections,
    );
  }

  async function handleCopyNoteDetails(): Promise<void> {
    const formData = formElementRef.current
      ? new FormData(formElementRef.current)
      : null;
    const fieldValue = (name: string, fallback = ""): string => {
      if (!formData) {
        return fallback;
      }

      const value = formData.get(name);
      return typeof value === "string" ? value : fallback;
    };

    // noteClipboard is typed against a full Note, but this row is the draft
    // form's field subset (the helper reads only those fields).
    const clipboardValue = formatNoteAsTsvRow({
      denomination: fieldValue("denomination", form.denomination),
      issue_date: fieldValue("issue_date", form.issue_date),
      catalog_number: fieldValue("catalog_number", form.catalog_number),
      grading_company: fieldValue("grading_company", form.grading_company),
      grade: fieldValue("grade", form.grade),
      watermark: fieldValue("watermark", form.watermark),
      serial: fieldValue("serial", form.serial),
      url: fieldValue("url", form.url),
      tags: form.tags,
      notes: fieldValue("notes", form.notes),
    } as unknown as Note);

    try {
      await copyTextToClipboard(clipboardValue);
      setError("");
    } catch {
      setError("Could not copy note details to clipboard.");
    }
  }

  async function handlePasteNoteDetails(): Promise<void> {
    try {
      const clipboardValue = await readTextFromClipboard();
      const pastedDetails = parseNoteDetailsFromClipboardText(clipboardValue);
      const textValue = (name: TextFieldName): string => {
        const value = pastedDetails[name];
        return Array.isArray(value) ? value.join(", ") : String(value ?? "");
      };
      const pastedTags = pastedDetails.tags;
      const tags = Array.isArray(pastedTags) ? pastedTags : [];

      setForm((current) => ({
        ...current,
        denomination: textValue("denomination"),
        issue_date: textValue("issue_date"),
        catalog_number: textValue("catalog_number"),
        grading_company: textValue("grading_company"),
        grade: textValue("grade"),
        watermark: textValue("watermark"),
        serial: textValue("serial"),
        url: textValue("url"),
        notes: textValue("notes"),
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
  }

  function setSaveIntent(intent: SaveIntent): void {
    saveIntentRef.current = intent;
  }

  // Landing in another collection: the default is to show it there, while the
  // checkbox's opt-out reports the change here. The edit-move and
  // create-into-another paths both end here, so the two cannot drift.
  function landInCollection({
    collection,
    collectionId,
    message,
    note,
    removing = false,
  }: {
    collection: Collection | null;
    collectionId: number;
    message: string;
    note: Note;
    removing?: boolean;
  }): void {
    reportLandedCounts(collectionId, { removing });

    if (placement.showCollectionAfterSave) {
      navigate(CATALOG_ROUTES.collection(collectionId), {
        state: { highlightNoteIds: [note.id], toast: message },
      });
      return;
    }

    if (onSaveSuccess) {
      onSaveSuccess(note, null, collection, saveIntentRef.current, message);
      return;
    }

    navigate(CATALOG_ROUTES.collection(collectionId));
  }

  // A cross-collection save leaves the rail behind: with "show after" on, this
  // screen navigates away before the source table can report the note leaving,
  // and the showcase editor's table knows nothing about either collection.
  // One note is worth one either way, so the rows move by one from the counts
  // the rail already carries. The destination's own table confirms the exact
  // number when it loads.
  function reportLandedCounts(
    collectionId: number,
    { removing }: { removing: boolean },
  ): void {
    if (typeof setCollectionNoteCount !== "function") {
      return;
    }

    const sourceCollectionId = selectedCollectionId;

    if (removing && sourceCollectionId != null) {
      const source =
        collections.find((entry) => entry.id === sourceCollectionId) ?? null;

      if (source) {
        setCollectionNoteCount(
          sourceCollectionId,
          Math.max(0, Number(source.note_count ?? 0) - 1),
        );
      }
    }

    const destination =
      collections.find((entry) => entry.id === collectionId) ?? null;

    if (destination) {
      setCollectionNoteCount(
        collectionId,
        Number(destination.note_count ?? 0) + 1,
      );
    }
  }

  async function handleSubmit(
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

    if (placement.targetCollectionId === null) {
      return;
    }

    setSaving(true);
    setError("");
    setSaveAnnouncement("");

    try {
      const destinationName =
        placement.targetCollection?.name ?? "the collection";
      const result = await saveNoteDraft({
        destinationCollectionId: placement.destinationCollectionId,
        draft: {
          currentImages: images.currentImages,
          deletedSlots: images.deletedSlots,
          form,
          generatedThumbnails: images.generatedThumbnails,
          pendingImages: images.pendingImages,
          pendingScrapedImages: images.pendingScrapedImages,
          scrapeDetails: scrape.scrapeDetails,
        },
        isCreateMode,
        movingToDifferentCollection: placement.movingToDifferentCollection,
        noteId,
        positionMode: placement.positionMode,
        positionReferenceId: placement.positionReferenceId,
        selectedCollectionId,
        targetCollectionId: placement.targetCollectionId,
      });
      const intent = saveIntentRef.current;

      if (result.moved) {
        if (placement.destinationCollectionId === null) {
          throw new Error("Select a collection before saving the note.");
        }

        landInCollection({
          collection: placement.targetCollection,
          collectionId: placement.destinationCollectionId,
          message: `Moved to ${destinationName}.`,
          note: result.note,
          removing: true,
        });
        return;
      }

      // Saving an edit keeps the same note loaded, so the snapshot has to be
      // re-taken here; a create reloads the new note (and re-snapshots on
      // load) because the overlay switches into edit mode.
      if (!isCreateMode) {
        baselineSignatureRef.current = editorSnapshot();
      }

      // A create can pick another collection: the note was written straight
      // into it, so the destination is either shown (default) or reported
      // with a toast while the table stays put.
      if (isCreateMode && placement.destinationDiffers) {
        landInCollection({
          collection: placement.targetCollection,
          collectionId: placement.targetCollectionId,
          message: `Note added to ${destinationName}.`,
          note: result.note,
        });
        return;
      }

      if (onSaveSuccess) {
        onSaveSuccess(result.note, result.reorderedNotes, undefined, intent);
        // Staying on an edited Note leaves no other signal that the save
        // finished — the button only says it started and the route stays put.
        // A create switches into edit mode (a new route and title), so it
        // already reports itself; this keeps the live region honest.
        if (intent === "stay" && !isCreateMode) {
          setSaveAnnouncement("Note saved.");
        }
        return;
      }

      navigate(
        isCollectionId(selectedCollectionId)
          ? CATALOG_ROUTES.collection(selectedCollectionId)
          : CATALOG_ROUTES.collections,
      );
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return {
    collections,
    dirty,
    error,
    firstFieldRef,
    form,
    formElementRef,
    handleCancel,
    handleCopyNoteDetails,
    handleFieldChange,
    handleOwnedChange,
    handlePasteNoteDetails,
    handleSubmit,
    handleTagSearch,
    handleTagsChange,
    images,
    isCreateMode,
    loading,
    placement,
    saveAnnouncement,
    saving,
    scrape,
    setSaveIntent,
    suggestions,
    tagCloudQuery,
  };
}

export type NoteFormController = ReturnType<typeof useNoteForm>;
