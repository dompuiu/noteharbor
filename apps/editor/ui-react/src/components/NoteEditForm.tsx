import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type InputHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createNote,
  getNotes,
  getNote,
  getTags,
  moveNote,
  reorderNotes,
  scrapePreview,
  scrapeTimeoutMessage,
  updateNote,
} from "../lib/api";
import { useCollections } from "../lib/collections";
import {
  copyTextToClipboard,
  formatNoteAsTsvRow,
  parseNoteDetailsFromClipboardText,
  readTextFromClipboard,
} from "../lib/noteClipboard";
import { isDesktopRuntime } from "../lib/appMode";
import { isEditableElement } from "../lib/editableElement";
import { normalizePastedImageFile } from "../lib/pastedImages";
import { extractCatalogNumberFromPmNote } from "../lib/pmgCatalogNumber";
import { extractPmgDescriptionFields } from "../lib/pmgDescription";
import { CATALOG_ROUTES } from "../lib/routes";
import { NoteCounter } from "./NoteCounter";
import { ActionsMenu } from "./ActionsMenu";
import { ImagePopover } from "./Slideshow";
import {
  CollectionPositionFields,
  needsPositionReference,
  type PositionMode,
} from "./CollectionPositionFields";
import { TagsField } from "./TagsField";
import { Toast } from "./Toast";
import type { NoteInput, ScrapePreviewResult } from "../types/api";
import type { JsonValue } from "../types/domain";
import type { Collection, ImageRecord, Note } from "../types/domain";
import type { NoteHarborDesktop } from "../types/desktop";

const SCRAPE_BROWSER_POLL_INTERVAL_MS = 500;
const SCRAPE_BROWSER_READY_TIMEOUT_MS = 30000;
// Keep in sync with DEFAULT_NAVIGATION_TIMEOUT_MS in server-rust/src/scrape/urls.rs.
const SCRAPE_NAVIGATION_TIMEOUT_MS = 45000;
const SCRAPE_FIELD_LABELS: Record<string, string> = {
  denomination: "Denomination",
  issue_date: "Date",
  catalog_number: "Catalog #",
  grading_company: "Grading Company",
  grade: "Grade",
  watermark: "Watermark",
  serial: "Serial",
  notes: "Notes",
};

type ThumbSide = "front" | "back";
type ImageVariant = "full" | "thumbnail";
type SaveIntent = "stay" | "return";
type ScrapeSummaryReason = "filled" | "match" | "kept";
type ConflictDecision = "keep" | "replace";

type TextFieldName =
  | "denomination"
  | "issue_date"
  | "catalog_number"
  | "grading_company"
  | "grade"
  | "watermark"
  | "serial"
  | "url"
  | "notes";

interface NoteFormState {
  denomination: string;
  issue_date: string;
  catalog_number: string;
  grading_company: string;
  grade: string;
  watermark: string;
  serial: string;
  url: string;
  notes: string;
  owned: boolean;
  tags: string[];
  [field: string]: string | boolean | string[];
}

interface ImageSlot {
  key: string;
  type: ThumbSide;
  variant: ImageVariant;
  label: string;
}

interface FieldLabelProps {
  children?: ReactNode;
  htmlFor: string;
  label: string;
  scrapedFrom?: string;
  sourceId?: string;
}

interface TagSuggestionProps {
  limit?: number;
  onSelect: (tag: string) => void;
  query?: string;
  selected?: string[];
  vocabulary?: string[];
}

interface ScrapeConflict {
  fieldName: string;
  label: string;
  currentValue: string;
  scrapedValue: string;
}

interface ScrapeSummary {
  reason: ScrapeSummaryReason;
}

interface ScrapeProgress {
  source: string;
  count: number;
}

interface EditorState {
  currentImages: ImageRecord[];
  deletedSlots: Record<string, boolean | undefined>;
  destinationCollectionId: number | null;
  form: NoteFormState;
  generatedThumbnails: Record<ThumbSide, boolean>;
  pendingImages: Record<string, File | undefined>;
  pendingScrapedImages: Record<string, string | null | undefined>;
  positionMode: PositionMode;
  positionReferenceId: number | null;
  scrapeDetails: JsonValue | null;
}

interface NoteDetails {
  denomination: string;
  issue_date: string;
  catalog_number: string;
  grading_company: string;
  grade: string;
  watermark: string;
  serial: string;
  url: string;
  tags: string[];
  notes: string;
}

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

interface TagsFieldHandle {
  add: (tag: string) => void;
  focus: () => void;
  select: () => void;
}

function getDesktopBridge(): NoteHarborDesktop | null {
  if (typeof window === "undefined") {
    return null;
  }

  const bridge = window.noteHarborDesktop;
  if (
    !bridge ||
    typeof bridge.getScrapeBrowserStatus !== "function" ||
    typeof bridge.openScrapeBrowser !== "function"
  ) {
    return null;
  }

  return bridge;
}

function handleNoteEditorTextContextMenu(
  event: MouseEvent<HTMLInputElement | HTMLTextAreaElement>,
): void {
  const bridge = getDesktopBridge();

  if (!bridge || typeof bridge.showNoteEditorTextMenu !== "function") {
    return;
  }

  event.preventDefault();
  bridge.showNoteEditorTextMenu?.({
    hasSelection:
      event.currentTarget.selectionStart !== event.currentTarget.selectionEnd,
  });
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }

  return String(error ?? "");
}

const TEXT_FIELD_NAMES = new Set<string>([
  "denomination",
  "issue_date",
  "catalog_number",
  "grading_company",
  "grade",
  "watermark",
  "serial",
  "url",
  "notes",
]);

function isCollectionId(value: number | null): value is number {
  return Number.isInteger(value);
}

function isTextFieldName(name: string): name is TextFieldName {
  return TEXT_FIELD_NAMES.has(name);
}

function jsonObjectEntries(value: JsonValue | null): [string, JsonValue][] {
  if (!value || typeof value !== "object") {
    return [];
  }

  return Object.entries(value);
}

const emptyForm: NoteFormState = {
  denomination: "",
  issue_date: "",
  catalog_number: "",
  grading_company: "",
  grade: "",
  watermark: "",
  serial: "",
  url: "",
  notes: "",
  owned: false,
  tags: [],
};

const imageSlots: ImageSlot[] = [
  {
    key: "image_front_full",
    type: "front",
    variant: "full",
    label: "Front full",
  },
  { key: "image_back_full", type: "back", variant: "full", label: "Back full" },
  {
    key: "image_front_thumbnail",
    type: "front",
    variant: "thumbnail",
    label: "Front thumbnail",
  },
  {
    key: "image_back_thumbnail",
    type: "back",
    variant: "thumbnail",
    label: "Back thumbnail",
  },
];

function pickImage(
  images: ImageRecord[],
  type: string,
  variant: string,
): ImageRecord | null {
  return (
    images.find((image) => image.type === type && image.variant === variant) ??
    null
  );
}

// The editor's card descriptor for a type and variant. It is the slot the
// reader sees, not the image row the slot paints.
function pickSlot(
  slots: ImageSlot[],
  type: string,
  variant: string,
): ImageSlot | null {
  return (
    slots.find((slot) => slot.type === type && slot.variant === variant) ?? null
  );
}

function hasEffectiveImage({
  currentImage,
  pendingImage,
  isDeleted,
}: {
  currentImage: ImageRecord | null;
  pendingImage: File | null | undefined;
  isDeleted: boolean;
}): boolean {
  if (pendingImage) {
    return true;
  }

  return Boolean(currentImage) && !isDeleted;
}

function versionedImagePath(
  path: string | null | undefined,
  version: string,
): string {
  if (!path) {
    return "";
  }

  const separator = path.includes("?") ? "&" : "?";
  return version ? `${path}${separator}v=${encodeURIComponent(version)}` : path;
}

function deleteFieldForSlot(slot: ImageSlot): string {
  return `delete_image_${slot.type}_${slot.variant}`;
}

function generateFieldForType(type: ThumbSide): string {
  return `generate_image_${type}_thumbnail_from_full`;
}

// Everything that makes the form "changed": the text fields and tags plus
// the parts that are not in `form` (images, scrape results, position, and the
// destination Collection). Focus, blur, opening pickers, and async loads
// finishing are absent on purpose, so they never arm the unsaved prompt.
function serializeEditorState(state: EditorState): string {
  const deletedSlots = Object.keys(state.deletedSlots ?? {})
    .filter((key) => state.deletedSlots[key])
    .sort();

  return JSON.stringify({
    deletedSlots,
    destinationCollectionId: state.destinationCollectionId ?? null,
    form: state.form,
    generatedThumbnails: state.generatedThumbnails,
    images: (state.currentImages ?? [])
      .map((image) => `${image.type}:${image.variant}:${image.localPath ?? ""}`)
      .sort(),
    pendingImages: Object.entries(state.pendingImages ?? {})
      .map(([key, file]) => `${key}:${file?.name ?? ""}:${file?.size ?? ""}`)
      .sort(),
    pendingScrapedImages: Object.keys(state.pendingScrapedImages ?? {}).sort(),
    positionMode: state.positionMode,
    positionReferenceId: state.positionReferenceId ?? null,
    scrapeDetails: state.scrapeDetails ?? null,
  });
}

function slotOriginLabel(origin: string | undefined): string {
  if (origin === "scraped") {
    return "Scraped";
  }

  if (origin === "generated") {
    return "Generated";
  }

  return origin === "uploaded" ? "Uploaded" : "";
}

function fieldInputId(name: string): string {
  return `edit-note-${name}`;
}

function urlHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function formatScrapeSummary({
  count,
  reason,
  source,
}: {
  count: number;
  reason: ScrapeSummaryReason;
  source: string;
}): string {
  if (count) {
    return `Filled ${count} ${count === 1 ? "field" : "fields"} from ${source}.`;
  }

  return reason === "kept"
    ? "No fields changed; the current values were kept."
    : `No fields changed; the note already matches ${source}.`;
}

function FieldLabel({
  children,
  htmlFor,
  label,
  scrapedFrom,
  sourceId,
}: FieldLabelProps) {
  return (
    <div className="field-label-row">
      <label htmlFor={htmlFor}>{label}</label>
      {scrapedFrom ? (
        <span
          className="field-source-badge"
          id={sourceId}
          title={`Scraped from ${scrapedFrom}`}
        >
          <span aria-hidden="true">Scraped</span>
          <span className="field-source-detail">
            Scraped from {scrapedFrom}
          </span>
        </span>
      ) : null}
      {children}
    </div>
  );
}

function TagSuggestionCloud({
  limit = 16,
  onSelect,
  query = "",
  selected = [],
  vocabulary = [],
}: TagSuggestionProps) {
  const items = useMemo(() => {
    const selectedKeys = new Set(selected.map((tag) => tag.toLowerCase()));
    const searchValue = query.trim().toLowerCase();
    return vocabulary
      .filter(
        (tag) =>
          !selectedKeys.has(tag.toLowerCase()) &&
          (!searchValue || tag.toLowerCase().includes(searchValue)),
      )
      .slice(0, limit);
  }, [limit, query, selected, vocabulary]);

  if (!items.length) {
    return null;
  }

  return (
    <div className="suggestion-cloud">
      {items.map((tag) => (
        <button
          className="suggestion-tag table-filter-chip"
          key={tag}
          onClick={() => onSelect(tag)}
          type="button"
        >
          {tag}
        </button>
      ))}
    </div>
  );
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
  const navigate = useNavigate();
  const imagesGroupId = useId();
  // An explicit null noteId means "create a new note" (the table overlay
  // passes null for create, a note id for edit). Only fall back to the route
  // param when no prop was given at all (the standalone /catalog/notes/:id
  // route). Using `??` here would mistake the collection id in
  // /catalog/collections/:id/view for a note id and open the first note for
  // edit instead of a blank form.
  const noteId: number | string | null =
    noteIdProp !== undefined ? noteIdProp : (routeNoteId ?? null);
  const isCreateMode = !noteId;
  const sourceCollectionSelected = Number.isInteger(selectedCollectionId);
  const [form, setForm] = useState<NoteFormState>(emptyForm);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [tagCloudQuery, setTagCloudQuery] = useState("");
  const tagsFieldRef = useRef<TagsFieldHandle | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveAnnouncement, setSaveAnnouncement] = useState("");
  const [currentImages, setCurrentImages] = useState<ImageRecord[]>([]);
  const [noteVersion, setNoteVersion] = useState("");
  const [pendingImages, setPendingImages] = useState<
    Record<string, File | undefined>
  >({});
  const [deletedSlots, setDeletedSlots] = useState<
    Record<string, boolean | undefined>
  >({});
  const [generatedThumbnails, setGeneratedThumbnails] = useState<
    Record<ThumbSide, boolean>
  >({
    front: false,
    back: false,
  });
  const [activePasteSlot, setActivePasteSlot] = useState<string | null>(null);
  // The slot whose full scan the Image popover has open, or null. The popover
  // is the editor's read-only way to inspect an image: it never writes, so the
  // slot preview underneath stays the place edits are made.
  const [imagePreviewKey, setImagePreviewKey] = useState<string | null>(null);
  const [allNotes, setAllNotes] = useState<Note[]>([]);
  const [positionMode, setPositionMode] = useState<PositionMode>(
    noteId ? "keep" : initialPositionMode,
  );
  const [positionReferenceId, setPositionReferenceId] = useState<number | null>(
    noteId ? null : initialPositionReferenceId,
  );
  const { collections, setCollectionNoteCount } = useCollections();
  const [destinationCollectionId, setDestinationCollectionId] = useState<
    number | null
  >(selectedCollectionId);
  const [showCollectionAfterSave, setShowCollectionAfterSave] = useState(true);
  const [destinationNotesOverride, setDestinationNotesOverride] = useState<
    Note[] | null
  >(null);
  const [destinationNotesLoading, setDestinationNotesLoading] = useState(false);
  const [destinationNotesError, setDestinationNotesError] = useState("");
  const destinationRequestRef = useRef(0);
  const [scraping, setScraping] = useState(false);
  const [scrapeToast, setScrapeToast] = useState<string | null>(null);
  const [scrapeDetails, setScrapeDetails] = useState<JsonValue | null>(null);
  const [scrapeConflicts, setScrapeConflicts] = useState<ScrapeConflict[]>([]);
  const [scrapeConflictSelections, setScrapeConflictSelections] = useState<
    Record<string, ConflictDecision>
  >({});
  const [scrapeConflictOverlayOpen, setScrapeConflictOverlayOpen] =
    useState(false);
  const [scrapeProgress, setScrapeProgress] = useState<ScrapeProgress>({
    source: "",
    count: 0,
  });
  const [scrapeSummary, setScrapeSummary] = useState<ScrapeSummary | null>(
    null,
  );
  const [scrapeUndo, setScrapeUndo] = useState<Record<string, string> | null>(
    null,
  );
  const [pendingScrapedImages, setPendingScrapedImages] = useState<
    Record<string, string | null | undefined>
  >({});
  const formRef = useRef<NoteFormState>(form);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const imagePreviewTriggerRef = useRef<HTMLButtonElement | null>(null);
  // Whether the card was already focused when the pointer went down: a click
  // on an unfocused card only selects it, while a click on the selected card
  // opens its file picker.
  const openPickerOnClickRef = useRef(false);
  const firstFieldRef = useRef<HTMLInputElement | null>(null);
  const formElementRef = useRef<HTMLFormElement | null>(null);
  const scrapeToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrapeBrowserPollTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const scrapeBrowserReadyPromise = useRef<Promise<boolean> | null>(null);
  const scrapeBrowserAvailable = useRef(false);
  const saveIntentRef = useRef<SaveIntent>("stay");
  const baselineSignatureRef = useRef<string | null>(null);
  const desktopBridge = getDesktopBridge();
  const hasDesktopScrapeLauncher = isDesktopRuntime;

  function editorSnapshot(): string {
    return serializeEditorState({
      currentImages,
      deletedSlots,
      destinationCollectionId,
      form,
      generatedThumbnails,
      pendingImages,
      pendingScrapedImages,
      positionMode,
      positionReferenceId,
      scrapeDetails,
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
    onImagePreviewChange?.(imagePreviewKey != null);
  }, [imagePreviewKey, onImagePreviewChange]);

  useEffect(() => {
    return () => onImagePreviewChange?.(false);
  }, [onImagePreviewChange]);

  const wrapperClassName = overlay
    ? "edit-note-overlay-content"
    : "screen-stack note-editor-screen";

  const positionNeedsReference = needsPositionReference(positionMode);
  const positionInvalid =
    positionNeedsReference && positionReferenceId === null;
  const canNavigatePrevious = Boolean(previousNoteId) && !saving;
  const canNavigateNext = Boolean(nextNoteId) && !saving;
  const canScrapeUrl = !scraping && Boolean(form.url.trim());
  const movingToDifferentCollection =
    !isCreateMode && destinationCollectionId !== selectedCollectionId;
  const targetCollectionId = destinationCollectionId ?? selectedCollectionId;
  const hasTargetCollection = Number.isInteger(targetCollectionId);
  const targetCollection =
    collections.find((collection) => collection.id === targetCollectionId) ??
    null;
  // The caption names the note's Collection. In edit mode that stays the one
  // the note was loaded from until a save actually moves it; a new note has no
  // home yet, so its chosen destination is the honest caption.
  const captionCollection = isCreateMode
    ? targetCollection
    : (collections.find(
        (collection) => collection.id === selectedCollectionId,
      ) ?? null);
  // While moving to a different collection, the position picker reflects that
  // collection's notes instead of the ones the form originally loaded.
  const positionSourceNotes = destinationNotesOverride ?? allNotes;
  // Notes other than the one being edited — used for both the visibility guard and the picker list
  const otherNotes = positionSourceNotes.filter((n) => n.id !== Number(noteId));

  function handleDestinationCollectionChange(
    rawCollectionId: string | number,
  ): void {
    const nextCollectionId = Number(rawCollectionId);
    const requestId = ++destinationRequestRef.current;
    const isCurrentRequest = () => destinationRequestRef.current === requestId;

    setDestinationCollectionId(nextCollectionId);
    setPositionReferenceId(null);
    setPositionMode("end");

    if (nextCollectionId === selectedCollectionId) {
      setDestinationNotesOverride(null);
      setDestinationNotesLoading(false);
      setDestinationNotesError("");
      setPositionMode(isCreateMode ? initialPositionMode : "keep");
      return;
    }

    // The picker must not fall back to the notes the form started with while
    // the destination's own list loads: those belong to another collection.
    setDestinationNotesOverride([]);
    setDestinationNotesLoading(true);
    setDestinationNotesError("");

    getNotes(nextCollectionId)
      .then((payload) => {
        if (!isCurrentRequest()) return;
        setDestinationNotesOverride(payload.notes ?? []);
      })
      .catch((fetchError: unknown) => {
        if (!isCurrentRequest()) return;
        setDestinationNotesError("Could not load this collection’s notes.");
        setError(errorMessage(fetchError));
      })
      .finally(() => {
        if (!isCurrentRequest()) return;
        setDestinationNotesLoading(false);
      });

    // Only the collection-less create form steers tag suggestions: its first
    // collection is chosen here. Moving an existing Note keeps the suggestions
    // it loaded with its own collection.
    if (!sourceCollectionSelected) {
      getTags(nextCollectionId)
        .then((payload) => {
          if (!isCurrentRequest()) return;
          setSuggestions((payload.tags ?? []).map((tag) => tag.name));
        })
        .catch(() => {
          // A missing suggestion list never blocks the save.
        });
    }
  }

  async function refreshScrapeBrowserAvailability(): Promise<boolean> {
    if (!desktopBridge) {
      // Web build: there is no launchable browser to wait for, so scraping
      // proceeds against whatever CDP endpoint the server is pointed at.
      scrapeBrowserAvailable.current = true;
      return true;
    }

    try {
      const status = await desktopBridge.getScrapeBrowserStatus?.();
      scrapeBrowserAvailable.current = Boolean(status?.available);
    } catch {
      scrapeBrowserAvailable.current = false;
    }

    return scrapeBrowserAvailable.current;
  }

  function clearScrapeBrowserPollTimer() {
    if (scrapeBrowserPollTimer.current) {
      clearTimeout(scrapeBrowserPollTimer.current);
      scrapeBrowserPollTimer.current = null;
    }
  }

  async function pollForScrapeBrowserAvailability(
    startedAt: number = Date.now(),
  ): Promise<boolean> {
    if (await refreshScrapeBrowserAvailability()) {
      return true;
    }

    if (Date.now() - startedAt >= SCRAPE_BROWSER_READY_TIMEOUT_MS) {
      return false;
    }

    await new Promise<void>((resolve) => {
      scrapeBrowserPollTimer.current = setTimeout(
        resolve,
        SCRAPE_BROWSER_POLL_INTERVAL_MS,
      );
    });

    return pollForScrapeBrowserAvailability(startedAt);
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

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setSaveAnnouncement("");
    setForm(emptyForm);
    setCurrentImages([]);
    setNoteVersion("");
    setPendingImages({});
    setDeletedSlots({});
    setActivePasteSlot(null);
    setGeneratedThumbnails({ front: false, back: false });
    setPositionMode(noteId ? "keep" : initialPositionMode);
    setPositionReferenceId(noteId ? null : initialPositionReferenceId);
    setDestinationCollectionId(selectedCollectionId);
    setDestinationNotesOverride(null);
    setDestinationNotesLoading(false);
    setDestinationNotesError("");
    destinationRequestRef.current += 1;
    setShowCollectionAfterSave(true);
    setScraping(false);
    setScrapeToast(null);
    setScrapeDetails(null);
    setScrapeConflicts([]);
    setScrapeConflictSelections({});
    setScrapeConflictOverlayOpen(false);
    resetScrapeResult();
    setPendingScrapedImages({});
    clearScrapeBrowserPollTimer();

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
          setForm({
            denomination: notePayload.note.denomination ?? "",
            issue_date: notePayload.note.issue_date ?? "",
            catalog_number: notePayload.note.catalog_number ?? "",
            grading_company: notePayload.note.grading_company ?? "",
            grade: notePayload.note.grade ?? "",
            watermark: notePayload.note.watermark ?? "",
            serial: notePayload.note.serial ?? "",
            url: notePayload.note.url ?? "",
            notes: notePayload.note.notes ?? "",
            owned: notePayload.note.owned ?? false,
            tags: notePayload.note.tags.map((tag) => tag.name),
          });
          setCurrentImages(notePayload.note.images ?? []);
          setNoteVersion(notePayload.note.updated_at ?? "");
          if (notePayload.note.scraped_data) {
            setScrapeDetails(notePayload.note.scraped_data);
          }
        }
        setSuggestions(tagsPayload.tags.map((tag) => tag.name));
        setAllNotes(notesPayload.notes ?? []);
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
      clearScrapeBrowserPollTimer();
    };
  }, [
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    selectedCollectionId,
    sourceCollectionSelected,
  ]);

  useEffect(() => {
    refreshScrapeBrowserAvailability();
  }, []);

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

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // The Image popover is a layer of its own: while it is open the editor's
      // note walk would swap the note behind the scan the reader is
      // inspecting. The press still belongs to the WebView, so Alt+Left/Right
      // stays blocked from history navigation the same way it is below.
      if (imagePreviewKey != null) {
        if (
          event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ) {
          event.preventDefault();
        }

        return;
      }

      // Note navigation is Alt+Arrow only. Everything else (typing, including
      // Shift+h/l capitals, caret movement, text selection) belongs to the
      // field, so Alt+arrows work with focus anywhere — inside a field too.
      // preventDefault also blocks the desktop WebView's Alt+Left/Right
      // history navigation while the editor is open.
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      const goNext = event.key === "ArrowRight";
      const goPrevious = event.key === "ArrowLeft";

      if (!goNext && !goPrevious) {
        return;
      }

      if (goNext) {
        if (!canNavigateNext) {
          return;
        }

        event.preventDefault();
        onNavigateNext?.();
        return;
      }

      if (!canNavigatePrevious) {
        return;
      }

      event.preventDefault();
      onNavigatePrevious?.();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    canNavigateNext,
    canNavigatePrevious,
    imagePreviewKey,
    onNavigateNext,
    onNavigatePrevious,
  ]);

  // The editor owns Ctrl/Cmd+S (save and stay), Ctrl/Cmd+Shift+S (save and
  // close), Ctrl/Cmd+D (delete), and Ctrl/Cmd+A (add before). The save keys
  // are the browser's "save page"; delete and add-before are pressed with no
  // field focused (inside a field Ctrl+A belongs to the text, as select-all).
  // The confirmation dialog, the scrape-conflict overlay, and the Image
  // popover take priority: while any is open the shortcuts are ignored.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || !(event.ctrlKey || event.metaKey)) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key !== "s" && key !== "d" && key !== "a") {
        return;
      }

      if (scrapeConflictOverlayOpen || imagePreviewKey != null) {
        return;
      }

      if (key === "a" && isEditableElement(event.target)) {
        return;
      }

      event.preventDefault();

      if (event.repeat || shortcutsDisabled || loading || saving) {
        return;
      }

      if (key === "s") {
        if (positionInvalid) {
          return;
        }

        saveIntentRef.current = event.shiftKey ? "return" : "stay";
        formElementRef.current?.requestSubmit();
        return;
      }

      if (isCreateMode) {
        return;
      }

      if (key === "d") {
        onDelete?.();
        return;
      }

      onAddBefore?.();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    imagePreviewKey,
    isCreateMode,
    loading,
    onAddBefore,
    onDelete,
    positionInvalid,
    saving,
    scrapeConflictOverlayOpen,
    shortcutsDisabled,
  ]);

  const imagePreviews = useMemo<Record<string, string>>(() => {
    const nextPreviews: Record<string, string> = {};

    imageSlots.forEach((slot) => {
      const file = pendingImages[slot.key];
      if (file) {
        nextPreviews[slot.key] = URL.createObjectURL(file);
      }
    });

    return nextPreviews;
  }, [pendingImages]);

  useEffect(
    () => () => {
      Object.values(imagePreviews).forEach((url) => URL.revokeObjectURL(url));
    },
    [imagePreviews],
  );

  // What a slot currently paints: a pending file, a scraped image, or the
  // stored scan. An empty string means there is nothing to show (the slot is
  // empty or marked for deletion), which is the same test the card applies.
  function slotPreviewSrc(slot: ImageSlot | null): string {
    if (!slot || deletedSlots[slot.key]) {
      return "";
    }

    return (
      imagePreviews[slot.key] ||
      pendingScrapedImages[slot.key] ||
      versionedImagePath(
        pickImage(currentImages, slot.type, slot.variant)?.localPath,
        noteVersion,
      )
    );
  }

  // The Image popover pages are the note's two full scans — the same domain
  // its Front | Back toggle and "Image n of m" counter name in the slideshow.
  // A thumbnail is derived convenience, not a scan to inspect at 1:1, so it
  // gets no page.
  const previewNoteLabel = form.denomination.trim() || "Untitled note";
  const imagePreviewItems = imageSlots
    .filter((slot) => slot.variant === "full")
    .map((slot) => {
      const src = slotPreviewSrc(slot);
      const pendingFull = Boolean(
        imagePreviews[slot.key] || pendingScrapedImages[slot.key],
      );
      const thumbSlot = pickSlot(imageSlots, slot.type, "thumbnail");

      return {
        alt: `${previewNoteLabel}, ${slot.type === "front" ? "Front" : "Back"}`,
        key: slot.key,
        src,
        // A pending upload has no stored thumbnail yet; painting the note's
        // old one while the new file loads would show a different scan.
        thumb: (pendingFull ? "" : slotPreviewSrc(thumbSlot)) || src,
        type: slot.type,
      };
    })
    .filter((item) => item.src);
  const imagePreviewIndex = imagePreviewItems.findIndex(
    (item) => item.key === imagePreviewKey,
  );
  const imagePreviewItem =
    imagePreviewIndex >= 0 ? imagePreviewItems[imagePreviewIndex] : null;
  const canPageImagePreview = imagePreviewItems.length > 1;

  // A slot edit can remove the image the popover was showing; the key then
  // names no page. The layer is gone, so its guard on the editor's shortcuts
  // must go with it.
  useEffect(() => {
    if (imagePreviewKey != null && imagePreviewIndex < 0) {
      setImagePreviewKey(null);
    }
  }, [imagePreviewIndex, imagePreviewKey]);

  // Closing the popover hands focus back to the View action that opened it,
  // so keyboard work continues where it left off instead of dropping to the
  // page.
  useEffect(() => {
    if (imagePreviewKey != null) {
      return;
    }

    const trigger = imagePreviewTriggerRef.current;
    imagePreviewTriggerRef.current = null;

    if (!trigger?.isConnected) {
      return;
    }

    trigger.focus();
  }, [imagePreviewKey]);

  useEffect(
    () => () => {
      if (scrapeToastTimer.current) clearTimeout(scrapeToastTimer.current);
      clearScrapeBrowserPollTimer();
    },
    [],
  );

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
    if (scrapeUndo && Object.prototype.hasOwnProperty.call(scrapeUndo, name)) {
      const nextUndo = { ...scrapeUndo };
      delete nextUndo[name];
      const remainingCount = Object.keys(nextUndo).length;

      if (!remainingCount) {
        setScrapeSummary(null);
        setScrapeUndo(null);
        return;
      }

      setScrapeUndo(nextUndo);
    }
  }

  function clearScrapedImage(slotKey: string): void {
    setPendingScrapedImages((current) => {
      if (!current[slotKey]) return current;
      const next = { ...current };
      delete next[slotKey];
      return next;
    });
  }

  // The Image popover only reads the slots, so opening it never touches the
  // draft; its trigger is kept so closing can hand focus back.
  function openImagePreview(slot: ImageSlot, trigger: HTMLButtonElement): void {
    imagePreviewTriggerRef.current = trigger;
    setImagePreviewKey(slot.key);
  }

  // The popover speaks in one-based positions ("image 2 of 2"); the items
  // array is zero-based, and this is the single place the two meet.
  function showImagePreview(itemPosition: number): boolean {
    const item = imagePreviewItems[itemPosition];

    if (!item) {
      return false;
    }

    setImagePreviewKey(item.key);
    return true;
  }

  // Paging wraps, so the two scans keep both arrows live; a note with one
  // scan disables them, exactly like a slideshow with one note.
  function moveImagePreview(offset: number): void {
    if (!imagePreviewItems.length) {
      return;
    }

    const next =
      imagePreviewItems[
        (imagePreviewIndex + offset + imagePreviewItems.length) %
          imagePreviewItems.length
      ];

    setImagePreviewKey(next.key);
  }

  function selectImagePreviewSide(type: string): void {
    const item = imagePreviewItems.find((candidate) => candidate.type === type);

    if (item) {
      setImagePreviewKey(item.key);
    }
  }

  function setSlotFile(slot: ImageSlot, file: File | null | undefined): void {
    if (!file || !file.type.startsWith("image/")) {
      return;
    }

    setPendingImages((current) => ({ ...current, [slot.key]: file }));
    setDeletedSlots((current) => ({ ...current, [slot.key]: false }));
    clearScrapedImage(slot.key);
    if (slot.variant === "thumbnail") {
      setGeneratedThumbnails((current) => ({ ...current, [slot.type]: false }));
    }
    setActivePasteSlot(slot.key);
  }

  function clearSlotFile(slot: ImageSlot): void {
    setPendingImages((current) => {
      const nextImages = { ...current };
      delete nextImages[slot.key];
      return nextImages;
    });
  }

  function markSlotDeleted(slot: ImageSlot): void {
    clearSlotFile(slot);
    clearScrapedImage(slot.key);
    setDeletedSlots((current) => ({ ...current, [slot.key]: true }));
    if (slot.variant === "thumbnail") {
      setGeneratedThumbnails((current) => ({ ...current, [slot.type]: false }));
    }
  }

  function undoSlotDelete(slot: ImageSlot): void {
    setDeletedSlots((current) => ({ ...current, [slot.key]: false }));
  }

  function inferGradingCompany(url: string): "PMG" | "PCGS" | "TQG" | null {
    const lower = url.toLowerCase();
    if (lower.includes("pmgnotes.com")) return "PMG";
    if (lower.includes("pcgs.com/banknotes/cert/")) return "PCGS";
    if (lower.includes("tqggrading.com")) return "TQG";
    return null;
  }

  function normalizePcgsGrade(
    scrapedData: Record<string, unknown>,
  ): string | null {
    const displayGrade = String(scrapedData.display_grade ?? "").trim();
    const explicitGrade = String(scrapedData.grade ?? "").trim();
    const hasPpq =
      String(scrapedData.grade_desc ?? "").includes("PPQ") ||
      explicitGrade.includes("PPQ") ||
      scrapedData.opq === true;

    if (displayGrade) {
      return [displayGrade, hasPpq ? "PPQ" : null].filter(Boolean).join(" ");
    }

    if (!explicitGrade) {
      return null;
    }

    const numericGrade = explicitGrade.match(/\b(\d{1,3})\b/)?.[1] ?? null;
    if (!numericGrade) {
      return explicitGrade;
    }

    return [numericGrade, hasPpq ? "PPQ" : null].filter(Boolean).join(" ");
  }

  function extractWatermarkFromPmSignaturesVignettes(
    value: unknown,
  ): string | null {
    const normalized = String(value ?? "").trim();
    if (!normalized) {
      return null;
    }

    const match = normalized.match(/\bWmk:\s*(.+?)(?:\s*[;,|]\s*|$)/i);
    return match?.[1]?.trim() || null;
  }

  function mapScrapedFields(
    scrapedData: Record<string, unknown>,
    url: string,
  ): Record<string, unknown> {
    const updates: Record<string, unknown> = {};
    const d = scrapedData;
    const company = inferGradingCompany(url);
    const pmgDescriptionFields =
      company === "PMG"
        ? extractPmgDescriptionFields(d.note_description ?? d.description)
        : {};

    const grade =
      (company === "PCGS" ? normalizePcgsGrade(d) : null) ??
      (company === "TQG"
        ? [d.grade, d.designation].filter(Boolean).join(" ")
        : d.grade);
    if (grade) updates.grade = grade;

    const serial =
      (company === "PCGS" ? d.serial_number : null) ??
      (company === "TQG" ? d.serial_no : null) ??
      d.serial_number ??
      d.serial;
    if (serial) updates.serial = serial;

    const pmgNoteCatalogNumber = extractCatalogNumberFromPmNote(
      d.note,
      d.region,
    );
    const catalogNumber =
      (company === "PCGS" ? d.catalog_number : null) ??
      (company === "TQG" ? d.world_pick : null) ??
      pmgNoteCatalogNumber ??
      d.pmg_cert ??
      d.cert_no ??
      d.certificate_no ??
      d.certificate_number ??
      d.cert;
    if (catalogNumber) updates.catalog_number = catalogNumber;

    const denomination =
      d.denomination ??
      (company === "TQG" ? d.face_value : null) ??
      pmgDescriptionFields.denomination;
    if (denomination) updates.denomination = denomination;

    const issueDate =
      (company === "PCGS" ? d.date : null) ??
      d.issue_date ??
      d.year ??
      d.date ??
      (company === "TQG" ? d.years : null) ??
      pmgDescriptionFields.issueDate;
    if (issueDate) updates.issue_date = issueDate;

    const watermark =
      d.watermark ??
      extractWatermarkFromPmSignaturesVignettes(d.signatures_vignettes);
    if (watermark) updates.watermark = watermark;

    const notes =
      (company === "PCGS" ? (d.banknote_details ?? d.details) : null) ?? null;
    if (notes) updates.notes = notes;

    if (company) updates.grading_company = company;

    return updates;
  }

  function showScrapeToast(message: string): void {
    if (scrapeToastTimer.current) {
      clearTimeout(scrapeToastTimer.current);
    }
    setScrapeToast(message);
    scrapeToastTimer.current = setTimeout(() => setScrapeToast(null), 4000);
  }

  function resetScrapeResult(): void {
    setScrapeProgress({ source: "", count: 0 });
    setScrapeSummary(null);
    setScrapeUndo(null);
  }

  function reportScrapeResult(reason: ScrapeSummaryReason = "match"): void {
    setScrapeSummary({ reason });
  }

  // The undo targets and the provenance marks are the same set: every field a
  // scrape wrote has an entry until the user edits it or undoes the scrape.
  function scrapedFieldSource(fieldName: string): string {
    return scrapeUndo &&
      Object.prototype.hasOwnProperty.call(scrapeUndo, fieldName)
      ? scrapeProgress.source
      : "";
  }

  // Every value a scrape writes is recorded with the value it replaced, so the
  // summary can undo the whole scrape in one step. The field marks live in the
  // form, not in the saved note: provenance is for this editing session.
  function applyScrapedValues(updates: Record<string, string>): number {
    const fieldNames = Object.keys(updates);

    if (!fieldNames.length) {
      return 0;
    }

    const currentForm = formRef.current;
    const previousValues: Record<string, string> = Object.fromEntries(
      fieldNames.map((fieldName) => [
        fieldName,
        String(currentForm[fieldName] ?? ""),
      ]),
    );

    setForm((current) => ({ ...current, ...updates }));
    setScrapeUndo((current) => ({ ...(current ?? {}), ...previousValues }));

    return fieldNames.length;
  }

  function handleUndoScrape(): void {
    if (!scrapeUndo) {
      return;
    }

    const restoredValues = { ...scrapeUndo };
    setForm((current) => ({ ...current, ...restoredValues }));
    setScrapeUndo(null);
    setScrapeSummary(null);
  }

  function resolveScrapeUpdates(
    currentForm: NoteFormState,
    scrapedUpdates: Record<string, unknown>,
  ): { autoFillUpdates: Record<string, string>; conflicts: ScrapeConflict[] } {
    return Object.entries(scrapedUpdates).reduce<{
      autoFillUpdates: Record<string, string>;
      conflicts: ScrapeConflict[];
    }>(
      (result, [fieldName, scrapedValue]) => {
        const nextValue = String(scrapedValue ?? "").trim();

        if (!nextValue) {
          return result;
        }

        const currentValue = String(currentForm[fieldName] ?? "").trim();

        if (!currentValue) {
          result.autoFillUpdates[fieldName] = nextValue;
          return result;
        }

        if (currentValue === nextValue) {
          return result;
        }

        result.conflicts.push({
          fieldName,
          label: SCRAPE_FIELD_LABELS[fieldName] ?? fieldName,
          currentValue,
          scrapedValue: nextValue,
        });
        return result;
      },
      { autoFillUpdates: {}, conflicts: [] },
    );
  }

  function openScrapeConflictOverlay(conflicts: ScrapeConflict[]): void {
    setScrapeConflicts(conflicts);
    setScrapeConflictSelections(
      conflicts.reduce<Record<string, ConflictDecision>>(
        (selections, conflict) => {
          selections[conflict.fieldName] = "keep";
          return selections;
        },
        {},
      ),
    );
    setScrapeConflictOverlayOpen(true);
  }

  function closeScrapeConflictOverlay(): void {
    setScrapeConflicts([]);
    setScrapeConflictSelections({});
    setScrapeConflictOverlayOpen(false);
  }

  function isCdpUnreachableError(error: unknown): boolean {
    const message = errorMessage(error);
    return /Unable to reach the configured CDP|CDP browser .* unavailable|json\/version|Received no response from the chromium|Browser tab vanished/i.test(
      message,
    );
  }

  async function handleAutoPopulate() {
    setScraping(true);
    setScrapeToast(null);
    resetScrapeResult();

    try {
      const scrapeUrl = form.url.trim();
      const browserReady = await ensureScrapeBrowserReady();
      if (!browserReady) {
        return;
      }

      let result: ScrapePreviewResult;
      try {
        result = await scrapePreview(scrapeUrl, {
          timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS,
        });
      } catch (scrapeError) {
        // The browser may have been closed between the readiness probe and
        // the scrape (or the cached flag went stale). Relaunch once and
        // retry so a closed Chrome reopens instead of surfacing the raw
        // CDP-unreachable error.
        if (!isCdpUnreachableError(scrapeError) || !hasDesktopScrapeLauncher) {
          throw scrapeError;
        }
        scrapeBrowserAvailable.current = false;
        scrapeBrowserReadyPromise.current = null;
        clearScrapeBrowserPollTimer();
        const relaunched = await ensureScrapeBrowserReady();
        if (!relaunched) {
          return;
        }
        result = await scrapePreview(scrapeUrl, {
          timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS,
        });
      }
      const mappedUpdates = mapScrapedFields(result.scraped_data, scrapeUrl);

      if (Object.keys(mappedUpdates).length === 0) {
        showScrapeToast(
          "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.",
        );
        return;
      }

      // The grading company is inferred from the URL. Keep it in the form
      // update, but it alone is not evidence that the page yielded a field.
      const pageFieldNames = Object.keys(mappedUpdates).filter(
        (fieldName) => fieldName !== "grading_company",
      );

      if (Object.keys(result.scraped_data ?? {}).length) {
        setScrapeDetails(result.scraped_data as JsonValue);
      }

      const nextScrapedImages: Record<string, string | null> = {};
      for (const img of result.images) {
        const key = `image_${img.type}_${img.variant}`;
        nextScrapedImages[key] = img.sourceUrl;
      }
      setPendingScrapedImages(nextScrapedImages);

      if (pageFieldNames.length === 0) {
        showScrapeToast(
          "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.",
        );
        return;
      }

      const source =
        inferGradingCompany(scrapeUrl) || urlHostname(scrapeUrl) || "the page";
      const { autoFillUpdates, conflicts } = resolveScrapeUpdates(
        formRef.current,
        mappedUpdates,
      );
      const autoFilledCount = applyScrapedValues(autoFillUpdates);

      setScrapeProgress({ source, count: autoFilledCount });

      if (conflicts.length) {
        openScrapeConflictOverlay(conflicts);
        return;
      }

      // A successful scrape always says what it did, even when every scraped
      // value already matched: no fill is ever silent.
      reportScrapeResult(autoFilledCount ? "filled" : "match");
    } catch (err) {
      const message = errorMessage(err) || "Scraping failed.";
      const timedOut = /timed out|timeout .*exceeded/i.test(message);
      showScrapeToast(timedOut ? scrapeTimeoutMessage : message);
    } finally {
      setScraping(false);
    }
  }

  function handleScrapeConflictSelection(
    fieldName: string,
    decision: ConflictDecision,
  ): void {
    setScrapeConflictSelections((current) => ({
      ...current,
      [fieldName]: decision,
    }));
  }

  function handleKeepAllScrapedConflictsCurrent(): void {
    setScrapeConflictSelections(
      scrapeConflicts.reduce<Record<string, ConflictDecision>>(
        (selections, conflict) => {
          selections[conflict.fieldName] = "keep";
          return selections;
        },
        {},
      ),
    );
  }

  function handleUseAllScrapedConflicts(): void {
    setScrapeConflictSelections(
      scrapeConflicts.reduce<Record<string, ConflictDecision>>(
        (selections, conflict) => {
          selections[conflict.fieldName] = "replace";
          return selections;
        },
        {},
      ),
    );
  }

  function handleApplyScrapeConflictSelections(): void {
    const selectedUpdates = scrapeConflicts.reduce<Record<string, string>>(
      (updates, conflict) => {
        if (scrapeConflictSelections[conflict.fieldName] === "replace") {
          updates[conflict.fieldName] = conflict.scrapedValue;
        }

        return updates;
      },
      {},
    );
    const replacedCount = applyScrapedValues(selectedUpdates);
    const count = scrapeProgress.count + replacedCount;

    reportScrapeResult(count ? "filled" : "kept");
    closeScrapeConflictOverlay();
  }

  function handleCancelScrapeConflicts(): void {
    reportScrapeResult(scrapeProgress.count ? "filled" : "kept");
    closeScrapeConflictOverlay();
  }

  async function ensureScrapeBrowserReady(): Promise<boolean> {
    if (!hasDesktopScrapeLauncher) {
      return true;
    }

    if (scrapeBrowserReadyPromise.current) {
      return scrapeBrowserReadyPromise.current;
    }

    // No stale-cache shortcut: a cached `available === true` can outlive the
    // Chrome process (user closed the window), so every call re-probes via
    // `refreshScrapeBrowserAvailability()` inside the shared promise below
    // and relaunches when the endpoint is gone.
    if (!desktopBridge) {
      showScrapeToast("The desktop bridge is not available in this window.");
      return false;
    }

    const readyPromise = (async (): Promise<boolean> => {
      // Re-check against a fresh status: the cached flag can lag behind a
      // browser that is already up (e.g. a previous launch that just finished).
      if (await refreshScrapeBrowserAvailability()) {
        return true;
      }

      clearScrapeBrowserPollTimer();

      try {
        const status = await desktopBridge.openScrapeBrowser?.();

        const statusError = status?.error ?? "";

        if (statusError) {
          showScrapeToast(statusError);
          return false;
        }

        if (status?.available) {
          scrapeBrowserAvailable.current = true;
          return true;
        }

        const becameAvailable = await pollForScrapeBrowserAvailability();
        if (!becameAvailable) {
          showScrapeToast(
            "Chrome opened, but remote debugging on port 9222 is not ready yet.",
          );
        }
        return becameAvailable;
      } catch (launchError) {
        showScrapeToast(
          errorMessage(launchError) || "Could not open Chrome for scraping.",
        );
        return false;
      }
    })().finally(() => {
      scrapeBrowserReadyPromise.current = null;
    });

    scrapeBrowserReadyPromise.current = readyPromise;

    return readyPromise;
  }

  function getPastedImageFile(
    event: ClipboardEvent<HTMLButtonElement>,
  ): File | null {
    const items = Array.from(event.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    return imageItem?.getAsFile() ?? null;
  }

  async function applyPositionAfterSave(
    savedNoteId: number,
    collectionId: number | null = selectedCollectionId,
  ): Promise<Note[] | null> {
    if (positionMode === "keep") return null;

    // Re-fetch to avoid using a stale snapshot from form-open time
    const { notes: freshNotes } = await getNotes(collectionId);
    const withoutSaved = freshNotes
      .filter((n) => n.id !== savedNoteId)
      .map((n) => n.id);

    let nextOrder: number[];

    if (positionMode === "start") {
      nextOrder = [savedNoteId, ...withoutSaved];
    } else if (positionMode === "end") {
      nextOrder = [...withoutSaved, savedNoteId];
    } else {
      const refIndex =
        positionReferenceId == null
          ? -1
          : withoutSaved.indexOf(positionReferenceId);
      if (refIndex === -1) {
        nextOrder = [...withoutSaved, savedNoteId];
      } else {
        const insertAt = positionMode === "before" ? refIndex : refIndex + 1;
        nextOrder = [
          ...withoutSaved.slice(0, insertAt),
          savedNoteId,
          ...withoutSaved.slice(insertAt),
        ];
      }
    }

    const result = await reorderNotes(nextOrder, collectionId);
    return result.notes ?? null;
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

    if (showCollectionAfterSave) {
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

    if (!hasTargetCollection || targetCollectionId === null) {
      setError("Select a collection before saving the note.");
      return;
    }

    setSaving(true);
    setError("");
    setSaveAnnouncement("");

    try {
      const payloadWithImages: NoteInput = {
        ...form,
        ...pendingImages,
        scraped_data: scrapeDetails,
      };
      imageSlots.forEach((slot) => {
        if (deletedSlots[slot.key]) {
          payloadWithImages[deleteFieldForSlot(slot)] = true;
        }
      });

      for (const [key, url] of Object.entries(pendingScrapedImages)) {
        if (!pendingImages[key]) {
          payloadWithImages[`${key}_url`] = url;
        }
      }

      const thumbnailSides: ThumbSide[] = ["front", "back"];
      thumbnailSides.forEach((type) => {
        if (generatedThumbnails[type]) {
          payloadWithImages[generateFieldForType(type)] = true;
        }
      });

      const destinationDiffers = targetCollectionId !== selectedCollectionId;
      const destinationName = targetCollection?.name ?? "the collection";
      const payload = isCreateMode
        ? await createNote(payloadWithImages, targetCollectionId)
        : await updateNote(
            Number(noteId),
            payloadWithImages,
            selectedCollectionId,
          );
      const intent = saveIntentRef.current;

      if (!isCreateMode && movingToDifferentCollection) {
        if (selectedCollectionId === null || destinationCollectionId === null) {
          setError("Select a collection before saving the note.");
          return;
        }

        const movedPayload = await moveNote(
          payload.note.id,
          selectedCollectionId,
          destinationCollectionId,
          { mode: positionMode, referenceId: positionReferenceId },
        );

        landInCollection({
          collection: targetCollection,
          collectionId: destinationCollectionId,
          message: `Moved to ${destinationName}.`,
          note: movedPayload.note,
          removing: true,
        });
        return;
      }

      const reorderedNotes = await applyPositionAfterSave(
        payload.note.id,
        targetCollectionId,
      );

      // Saving an edit keeps the same note loaded, so the snapshot has to be
      // re-taken here; a create reloads the new note (and re-snapshots on
      // load) because the overlay switches into edit mode.
      if (!isCreateMode) {
        baselineSignatureRef.current = editorSnapshot();
      }

      // A create can pick another collection: the note was written straight
      // into it, so the destination is either shown (default) or reported
      // with a toast while the table stays put.
      if (isCreateMode && destinationDiffers) {
        landInCollection({
          collection: targetCollection,
          collectionId: targetCollectionId,
          message: `Note added to ${destinationName}.`,
          note: payload.note,
        });
        return;
      }

      if (onSaveSuccess) {
        onSaveSuccess(payload.note, reorderedNotes, undefined, intent);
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
      const textValue = (name: keyof NoteDetails): string => {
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

  if (loading) {
    return (
      <section className="panel narrow-stack note-editor-screen">
        <p>{isCreateMode ? "Preparing form..." : "Loading note..."}</p>
      </section>
    );
  }

  const notesInputId = fieldInputId("notes");
  const notesSourceId = `${notesInputId}-source`;
  const notesScrapedFrom = scrapedFieldSource("notes");
  const ownedInputId = fieldInputId("owned");
  const ownedHintId = `${ownedInputId}-hint`;
  const scrapedCount = Object.keys(scrapeUndo ?? {}).length;
  const scrapeSummaryText = scrapeSummary
    ? formatScrapeSummary({
        ...scrapeSummary,
        count: scrapedCount,
        source: scrapeProgress.source,
      })
    : "";
  // Create mode titles the screen with the mode's own wording; edit mode
  // titles it with the note's denomination, falling back the same way the
  // slideshow does when the note has none.
  const screenTitle = isCreateMode
    ? "Add note"
    : form.denomination.trim() || "Untitled note";
  const scrapedDetailEntries = jsonObjectEntries(scrapeDetails);

  return (
    <section className={wrapperClassName}>
      {scrapeConflictOverlayOpen ? (
        <section className="edit-note-overlay scrape-conflict-overlay">
          <div className="edit-note-overlay-frame">
            <div className="edit-note-overlay-content">
              <div className="panel scrape-conflict-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">Scrape review</p>
                    <h1>Review scraped conflicts</h1>
                    <p>
                      {scrapeConflicts.length} conflicting field
                      {scrapeConflicts.length === 1 ? "" : "s"} need a decision.
                    </p>
                    {scrapeProgress.count ? (
                      <p className="muted">
                        {scrapeProgress.count} empty field
                        {scrapeProgress.count === 1 ? " was" : "s were"} filled
                        automatically.
                      </p>
                    ) : null}
                  </div>
                  <div className="inline-actions">
                    <button
                      className="button"
                      onClick={handleKeepAllScrapedConflictsCurrent}
                      type="button"
                    >
                      Keep all current
                    </button>
                    <button
                      className="button"
                      onClick={handleUseAllScrapedConflicts}
                      type="button"
                    >
                      Use all scraped
                    </button>
                  </div>
                </div>

                <div className="scrape-conflict-list">
                  {scrapeConflicts.map((conflict) => {
                    const inputName = `scrape-conflict-${conflict.fieldName}`;
                    const selection =
                      scrapeConflictSelections[conflict.fieldName] ?? "keep";

                    return (
                      <div
                        className="scrape-conflict-card"
                        key={conflict.fieldName}
                      >
                        <div className="scrape-conflict-card-header">
                          <h2>{conflict.label}</h2>
                        </div>
                        <div className="scrape-conflict-values">
                          <div className="scrape-conflict-value-block">
                            <span className="eyebrow">Current</span>
                            <p>{conflict.currentValue}</p>
                          </div>
                          <div className="scrape-conflict-value-block">
                            <span className="eyebrow">Scraped</span>
                            <p>{conflict.scrapedValue}</p>
                          </div>
                        </div>
                        <div
                          className="scrape-conflict-choice-row"
                          role="radiogroup"
                          aria-label={`${conflict.label} scrape decision`}
                        >
                          <label className="scrape-conflict-choice">
                            <input
                              checked={selection === "keep"}
                              name={inputName}
                              onChange={() =>
                                handleScrapeConflictSelection(
                                  conflict.fieldName,
                                  "keep",
                                )
                              }
                              type="radio"
                            />
                            <span>Keep current</span>
                          </label>
                          <label className="scrape-conflict-choice">
                            <input
                              checked={selection === "replace"}
                              name={inputName}
                              onChange={() =>
                                handleScrapeConflictSelection(
                                  conflict.fieldName,
                                  "replace",
                                )
                              }
                              type="radio"
                            />
                            <span>Use scraped</span>
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="scrape-conflict-footer">
                  <button
                    className="button"
                    onClick={handleCancelScrapeConflicts}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="button button-primary"
                    onClick={handleApplyScrapeConflictSelections}
                    type="button"
                  >
                    Apply selected changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <div className="panel">
        <div className="panel-heading note-editor-heading">
          <div className="panel-heading-copy">
            <div className="note-editor-title">
              {captionCollection ? (
                <p className="eyebrow collection-eyebrow">
                  {captionCollection.name}
                </p>
              ) : null}
              <h1>{screenTitle}</h1>
            </div>
            {/* Position context, with the one command that acts on it; the
                save path keeps the action side to itself. The Showcase overlay
                has no table sequence, so it hides the counter. */}
            {showCounter || (!isCreateMode && onAddBefore) ? (
              <div className="note-editor-position">
                {showCounter ? (
                  <NoteCounter
                    addMode={isCreateMode}
                    canGoNext={canNavigateNext}
                    canGoPrevious={canNavigatePrevious}
                    counterTitle={
                      isCreateMode
                        ? "A new note will be inserted here"
                        : "Current note in table view"
                    }
                    jumpLabel="Current note position"
                    onJump={(position) => {
                      if (position != null) {
                        onJumpToPosition?.(position);
                      }
                    }}
                    onNext={onNavigateNext}
                    onPrevious={onNavigatePrevious}
                    position={currentNotePosition}
                    total={totalNotesInView}
                  />
                ) : null}
                {!isCreateMode && onAddBefore ? (
                  <button
                    className="button"
                    data-shortcut="Ctrl+A"
                    disabled={saving}
                    onClick={onAddBefore}
                    type="button"
                  >
                    Add before
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="inline-actions">
            <button
              aria-label="Paste note details"
              className="icon-link"
              onClick={handlePasteNoteDetails}
              title="Paste note details"
              type="button"
            >
              <svg
                aria-hidden="true"
                height="16"
                viewBox="0 0 24 24"
                width="16"
              >
                <path
                  d="M9 5h6"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
                <path
                  d="M9 3h6a2 2 0 012 2v1H7V5a2 2 0 012-2z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path
                  d="M8 6H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V8a2 2 0 00-2-2h-2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path
                  d="M12 10v6"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
                <path
                  d="M9.5 13.5L12 16l2.5-2.5"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
              </svg>
            </button>
            <button
              aria-label="Copy note details"
              className="icon-link"
              onClick={handleCopyNoteDetails}
              title="Copy note details"
              type="button"
            >
              <svg
                aria-hidden="true"
                height="16"
                viewBox="0 0 24 24"
                width="16"
              >
                <rect
                  fill="none"
                  height="10"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="2"
                  width="10"
                  x="9"
                  y="9"
                />
                <rect
                  fill="none"
                  height="10"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="2"
                  width="10"
                  x="5"
                  y="5"
                />
              </svg>
            </button>
            {onCancel ? (
              <button
                className="button"
                data-shortcut="Esc"
                onClick={handleCancel}
                type="button"
              >
                {cancelLabel}
              </button>
            ) : (
              <Link
                className="button"
                title={cancelLabel}
                to={
                  isCollectionId(selectedCollectionId)
                    ? CATALOG_ROUTES.collection(selectedCollectionId)
                    : CATALOG_ROUTES.collections
                }
              >
                {cancelLabel}
              </Link>
            )}
            <button
              className="button"
              data-shortcut="Ctrl+Shift+S"
              form="edit-note-form"
              onClick={() => {
                saveIntentRef.current = "return";
              }}
              disabled={saving || positionInvalid || !hasTargetCollection}
              type="submit"
            >
              {isCreateMode ? "Add & close" : "Save & close"}
            </button>
            <button
              className="button button-primary"
              data-shortcut="Ctrl+S"
              form="edit-note-form"
              onClick={() => {
                saveIntentRef.current = "stay";
              }}
              disabled={saving || positionInvalid || !hasTargetCollection}
              type="submit"
            >
              {saving
                ? isCreateMode
                  ? "Adding..."
                  : "Saving..."
                : isCreateMode
                  ? "Add"
                  : "Save"}
            </button>
          </div>
        </div>

        {error ? (
          <p className="error-text" role="alert">
            {error}
          </p>
        ) : null}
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
        {scrapeToast ? <Toast tone="danger">{scrapeToast}</Toast> : null}

        <form
          aria-busy={saving || undefined}
          className="form-grid"
          id="edit-note-form"
          autoComplete="off"
          onSubmit={handleSubmit}
          ref={formElementRef}
        >
          {(
            [
              ["denomination", "Denomination"],
              ["issue_date", "Date"],
              ["catalog_number", "Catalog #"],
              ["grading_company", "Grading Company"],
              ["grade", "Grade"],
              ["watermark", "Watermark"],
              ["serial", "Serial"],
            ] as [TextFieldName, string][]
          ).map(([name, label]) => {
            const inputId = fieldInputId(name);
            const sourceId = `${inputId}-source`;
            const scrapedFrom = scrapedFieldSource(name);

            return (
              <div className="field-block" key={name}>
                <FieldLabel
                  htmlFor={inputId}
                  label={label}
                  scrapedFrom={scrapedFrom}
                  sourceId={sourceId}
                />
                <input
                  aria-describedby={scrapedFrom ? sourceId : undefined}
                  autoComplete="off"
                  data-note-editor-context-field="true"
                  id={inputId}
                  name={name}
                  onChange={handleFieldChange}
                  onContextMenu={handleNoteEditorTextContextMenu}
                  ref={name === "denomination" ? firstFieldRef : undefined}
                  value={form[name]}
                />
              </div>
            );
          })}

          <div className="field-block">
            <FieldLabel htmlFor={fieldInputId("url")} label="URL">
              {/* The report is an inline message sized to the label row, so it
                  adds no height and never stretches the field paired with URL.
                  Mounted even while empty so the live region exists before a
                  scrape puts its report into it. */}
              <div
                className={`scrape-result${scrapeSummary ? "" : " scrape-result--idle"}`}
              >
                <p
                  aria-atomic="true"
                  aria-live="polite"
                  className="scrape-result-message"
                >
                  {scrapeSummaryText}
                </p>
                {scrapeSummary && scrapeUndo ? (
                  <button
                    className="scrape-result-undo"
                    onClick={handleUndoScrape}
                    title="Restore the fields this scrape changed"
                    type="button"
                  >
                    Undo
                  </button>
                ) : null}
              </div>
            </FieldLabel>
            <div className="url-field-row">
              <input
                autoComplete="off"
                data-note-editor-context-field="true"
                id={fieldInputId("url")}
                name="url"
                onChange={handleFieldChange}
                onContextMenu={handleNoteEditorTextContextMenu}
                value={form.url}
              />
              <button
                aria-busy={scraping || undefined}
                aria-label={
                  scraping ? "Scraping grading page…" : "Scrape grading page"
                }
                className="button url-scrape-button"
                disabled={!canScrapeUrl}
                onClick={handleAutoPopulate}
                title="Scrape the grading page at this URL with Auto Populate — opens Chrome and the tab if needed"
                type="button"
              >
                {scraping ? (
                  <span aria-hidden="true" className="scrape-spinner" />
                ) : (
                  <span aria-hidden="true">✦</span>
                )}
                <span>{scraping ? "Scraping…" : "Scrape page"}</span>
              </button>
            </div>
          </div>

          <div className="field-block full-span">
            <FieldLabel
              htmlFor={notesInputId}
              label="Notes"
              scrapedFrom={notesScrapedFrom}
              sourceId={notesSourceId}
            />
            <textarea
              aria-describedby={notesScrapedFrom ? notesSourceId : undefined}
              autoComplete="off"
              className="note-textarea"
              data-note-editor-context-field="true"
              id={notesInputId}
              name="notes"
              onChange={handleFieldChange}
              onContextMenu={handleNoteEditorTextContextMenu}
              rows={4}
              value={form.notes}
            />
          </div>

          {/* Ownership belongs to the Note itself, not to any one Showcase,
              so the label says nothing about where it appears. */}
          <div className="field-block full-span">
            <label className="field-checkbox" htmlFor={ownedInputId}>
              <input
                aria-describedby={ownedHintId}
                checked={form.owned}
                id={ownedInputId}
                name="owned"
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    owned: event.target.checked,
                  }))
                }
                type="checkbox"
              />
              <span>I own this note</span>
            </label>
            <p className="muted field-checkbox-hint" id={ownedHintId}>
              Ownership applies to the note across the library.
            </p>
          </div>

          {/* One group for the four Note images, so each card's image
              controls are announced as part of a named set instead of a run. */}
          <div
            aria-labelledby={`${imagesGroupId}-label`}
            className="field-block full-span"
            role="group"
          >
            <span id={`${imagesGroupId}-label`}>Note images</span>
            <div className="image-slot-grid">
              {imageSlots.map((slot) => {
                const currentImage = pickImage(
                  currentImages,
                  slot.type,
                  slot.variant,
                );
                const pendingPreview = imagePreviews[slot.key];
                const isDeleted = Boolean(deletedSlots[slot.key]);
                const pendingFullImage =
                  pendingImages[`image_${slot.type}_full`];
                const fullImage = pickImage(currentImages, slot.type, "full");
                const isFullDeleted = Boolean(
                  deletedSlots[`image_${slot.type}_full`],
                );
                const hasFullImage = hasEffectiveImage({
                  currentImage: fullImage,
                  pendingImage: pendingFullImage,
                  isDeleted: isFullDeleted,
                });
                const scrapedImageUrl = pendingScrapedImages[slot.key];
                const previewSrc = slotPreviewSrc(slot);
                const hasPendingFile = Boolean(pendingPreview);
                const hasPendingImage =
                  hasPendingFile || Boolean(scrapedImageUrl);
                const hasExistingImage = Boolean(currentImage) && !isDeleted;
                const showGenerateOption =
                  slot.variant === "thumbnail" && hasFullImage;
                const slotName = `${slot.label} image`;
                const headerId = `${imagesGroupId}-${slot.key}-label`;
                const isPasteTarget = activePasteSlot === slot.key;
                // Provenance and pending state are plain meta text, never a
                // status chip: that hue belongs to a message.
                const metaText = isDeleted
                  ? "Will delete"
                  : hasPendingImage
                    ? "New image ready"
                    : hasExistingImage
                      ? slotOriginLabel(currentImage?.origin)
                      : "";
                const slotActions = [
                  {
                    key: "clear",
                    icon: "",
                    label: `Clear new file for ${slotName}`,
                    disabled: !hasPendingFile,
                    onSelect: () => clearSlotFile(slot),
                  },
                  ...(scrapedImageUrl && !hasPendingFile
                    ? [
                        {
                          key: "discard-scraped",
                          icon: "",
                          label: `Discard scraped file for ${slotName}`,
                          onSelect: () => clearScrapedImage(slot.key),
                        },
                      ]
                    : []),
                  {
                    key: "delete",
                    icon: "",
                    label: `Delete ${slotName}`,
                    danger: true,
                    disabled: !hasExistingImage && !hasPendingImage,
                    onSelect: () => markSlotDeleted(slot),
                    separated: true,
                  },
                  {
                    key: "undo",
                    icon: "",
                    label: `Undo delete of ${slotName}`,
                    disabled: !isDeleted,
                    onSelect: () => undoSlotDelete(slot),
                  },
                ];
                const hasSlotAction = slotActions.some(
                  (item) => !item.disabled,
                );

                return (
                  <div
                    aria-labelledby={headerId}
                    className={`image-slot-card image-slot-card--${slot.variant}`}
                    key={slot.key}
                    role="group"
                  >
                    <div className="image-slot-header">
                      <strong id={headerId}>{slotName}</strong>
                      <div className="image-slot-header-meta">
                        {metaText ? (
                          <p className="image-slot-meta">{metaText}</p>
                        ) : null}
                        {slot.variant === "full" && previewSrc ? (
                          <button
                            aria-haspopup="dialog"
                            aria-label={`View ${slotName}`}
                            className="button image-slot-view"
                            onClick={(event) =>
                              openImagePreview(slot, event.currentTarget)
                            }
                            title="Enlarge this scan in the Image popover, then step to 1:1"
                            type="button"
                          >
                            View
                          </button>
                        ) : null}
                        {hasSlotAction ? (
                          <ActionsMenu
                            items={slotActions}
                            label={`${slotName} actions`}
                          />
                        ) : null}
                      </div>
                    </div>
                    {/* The dropzone is the slot's one action: choosing a file,
                        dropping one, or pasting a screenshot all start here.
                        The first click only selects it, so the card holds
                        focus for a paste; a second click opens the picker. */}
                    <button
                      aria-label={`Choose or drop ${slotName}`}
                      className={`image-dropzone${isPasteTarget ? " image-dropzone--active" : ""}`}
                      onBlur={() =>
                        setActivePasteSlot((current) =>
                          current === slot.key ? null : current,
                        )
                      }
                      onClick={(event) => {
                        // `detail` is 0 for keyboard and assistive activation,
                        // which opens the picker on the already-selected card.
                        const opensPicker =
                          event.detail === 0 || openPickerOnClickRef.current;
                        openPickerOnClickRef.current = false;
                        setActivePasteSlot(slot.key);
                        // Clicking a button does not focus it on every
                        // platform, and paste needs the card to hold focus.
                        event.currentTarget.focus();
                        if (opensPicker) {
                          inputRefs.current[slot.key]?.click();
                        }
                      }}
                      onPointerDown={(event) => {
                        openPickerOnClickRef.current =
                          document.activeElement === event.currentTarget;
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setActivePasteSlot(slot.key);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        setSlotFile(slot, event.dataTransfer.files?.[0]);
                      }}
                      onFocus={() => setActivePasteSlot(slot.key)}
                      onPaste={async (event) => {
                        const file = getPastedImageFile(event);
                        if (!file) {
                          return;
                        }

                        event.preventDefault();
                        setSlotFile(slot, await normalizePastedImageFile(file));
                      }}
                      type="button"
                    >
                      {previewSrc ? (
                        <img
                          alt={`${slotName} preview`}
                          className="image-dropzone-preview"
                          src={previewSrc}
                        />
                      ) : (
                        <div className="image-dropzone-empty">
                          {isDeleted
                            ? "Image will be removed"
                            : isPasteTarget
                              ? "Press Ctrl/Cmd+V to paste, or click again to choose a file"
                              : "Choose, drop, or paste an image"}
                        </div>
                      )}
                    </button>
                    {showGenerateOption ? (
                      <label className="image-generate-toggle">
                        <input
                          aria-describedby={headerId}
                          checked={generatedThumbnails[slot.type]}
                          onChange={(event) =>
                            setGeneratedThumbnails((current) => ({
                              ...current,
                              [slot.type]: event.target.checked,
                            }))
                          }
                          type="checkbox"
                        />
                        <span>Generate thumbnail</span>
                      </label>
                    ) : null}
                    <input
                      accept="image/*"
                      className="image-slot-input"
                      onChange={(event) =>
                        setSlotFile(slot, event.target.files?.[0])
                      }
                      ref={(element) => {
                        inputRefs.current[slot.key] = element;
                      }}
                      type="file"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="field-block full-span">
            <TagsField
              ref={tagsFieldRef}
              value={form.tags}
              vocabulary={suggestions}
              onChange={(tags) => setForm((current) => ({ ...current, tags }))}
              onSearch={(query) => setTagCloudQuery(query)}
              label="Tags"
              inputProps={
                // TS's InputHTMLAttributes has no data-* index of its own,
                // though JSX allows the attribute.
                {
                  "data-note-editor-context-field": "true",
                  onContextMenu: handleNoteEditorTextContextMenu,
                } as InputHTMLAttributes<HTMLInputElement>
              }
            />
            <TagSuggestionCloud
              vocabulary={suggestions}
              selected={form.tags}
              query={tagCloudQuery}
              onSelect={(tag) => tagsFieldRef.current?.add(tag)}
            />
          </div>
          <CollectionPositionFields
            collections={collections}
            currentCollectionId={selectedCollectionId}
            emptyPositionMessage={
              destinationCollectionId !== selectedCollectionId
                ? "This note will be the only one in the destination collection."
                : null
            }
            onCollectionChange={handleDestinationCollectionChange}
            onPositionModeChange={(mode) => {
              setPositionMode(mode);
              setPositionReferenceId(null);
            }}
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

        {scrapeDetails ? (
          <div className="scraped-details-panel scraped-details-panel--form">
            <h2 className="scraped-details-title">Scraped details</h2>
            <dl className="scraped-details-grid scraped-details-grid--form">
              {scrapedDetailEntries
                .filter(([, v]) => v != null && v !== "")
                .map(([key, value]) => (
                  <div className="scraped-detail-row" key={key}>
                    <dt>{key.replace(/_/g, " ")}</dt>
                    <dd>
                      {key === "source_url" && typeof value === "string" ? (
                        <a href={value} rel="noreferrer" target="_blank">
                          {value}
                        </a>
                      ) : (
                        String(value)
                      )}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        ) : null}

        {/* Destructive, and it stays away from the save path: at the foot of
            the record, under a hairline, named for what it removes. */}
        {!isCreateMode && onDelete ? (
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
        ) : null}
      </div>

      {/* The enlarged scan is a layer above the draft: read-only, and it
          closes back onto the card that opened it. */}
      {imagePreviewItem ? (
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
          onClose={() => setImagePreviewKey(null)}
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
      ) : null}
    </section>
  );
}

export { NoteEditForm, TagSuggestionCloud };
