import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapeProgress,
  ScrapeSummary,
} from "./note-scrape";
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import noteFormModule, {
  type ImageSlot,
  type NoteDraftImages,
  type NoteFormState,
  type PositionMode,
  type SaveIntent,
  type SaveSuccessHandler,
  type TextFieldName,
  type ThumbSide,
} from "./note-form";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import collectionsModule from "./collections";
import domTypeGuards from "./dom-guards";
import errorsModule from "./errors";
import noteClipboardModule from "./note-clipboard";
import routesModule from "./routes";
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

interface LoadEditorDataOptions {
  readonly noteId: number | string | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly sourceCollectionSelected: boolean;
}

interface DirtyEffectsOptions {
  readonly dirty: boolean;
  readonly form: NoteFormState;
  readonly formRef: { readonly current: NoteFormState };
  readonly imagePreviewKey: ReturnType<typeof useNoteImages>["imagePreviewKey"];
  readonly onDirtyChange: ((isDirty: boolean) => void) | undefined;
  readonly onImagePreviewChange: ((isOpen: boolean) => void) | undefined;
}

interface ResettableService {
  readonly reset: () => void;
}

interface NoteDataImages {
  readonly loadNote: (note: DomainTypes.Note) => void;
}

interface NoteDataPlacement {
  readonly setAllNotes: (notes: readonly DomainTypes.Note[]) => void;
}

interface NoteDataScrape {
  readonly cancelPendingBrowser: () => void;
  readonly setScrapeDetails: (
    details: DomainTypes.JsonValue | undefined,
  ) => void;
}

interface LoadKeyResetOptions {
  readonly images: ResettableService;
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly noteId: number | string | undefined;
  readonly placement: ResettableService;
  readonly scrape: ResettableService;
  readonly selectedCollectionId: number | undefined;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setSaveAnnouncement: Dispatch<SetStateAction<string>>;
}

interface LoadNoteDataOptions {
  readonly images: NoteDataImages;
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly noteId: number | string | undefined;
  readonly placement: NoteDataPlacement;
  readonly scrape: NoteDataScrape;
  readonly selectedCollectionId: number | undefined;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setSuggestions: Dispatch<SetStateAction<readonly string[]>>;
  readonly sourceCollectionSelected: boolean;
}

interface ReadyEffectsOptions {
  readonly firstFieldRef: { readonly current: LockedHTMLInputElement | null };
  readonly loading: boolean;
  readonly noteId: number | string | undefined;
  readonly onReady: (() => void) | undefined;
}

interface CompleteSavedNoteOptions {
  readonly destinationName: string;
  readonly intent: SaveIntent;
  readonly result: Awaited<ReturnType<typeof saveNoteDraft>>;
  readonly targetCollectionId: number;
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
    details: Readonly<Record<string, string | readonly string[]>>,
    name: TextFieldName,
  ): string {
    const value = details[name];
    if (Array.isArray(value)) {
      return value.join(", ");
    }
    return String(value);
  },
  pastedTagsFrom = function pastedTagsFrom(
    details: Readonly<Record<string, string | readonly string[]>>,
  ): readonly string[] {
    const pastedTags = details.tags;
    if (Array.isArray(pastedTags)) {
      return pastedTags.filter(
        (tag: unknown): tag is string => typeof tag === "string",
      );
    }
    return [];
  },
  pastedFieldsFrom = function pastedFieldsFrom(
    details: Readonly<Record<string, string | readonly string[]>>,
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
  isEmptyNoteId = function isEmptyNoteId(
    noteId: number | string | undefined,
  ): boolean {
    if (noteId === undefined) {
      return true;
    }
    if (typeof noteId === "number") {
      return noteId === 0;
    }
    return noteId.length === 0;
  },
  loadTagsData = async function loadTagsData(
    selectedCollectionId: number | undefined,
    isSourceCollectionSelected: boolean,
  ): Promise<ApiTypes.TagsPayload> {
    if (isSourceCollectionSelected) {
      return getTags(selectedCollectionId);
    }
    return { tags: [] };
  },
  loadNotesData = async function loadNotesData(
    selectedCollectionId: number | undefined,
    isSourceCollectionSelected: boolean,
  ): Promise<ApiTypes.NotesPayload> {
    if (isSourceCollectionSelected) {
      return getNotes(selectedCollectionId);
    }
    return { notes: [] };
  },
  fetchEditorNote = async function fetchEditorNote(
    noteId: number | string | undefined,
    selectedCollectionId: number | undefined,
  ): Promise<ApiTypes.NotePayload | undefined> {
    if (isEmptyNoteId(noteId)) {
      return undefined;
    }
    return getNote(Number(noteId), selectedCollectionId);
  },
  baselineFor = function baselineFor(
    isLoading: boolean,
    currentSignature: string,
  ): string | undefined {
    if (isLoading) {
      return undefined;
    }
    return currentSignature;
  },
  createFormDataFromElement = function createFormDataFromElement(
    element: LockedHTMLFormElement | null,
  ): FormData | undefined {
    if (!element) {
      return undefined;
    }
    return new FormData(domTypeGuards.requireHTMLFormElement(element));
  },
  loadEditorData = async function loadEditorData({
    noteId,
    selectedCollectionId,
    sourceCollectionSelected,
  }: LoadEditorDataOptions): Promise<
    readonly [
      ApiTypes.NotePayload | undefined,
      ApiTypes.TagsPayload,
      ApiTypes.NotesPayload,
    ]
  > {
    const tagsPromise = loadTagsData(
        selectedCollectionId,
        sourceCollectionSelected,
      ),
      notesPromise = loadNotesData(
        selectedCollectionId,
        sourceCollectionSelected,
      );
    return Promise.all([
      fetchEditorNote(noteId, selectedCollectionId),
      tagsPromise,
      notesPromise,
    ]);
  },
  useDirtyBaseline = function useDirtyBaseline(
    editorSnapshot: () => string,
    isLoading: boolean,
  ): {
    dirty: boolean;
    setBaselineSignature: Dispatch<SetStateAction<string | undefined>>;
  } {
    const currentSignature = editorSnapshot(),
      [baselineSignature, setBaselineSignature] = useState<
        string | undefined
      >(),
      [baselineLoading, setBaselineLoading] = useState(isLoading);
    if (baselineLoading !== isLoading) {
      setBaselineLoading(isLoading);
      setBaselineSignature(baselineFor(isLoading, currentSignature));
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
  }: DirtyEffectsOptions): void {
    // The scrape resolves asynchronously, so it reads the latest form from a
    // Mirror rather than from the state captured when it started.
    useEffect(() => {
      Reflect.set(formRef, "current", form);
    }, [form, formRef]);

    useEffect(() => {
      onDirtyChange?.(dirty);
    }, [dirty, onDirtyChange]);

    useEffect(() => (): void => onDirtyChange?.(false), [onDirtyChange]);

    // The editor overlay keys its Escape handling off this: the Image popover
    // Layers above the editor, so the press that closes it must not also close
    // The screen (and its draft) underneath.
    useEffect(() => {
      onImagePreviewChange?.(imagePreviewKey != undefined);
    }, [imagePreviewKey, onImagePreviewChange]);

    useEffect(
      () => (): void => onImagePreviewChange?.(false),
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
  }: LoadKeyResetOptions): void {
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
  }: LoadNoteDataOptions): void {
    const applyLoadedNote = useEffectEvent(
        (
          notePayload: { readonly note?: DomainTypes.Note } | undefined,
          tags: { readonly tags: readonly { readonly name: string }[] },
          notesPayload: { readonly notes: readonly DomainTypes.Note[] },
        ) => {
          if (notePayload?.note) {
            const hasScrapedData = Boolean(notePayload.note.scraped_data);
            setForm(noteToForm(notePayload.note));
            images.loadNote(notePayload.note);
            if (hasScrapedData) {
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

      return (): void => {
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
  }: ReadyEffectsOptions): void {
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
  }: UseNoteFormOptions): {
    cancelHref: string;
    collections: readonly DomainTypes.Collection[];
    dirty: boolean;
    error: string;
    firstFieldRef: RefObject<HTMLInputElement | null>;
    form: NoteFormState;
    formElementRef: RefObject<HTMLFormElement | null>;
    handleCopyNoteDetails: () => Promise<void>;
    handleFieldChange: (
      event: LockedReactChangeEvent<
        LockedHTMLInputElement | LockedHTMLTextAreaElement
      >,
    ) => void;
    handleOwnedChange: (isOwned: boolean) => void;
    handlePasteNoteDetails: () => Promise<void>;
    handleSubmit: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => Promise<void>;
    handleTagsChange: (tags: readonly string[]) => void;
    images: {
      activePasteSlot: string | undefined;
      canPageImagePreview: boolean;
      clearScrapedImage: (slotKey: string) => void;
      clearSlotFile: (slot: ImageSlot) => void;
      closeImagePreview: () => void;
      currentImages: readonly DomainTypes.ImageRecord[];
      deletedSlots: Record<string, boolean | undefined>;
      generatedThumbnails: Record<ThumbSide, boolean>;
      imagePreviewIndex: number;
      imagePreviewItem:
        | {
            readonly alt: string;
            readonly key: string;
            readonly src: string;
            readonly thumb: string;
            readonly type: "front" | "back";
          }
        | undefined;
      imagePreviewItems: readonly {
        readonly alt: string;
        readonly key: string;
        readonly src: string;
        readonly thumb: string;
        readonly type: "front" | "back";
      }[];
      imagePreviewKey: string | undefined;
      imagePreviews: Record<string, string>;
      loadNote: (note: DomainTypes.Note) => void;
      markSlotDeleted: (slot: ImageSlot) => void;
      moveImagePreview: (offset: number) => void;
      openImagePreview: (
        slot: ImageSlot,
        trigger: LockedHTMLButtonElement,
      ) => void;
      pendingImages: Record<string, File | undefined>;
      pendingScrapedImages: Record<string, string | undefined>;
      previewNoteLabel: string;
      reset: () => void;
      selectImagePreviewSide: (type: string) => void;
      setActivePasteSlot: Dispatch<SetStateAction<string | undefined>>;
      setGeneratedThumbnail: (type: ThumbSide, isChecked: boolean) => void;
      setPendingScrapedImages: Dispatch<
        SetStateAction<Record<string, string | undefined>>
      >;
      setSlotFile: (slot: ImageSlot, file: LockedFile | undefined) => void;
      showImagePreview: (itemPosition: number) => boolean;
      slotPreviewSrc: (slot: ImageSlot | undefined) => string;
      undoSlotDelete: (slot: ImageSlot) => void;
    };
    isCreateMode: boolean;
    loading: boolean;
    placement: {
      captionCollection: DomainTypes.Collection | undefined;
      destinationCollectionId: number | undefined;
      destinationDiffers: boolean;
      destinationNotesError: string;
      destinationNotesLoading: boolean;
      handleDestinationCollectionChange: (
        rawCollectionId: string | number,
      ) => void;
      handlePositionModeChange: (mode: PositionMode) => void;
      hasTargetCollection: boolean;
      movingToDifferentCollection: boolean;
      otherNotes: DomainTypes.Note[];
      positionInvalid: boolean;
      positionMode: PositionMode;
      positionReferenceId: number | undefined;
      reset: () => void;
      setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
      setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
      setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
      showCollectionAfterSave: boolean;
      targetCollection: DomainTypes.Collection | undefined;
      targetCollectionId: number | undefined;
    };
    saveAnnouncement: string;
    saving: boolean;
    scrape: {
      cancelPendingBrowser: () => void;
      closeScrapeConflictOverlay: () => void;
      handleApplyScrapeConflictSelections: () => void;
      handleAutoPopulate: (url: string) => Promise<void>;
      handleCancelScrapeConflicts: () => void;
      handleFieldEdited: (fieldName: string) => void;
      handleKeepAllScrapedConflictsCurrent: () => void;
      handleScrapeConflictSelection: (
        fieldName: string,
        decision: ConflictDecision,
      ) => void;
      handleUndoScrape: () => void;
      handleUseAllScrapedConflicts: () => void;
      reset: () => void;
      scrapeConflictOverlayOpen: boolean;
      scrapeConflictSelections: Record<string, ConflictDecision>;
      scrapeConflicts: readonly ScrapeConflict[];
      scrapeDetails: DomainTypes.JsonValue | undefined;
      scrapeProgress: ScrapeProgress;
      scrapeSummary: ScrapeSummary | undefined;
      scrapeToast: string | undefined;
      scrapeUndo: Record<string, string> | undefined;
      scrapedCount: number;
      scrapedFieldSource: (fieldName: string) => string;
      scraping: boolean;
      setScrapeDetails: Dispatch<
        SetStateAction<DomainTypes.JsonValue | undefined>
      >;
    };
    setSaveIntent: (intent: SaveIntent) => void;
    setTagCloudQuery: Dispatch<SetStateAction<string>>;
    suggestions: readonly string[];
    tagCloudQuery: string;
  } {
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
      const handleFieldChange = function handleFieldChange(
          event: LockedReactChangeEvent<
            LockedHTMLInputElement | LockedHTMLTextAreaElement
          >,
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
        handleTagsChange = function handleTagsChange(
          tags: readonly string[],
        ): void {
          setForm((current) => ({ ...current, tags }));
        },
        handleCopyNoteDetails =
          async function handleCopyNoteDetails(): Promise<void> {
            const formData = createFormDataFromElement(
                formElementReference.current,
              ),
              fieldValue = (name: string, fallback = ""): string => {
                if (!formData) {
                  return fallback;
                }

                const value = formData.get(name);
                if (typeof value === "string") {
                  return value;
                }
                return fallback;
              },
              clipboardValue = formatNoteAsTsvRow({
                catalog_number: fieldValue(
                  "catalog_number",
                  form.catalog_number,
                ),
                collection_id: selectedCollectionId ?? 0,
                created_at: undefined,
                denomination: fieldValue("denomination", form.denomination),
                display_order: undefined,
                grade: fieldValue("grade", form.grade),
                grading_company: fieldValue(
                  "grading_company",
                  form.grading_company,
                ),
                id: 0,
                images: images.currentImages,
                issue_date: fieldValue("issue_date", form.issue_date),
                notes: fieldValue("notes", form.notes),
                owned: form.owned,
                scraped_data: scrape.scrapeDetails,
                serial: fieldValue("serial", form.serial),
                tags: form.tags.map((name, index) => ({ id: index, name })),
                updated_at: undefined,
                url: fieldValue("url", form.url),
                watermark: fieldValue("watermark", form.watermark),
              });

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
                Math.max(0, source.note_count - 1),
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
              setCollectionNoteCount(collectionId, destination.note_count + 1);
            }
          },
        reportLandedCounts = function reportLandedCounts(
          collectionId: number,
          { removing }: { readonly removing: boolean },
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
        landInCollection = function landInCollection({
          collection,
          collectionId,
          message,
          note,
          removing = false,
        }: {
          readonly collection: DomainTypes.Collection | undefined;
          readonly collectionId: number;
          readonly message: string;
          readonly note: DomainTypes.Note;
          readonly removing?: boolean;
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
          event: LockedReactFormEvent<LockedHTMLFormElement>,
        ): Promise<void> {
          event.preventDefault();

          const validationError = validateNoteDraft({
            targetCollectionId: placement.targetCollectionId,
          });

          if (validationError !== undefined && validationError.length > 0) {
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
