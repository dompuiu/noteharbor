import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  createCatalogEntry,
  createShowcaseNode,
  deleteCategory,
  deleteNode,
  duplicateNode,
  getCategories,
  getShowcaseTree,
  moveNode,
  reorderNodes,
  replaceCatalogEntryWithNote,
  updateCatalogEntry,
  updateNode,
  updateNote,
} from "../lib/api";
import { isEditableElement } from "../lib/editableElement";
import {
  neighbouringImageSources,
  useImagePreload,
} from "../lib/imagePreload";
import { isPhotoSize, usePhotoSize } from "../lib/photoSize";
import { isCatalogLayout, useCatalogLayout } from "../lib/catalogLayout";
import {
  showcaseNoteDisplayParts,
  showcaseNoteTitleParts,
} from "../lib/showcaseNoteLabels";
import {
  DEFAULT_DESTINATION,
  noteEditorHash,
  parseNoteEditorHash,
  SHOWCASE_ROUTES,
  showcaseNodeSearch,
} from "../lib/routes";
import {
  appendChildren,
  appendPositionFor,
  catalogCounts,
  catalogEntryIdentity,
  catalogPresentationNotes,
  collectShowcaseNoteIds,
  filterCatalogTree,
  findNodeById as findNodeByIdRaw,
  findNodeIdForNote,
  findNodeIdPath,
  findNodePath,
  findParentId,
  isCatalogEntry,
  isNoteNode,
  moveNodeTree,
  noteOwnedInTree,
  removeNodeTree,
  reorderNodeTree,
  setNoteOwned,
  showcaseNodeLabel,
  updateNodeTree,
} from "../lib/showcaseTree";
import {
  buildShowcasePreviewSearch,
  findShowcasePreviewIndex,
  getShowcasePreviewContainingLevelId,
  getShowcasePreviewItems,
  parseShowcasePreviewParam,
} from "../lib/showcasePreview";
import { useShowcases } from "../lib/showcases";
import { useCollections } from "../lib/collections";
import { ActionsMenu } from "./ActionsMenu";
import { ShowcaseCategorySection } from "./ShowcaseCategorySection";
import { ShowcaseCategoryTile } from "./ShowcaseCategoryTile";
import { ShowcaseAddDialog } from "./ShowcaseAddDialog";
import { ShowcaseBreadcrumb } from "./ShowcaseBreadcrumb";
import { ShowcaseCatalogShellForm } from "./ShowcaseCatalogShellForm";
import { ShowcaseDialog } from "./ShowcaseDialog";
import { ShowcaseDuplicateDialog } from "./ShowcaseDuplicateDialog";
import { ShowcaseItemsGrid } from "./ShowcaseItemsGrid";
import { ShowcaseNameDialog } from "./ShowcaseNameDialog";
import { ShowcaseNotePicker } from "./ShowcaseNotePicker";
import { ShowcaseSiblingTray } from "./ShowcaseSiblingTray";
import { ShowcaseMoveDialog } from "./ShowcaseMoveDialog";
import { ShowcaseLayoutControl } from "./ShowcaseLayoutControl";
import { ShowcasePhotoSizeControl } from "./ShowcasePhotoSizeControl";
import { KeyboardShortcutsHelp } from "./KeyboardShortcutsHelp";
import { NoteEditForm } from "./NoteEditForm";
import { ImagePopover, Slideshow } from "./Slideshow";
import { useConfirmation } from "./ConfirmDialog";
import { useToastHost } from "./Toast";
import type {
  CatalogEntry,
  Category,
  Collection,
  Note,
  ShowcaseNode,
} from "../types/domain";
import type {
  NoteInput,
  ShowcaseNodePayload,
  ShowcaseNodesPayload,
} from "../types/api";

// ── Local view-model types ────────────────────────────────────────────────
// The screen owns these shapes; the shared tree helpers and the untyped
// presentational components are annotated at this boundary instead.

type PreviewKind = "front" | "back";
type CardFilter = "all" | "owned" | "seen" | "unseen";
type AddMode = "notes" | "grouping" | "catalog";

interface CardFilterOption {
  value: CardFilter;
  label: string;
  emptyText?: string;
  emptyTitle?: string;
}

type DragPlacement = "into" | "after" | "before";

interface DragTarget {
  placement: DragPlacement;
  nodeId?: number;
  parentId?: number | null;
  childId?: number;
}

interface DragState {
  sourceId: number;
  springId?: number | null;
  drawerId?: number | null;
  drawerTarget?: DragTarget | null;
  target?: DragTarget | null;
}

interface AddTarget {
  parent: ShowcaseNode;
  afterId: number | null;
  mode: AddMode;
}

interface NameDialogBase {
  title: string;
  subtitle: string;
  label: string;
  initialValue: string;
  submitLabel: string;
  suggestionsLabel?: string | null;
  onDeleteSuggestion?: (category: Category) => Promise<void>;
}

type NameDialogState =
  | (NameDialogBase & { kind: "add-category" })
  | (NameDialogBase & { kind: "rename"; node: ShowcaseNode; suggestions?: Category[] });

interface EditingNote {
  id: number;
  collectionId: number | null;
  nodeId: number;
}

interface PresentationNote {
  nodeId: number;
  note: Note;
}

interface ShowcasePreviewItem {
  alt: string;
  kind: PreviewKind;
  label: string;
  nodeId: number;
  note: Note;
  noteId: number;
  noteLabel: string;
  src: string;
  thumb: string;
}

interface MeterAria {
  role?: "progressbar";
  "aria-label"?: string;
  "aria-valuemax"?: number;
  "aria-valuemin"?: number;
  "aria-valuenow"?: number;
  "aria-valuetext"?: string;
  "aria-hidden"?: "true";
}

interface ActionMenuItem {
  key: string;
  label: string;
  icon: string;
  danger?: boolean;
  disabled?: boolean;
  separated?: boolean;
  shortcut?: string;
  href?: string;
  onSelect?: () => void;
}

// Narrow the shared walker's id to the screen's non-null state.
function findNodeById(
  nodes: ShowcaseNode[],
  nodeId: number | null | undefined,
): ShowcaseNode | null {
  return nodeId == null ? null : findNodeByIdRaw(nodes, nodeId);
}

// The grid's drag snapshot is handed over as `unknown`; accept only the shape
// the canvas reads.
function isDragState(value: unknown): value is DragState {
  return (
    typeof value === "object" &&
    value !== null &&
    "sourceId" in value &&
    typeof (value as { sourceId?: unknown }).sourceId === "number"
  );
}

// One showcase, one always-editable canvas. Adds, renames, removals, and drag
// reorders write immediately (with a toast when a write fails); there is no
// draft, Save, Cancel, or separate edit route. A Catalog shell is a planned
// card: it carries its catalog metadata and notes only and becomes a real note
// in place when the collector picks one.

// The drag handle's accessible name for a note node.
function noteNodeLabel(node: ShowcaseNode) {
  const note = node.note ?? null;
  return showcaseNoteDisplayParts(note ?? {}).join(" ") || "note";
}

// A caught value is `unknown` in strict mode; the API rejects with an Error,
// so read its message and otherwise fall back to the caller's copy.
function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

// Focus a control inside the showcase canvas on the next frame. Closers and
// state flips remount the trigger, so the lookup waits for the committed DOM.
// The frame can also carry the collector somewhere else first — opening a
// card's actions menu, say — so the hand-off only fires while focus is still
// where the change left it, or on the body once the old control is gone.
function focusShowcaseControl(
  sectionRef: RefObject<HTMLElement | null>,
  selector: string,
) {
  const focusedWhenScheduled = document.activeElement;

  requestAnimationFrame(() => {
    const focused = document.activeElement;

    if (focused !== document.body && focused !== focusedWhenScheduled) {
      return;
    }

    sectionRef.current?.querySelector<HTMLElement>(selector)?.focus?.();
  });
}

// A Showcase URL carries two independent parts that must survive each other:
// the `?node=` / `?preview=` search and the Note editor's `#edit/<noteId>`
// hash. A partial `navigate({ search })` drops the hash, so both are always
// named together.
interface ShowcaseLocation {
  pathname: string;
  search: string;
  hash: string;
}

function showcaseLocation(
  location: ShowcaseLocation,
  { search, hash }: { search?: string; hash?: string } = {},
): ShowcaseLocation {
  return {
    pathname: location.pathname,
    search: search ?? location.search,
    hash: hash ?? location.hash,
  };
}

// One selector for the canvas's focusable card stops: real cards plus the
// ghost add cards at each level. Keeping it in one place stops the keyboard
// walk and the click target from drifting apart.
const SHOWCASE_CARD_SELECTOR = ".showcase-card, .showcase-ghost-add";

const CARD_FILTERS: CardFilterOption[] = [
  { value: "all", label: "All" },
  {
    value: "owned",
    label: "Owned",
    emptyText: "Mark a seen card owned to see it here.",
    emptyTitle: "No owned cards.",
  },
  {
    value: "seen",
    label: "Seen",
    emptyText: "Every card here is owned or unseen.",
    emptyTitle: "No seen cards.",
  },
  {
    value: "unseen",
    label: "Unseen",
    emptyText: "No unseen cards here.",
    emptyTitle: "No unseen cards.",
  },
];

function ShowcaseScreen() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    showcases,
    deleteShowcase,
    renameShowcase,
    refreshShowcases,
  } = useShowcases();
  const { collections } = useCollections();
  // The presentation room and its Image popover name a note's collection; the
  // tree stores only the id, so this is the one lookup both layers share.
  const collectionNames = useMemo<Record<number, string>>(
    () =>
      Object.fromEntries(
        (collections ?? []).map((collection) => [
          collection.id,
          collection.name,
        ]),
      ),
    [collections],
  );
  const toastHostRef = useToastHost();
  const toastHost =
    toastHostRef !== null && typeof toastHostRef === "object"
      ? toastHostRef
      : null;
  const { confirm, dialog, isOpen: confirmOpen } = useConfirmation();
  const showcaseId = Number(id);
  const showcase = showcases.find((entry) => entry.id === showcaseId) ?? null;
  const showcaseName = showcase?.name ?? "Showcase";
  const sectionRef = useRef<HTMLElement | null>(null);

  const [nameDraft, setNameDraft] = useState(showcaseName);
  const [nameError, setNameError] = useState("");
  // The title becomes a field while renaming, matching the collection table
  // header: Rename in the actions menu opens it, Save/Cancel close it.
  const [renamingName, setRenamingName] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const nameFieldRef = useRef<HTMLInputElement | null>(null);
  const nameTitleButtonRef = useRef<HTMLButtonElement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [nodes, setNodes] = useState<ShowcaseNode[]>([]);
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // Bumping this re-runs the load effect: the failed-load card's Try again
  // pill asks for the same fetch again instead of a page reload.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [actionError, setActionError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [cardFilter, setCardFilter] = useState<CardFilter>("all");
  const [photoSize, setPhotoSize] = usePhotoSize();
  const [catalogLayout, setCatalogLayout] = useCatalogLayout();
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  // The active grid's drag snapshot: the canvas-level outcome line and the
  // ancestor rail read it; the move itself stays in the grid's own hook.
  const [dragState, setDragState] = useState<DragState | null>(null);
  const handleDragState = useCallback((next: unknown) => {
    setDragState(isDragState(next) ? next : null);
  }, []);

  // The merged add dialog's insertion point. `parent` is the container whose
  // grid the add tile or item menu belongs to; `afterId` null means append.
  const [addTarget, setAddTarget] = useState<AddTarget | null>(null);
  // A catalog shell or note card waiting for the one library note that
  // replaces it in place.
  const [replaceNodeId, setReplaceNodeId] = useState<number | null>(null);
  // The Note card whose Compare tray is open.
  const [siblingTrayNodeId, setSiblingTrayNodeId] = useState<number | null>(null);
  const siblingTrayReturnNodeIdRef = useRef<number | null>(null);
  // The name dialog: adding a grouping after an item, or renaming a node.
  const [nameDialog, setNameDialog] = useState<NameDialogState | null>(null);
  // The catalog shell whose metadata is being edited.
  const [editShellId, setEditShellId] = useState<number | null>(null);
  // The card whose "Move into…" dialog is open.
  const [moveTargetId, setMoveTargetId] = useState<number | null>(null);
  // The Category or Grouping whose subtree is being copied to another Showcase.
  const [duplicateSourceId, setDuplicateSourceId] = useState<number | null>(null);
  // Card to refocus when the overlay closes; not part of the URL.
  const noteEditorReturnNodeIdRef = useRef<number | null>(null);
  const noteEditorOverlayRef = useRef<HTMLElement | null>(null);
  const noteEditorDirtyRef = useRef(false);
  const handleNoteEditorDirtyChange = useCallback((dirty: boolean) => {
    noteEditorDirtyRef.current = dirty;
  }, []);

  // The Note opened from an item menu rides in the shared editor overlay above
  // the canvas. The URL names it (`#edit/<noteId>`) so a reload lands back in
  // the editor; the loaded tree supplies the Collection the form scopes to and
  // the card that takes focus when the overlay closes.
  const editingNoteId = parseNoteEditorHash(location.hash);
  const editingNote = useMemo<EditingNote | null>(() => {
    const nodeId =
      editingNoteId == null ? null : findNodeIdForNote(nodes, editingNoteId);
    const node = nodeId == null ? null : findNodeById(nodes, nodeId);

    if (!node) {
      return null;
    }

    if (nodeId == null) {
      return null;
    }

    const note = node.note;

    if (editingNoteId == null) {
      return null;
    }

    return note
      ? { id: editingNoteId, collectionId: note.collection_id ?? null, nodeId }
      : null;
  }, [editingNoteId, nodes]);

  const [presentIndex, setPresentIndex] = useState<number | null>(null);
  const presentReturnNodeIdRef = useRef<number | null>(null);
  const ownershipFocusRef = useRef<{
    nodeId: number | null;
    role: "check" | "ownership";
  } | null>(null);
  const restoreFocusNodeIdRef = useRef<number | null>(null);
  // Card whose menu opened the duplicate dialog; it takes focus back on close.
  const duplicateReturnNodeIdRef = useRef<number | null>(null);

  // Keep the local name draft in step with the provider row. The draft only
  // exists while the title is a field; opening the field seeds it from the row
  // and closing it drops back to the row's name.
  useEffect(() => {
    if (renamingName) {
      return;
    }

    setNameDraft(showcaseName);
  }, [renamingName, showcaseName]);

  // Entering the rename lands the cursor in the title field, selected, so the
  // name can be retyped at once.
  useEffect(() => {
    if (!renamingName) {
      return;
    }

    const field = nameFieldRef.current;

    if (field) {
      field.focus();
      field.select?.();
    }
  }, [renamingName]);

  useEffect(() => {
    // The hub-owned `new` draft route is retired: a showcase row exists before
    // its view opens, so a non-numeric id can only be a stale bookmark.
    if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
      navigate(SHOWCASE_ROUTES.showcases, { replace: true });
    }
  }, [navigate, showcaseId]);

  useEffect(() => {
    let active = true;

    if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
      setNodes([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setLoadError("");

    async function load() {
      try {
        const [tree, pool] = await Promise.all([
          getShowcaseTree(showcaseId),
          getCategories(),
        ]);

        if (!active) {
          return;
        }

        setNodes(tree.nodes ?? []);
        setCategories(pool.categories ?? []);
        setActionError("");
      } catch (error) {
        if (active) {
          setLoadError(errorText(error, "Could not load the showcase."));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [loadAttempt, showcaseId]);

  function reportActionError(error: unknown, fallback: string) {
    const message = errorText(error, fallback);
    setActionError(message);
    toastHost?.current?.show(message, "danger");
  }

  function replaceServerNode(updated: ShowcaseNode) {
    if (!updated?.id) {
      return;
    }

    setNodes((current) =>
      updateNodeTree(current, updated.id, (node: ShowcaseNode) => ({
        ...node,
        ...updated,
        children: node.children,
      })),
    );
  }

  // Put freshly created nodes immediately after the item the menu named, or at
  // the end of the parent. The server appends on create, so an insert-after is
  // a follow-up reorder of the whole sibling list.
  async function placeCreated(
    parentId: number | null,
    afterId: number | null,
    created: ShowcaseNode[],
  ) {
    if (!created.length) {
      return;
    }

    const createdIds = created.map((node) => node.id);
    const parent = parentId == null ? null : findNodeById(nodesRef.current, parentId);
    const siblings = parentId == null ? nodesRef.current : (parent?.children ?? []);
    const existingIds = siblings
      .map((node) => node.id)
      .filter((nodeId) => !createdIds.includes(nodeId));
    const anchor = afterId == null ? -1 : existingIds.indexOf(afterId);
    const insertAt = anchor < 0 ? existingIds.length : anchor + 1;
    const desired = [
      ...existingIds.slice(0, insertAt),
      ...createdIds,
      ...existingIds.slice(insertAt),
    ];

    if (afterId != null) {
      try {
        await reorderNodes(showcaseId, parentId, desired);
      } catch (error) {
        reportActionError(error, "Could not place the new item.");

        // The server created the nodes but kept them at the end. Refetch so
        // the canvas never claims an order the server did not accept.
        try {
          const tree = await getShowcaseTree(showcaseId);
          setNodes(tree.nodes ?? []);
        } catch {
          // The action error is already on screen.
        }
        return;
      }
    }

    setNodes((current) => {
      let next =
        parentId == null ? current : appendChildren(current, parentId, created);

      if (next === current) {
        // The parent vanished during the request; fall back to the root.
        next = [...current, ...created];
      }

      return reorderNodeTree(next, parentId, desired);
    });
    refreshShowcases?.().catch(() => {});
  }

  function startNameRename() {
    if (!showcase) {
      return;
    }

    setNameDraft(showcase.name);
    setNameError("");
    setRenamingName(true);
  }

  function cancelNameRename() {
    if (savingName) {
      return;
    }

    setRenamingName(false);
    setNameDraft(showcaseName);
    setNameError("");
    requestAnimationFrame(() => nameTitleButtonRef.current?.focus?.());
  }

  async function submitNameRename(event: FormEvent<HTMLFormElement>) {
    event?.preventDefault?.();

    if (!showcase || savingName) {
      return;
    }

    const trimmed = nameDraft.trim();

    if (!trimmed) {
      setNameError("A showcase name is required.");
      return;
    }

    if (trimmed === showcase.name) {
      cancelNameRename();
      return;
    }

    setSavingName(true);
    setNameError("");

    try {
      await renameShowcase(showcase.id, trimmed);
      setNameDraft(trimmed);
      setRenamingName(false);
      requestAnimationFrame(() => nameTitleButtonRef.current?.focus?.());
    } catch (error) {
      setNameError(errorText(error, "Could not rename the showcase."));
    } finally {
      setSavingName(false);
    }
  }

  function handleNameKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusCardAt(0);
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelNameRename();
    }
  }

  async function handleDelete() {
    if (!showcase || deleting) {
      return;
    }

    const confirmed = await confirm({
      body: "This removes the showcase and everything in it. The notes stay in their collections.",
      confirmLabel: "Delete",
      title: `Delete "${showcase.name}"?`,
    });

    if (!confirmed) {
      return;
    }

    setDeleting(true);

    try {
      const { nextShowcaseId } = await deleteShowcase(showcase.id);

      if (nextShowcaseId != null) {
        navigate(SHOWCASE_ROUTES.showcase(nextShowcaseId));
      } else {
        navigate(DEFAULT_DESTINATION);
      }
    } catch (error) {
      setNameError(errorText(error, "Could not delete the showcase."));
      setDeleting(false);
    }
  }

  // `createShowcaseNode` answers either `{ node }` (a single card) or
  // `{ nodes }` (a batch); the request's shape picks the branch, so narrow to
  // that envelope here.
  async function handleAddCategory(name: string) {
    const trimmed = String(name ?? "").trim();

    if (!trimmed) {
      throw new Error("Category name is required.");
    }

    const match = categories.find(
      (entry) => entry.name.toLowerCase() === trimmed.toLowerCase(),
    );
    const alreadyPlaced = nodes.some((entry) =>
      match
        ? entry.category_id === match.id
        : entry.node_type === "category" &&
          String(entry.name ?? "").toLowerCase() === trimmed.toLowerCase(),
    );

    if (alreadyPlaced) {
      throw new Error("This category is already in the showcase.");
    }

    const { node } = (await createShowcaseNode(showcaseId, {
      ...(match
        ? { type: "category", category_id: match.id }
        : { type: "category", name: trimmed }),
    })) as ShowcaseNodePayload;
    setNodes((current) => [...current, node]);
    setActionError("");

    await refreshCategoryPool();
    refreshShowcases?.().catch(() => {});
  }

  async function handleReorder(parentId: number | null, orderedIds: number[]) {
    const previous = nodesRef.current;

    setNodes((current) => reorderNodeTree(current, parentId, orderedIds));

    try {
      await reorderNodes(showcaseId, parentId, orderedIds);
      setActionError("");
    } catch (error) {
      setNodes(previous);
      reportActionError(error, "Could not reorder the items.");
    }
  }

  // Client-side mirror of the move endpoint's placement rules. It keeps an
  // impossible move from touching the canvas at all; the server stays the
  // authority for anything this cannot see.
  function movePlacementError(sourceId: number, parentId: number | null) {
    const source = findNodeById(nodesRef.current, sourceId);

    if (!source) {
      return "The card is no longer here.";
    }

    if (source.node_type === "category" && parentId != null) {
      return "A category placement stays at the top level.";
    }

    if (source.node_type !== "category" && parentId == null) {
      return "That card needs a category or grouping.";
    }

    if (parentId != null) {
      const parent = findNodeById(nodesRef.current, parentId);

      if (
        !parent ||
        (parent.node_type !== "grouping" && parent.node_type !== "category")
      ) {
        return "That level can't hold items.";
      }

      if (
        parent.id === sourceId ||
        findNodeIdPath(nodesRef.current, parent.id).includes(sourceId)
      ) {
        return "A grouping can't move inside itself.";
      }
    }

    return "";
  }

  // Reparent one card. The optimistic tree move lands first; a failed write
  // restores the previous tree so the canvas never claims an order the server
  // did not accept. `position` is the final zero-based sibling index.
  async function handleMoveNode(
    sourceId: number,
    parentId: number | null,
    position: number,
    { silent = false }: { silent?: boolean } = {},
  ) {
    const previous = nodesRef.current;
    const source = findNodeById(previous, sourceId);
    const destination =
      parentId == null ? null : findNodeById(previous, parentId);
    const placementError = movePlacementError(sourceId, parentId);

    if (!source) {
      return false;
    }

    if (placementError) {
      setActionError(placementError);
      setAnnouncement(`Move refused. ${placementError}`);
      toastHost?.current?.show(placementError, "danger");
      return false;
    }

    const previousParentId: number | null = findParentId(previous, sourceId);
    const previousSiblings: ShowcaseNode[] =
      previousParentId == null
        ? previous
        : (findNodeById(previous, previousParentId)?.children ?? []);
    const previousIndex = previousSiblings.findIndex(
      (node) => node.id === sourceId,
    );

    setNodes((current) => moveNodeTree(current, sourceId, parentId, position));

    try {
      await moveNode(sourceId, parentId, position);
      setActionError("");

      if (silent) {
        setAnnouncement("Move undone.");
        return true;
      }

      const message = `Moved “${showcaseNodeLabel(source)}” ${
        destination ? `into “${destination.name}”` : "to the top level"
      }.`;
      setAnnouncement(message);
      toastHost?.current?.show(message, "success", {
        label: "Undo",
        onClick: () => {
          handleMoveNode(sourceId, previousParentId, previousIndex, {
            silent: true,
          });
        },
      });

      if (parentId != null) {
        focusShowcaseControl(
          sectionRef,
          `[data-showcase-node-id="${parentId}"]`,
        );
      }

      return true;
    } catch (error) {
      setNodes(previous);
      reportActionError(error, "Could not move the item.");
      return false;
    }
  }

  // The ancestor rail's drop: append to the chosen level, which is the only
  // outdent gesture when the target level's cards are not on screen.
  function handleDropAtLevel(levelId: number | null) {
    if (dragState?.sourceId == null) {
      return;
    }

    const level =
      levelId == null ? null : findNodeById(nodesRef.current, levelId);
    const siblings =
      levelId == null ? nodesRef.current : (level?.children ?? []);
    const position = appendPositionFor(siblings, dragState.sourceId);
    const sourceId = dragState.sourceId;

    setDragState(null);
    handleMoveNode(sourceId, levelId, position);
  }

  // The menu's one-level step out. A card inside a grouping lands at the end
  // of its grandparent (the grouping's category, or the grouping above it);
  // categories and cards already on a level have nothing to step out of, so
  // their menu never offers it.
  function handleMoveOut(node: ShowcaseNode) {
    const current = nodesRef.current;
    const parentId: number | null = findParentId(current, node.id);

    if (parentId == null) {
      return;
    }

    const parent = findNodeById(current, parentId);

    if (!parent || parent.node_type !== "grouping") {
      return;
    }

    const destinationId: number | null = findParentId(current, parentId);

    if (destinationId == null) {
      return;
    }

    const destination = findNodeById(current, destinationId);
    const position = appendPositionFor(
      destination?.children ?? [],
      node.id,
    );

    handleMoveNode(node.id, destinationId, position);
  }

  function dragOutcomeLabel(state: DragState | null) {
    if (!state) {
      return "";
    }

    const source = findNodeById(nodes, state.sourceId);
    const sourceName = showcaseNodeLabel(source);

    if (state.springId != null) {
      return `Hold to open “${showcaseNodeLabel(findNodeById(nodes, state.springId))}” · release appends`;
    }

    if (state.drawerTarget) {
      const group = findNodeById(nodes, state.drawerId);

      if (state.drawerTarget.placement === "into") {
        return `Into “${showcaseNodeLabel(findNodeById(nodes, state.drawerTarget.parentId))}” · end`;
      }

      return `Inside “${showcaseNodeLabel(group)}” · ${
        state.drawerTarget.placement === "after" ? "after" : "before"
      } “${showcaseNodeLabel(findNodeById(nodes, state.drawerTarget.childId))}”`;
    }

    if (state.drawerId != null && state.target == null) {
      return `Inside “${showcaseNodeLabel(findNodeById(nodes, state.drawerId))}” · between rows to place precisely`;
    }

    if (state.target?.placement === "into") {
      return `Into “${showcaseNodeLabel(findNodeById(nodes, state.target.nodeId))}” · end`;
    }

    if (state.target) {
      return `${
        state.target.placement === "after" ? "After" : "Before"
      } “${showcaseNodeLabel(findNodeById(nodes, state.target.nodeId))}”`;
    }

    return `Moving “${sourceName}” · edges reorder, middle nests`;
  }

  function openAdd(
    parent: ShowcaseNode | null,
    afterId: number | null = null,
    mode: AddMode = "notes",
  ) {
    if (!parent) {
      return;
    }

    setAddTarget({ parent, afterId, mode });
  }

  // The write is already committed; a lagging pool must not read as a failure.
  async function refreshCategoryPool() {
    try {
      const pool = await getCategories();
      setCategories(pool.categories ?? []);
    } catch {
      // The canvas keeps its current suggestions.
    }
  }

  // An unused pool label can be deleted straight from the suggestion list; the
  // dialog keeps itself open and the row disappears once the write lands.
  async function handleDeleteSuggestion(category: Category) {
    await deleteCategory(category.id);
    setCategories((current) =>
      current.filter((entry) => entry.id !== category.id),
    );
  }

  function openAddCategory() {
    setNameDialog({
      kind: "add-category",
      title: "New category",
      subtitle:
        "Reuse a category from the pool or type a new name; Add category places it in the showcase.",
      label: "Category name",
      initialValue: "",
      submitLabel: "Add category",
      suggestionsLabel: "Category suggestions",
      onDeleteSuggestion: handleDeleteSuggestion,
    });
  }

  // The item menu's three "add … after" actions share this: one dialog, each
  // on its own tab, anchored after the item the menu was opened from.
  const addAfter =
    (mode: AddMode) =>
    (parent: ShowcaseNode | null, node?: ShowcaseNode | null) =>
      openAdd(parent, node?.id ?? null, mode);

  async function handleAddNotes(noteIds: number[], allNotes: Note[]) {
    if (!addTarget?.parent?.id) {
      throw new Error("Notes need a category or grouping.");
    }

    const byId = new Map((allNotes ?? []).map((note) => [note.id, note]));
    const orderedIds = (noteIds ?? []).filter((noteId) =>
      Number.isInteger(noteId) && byId.has(noteId),
    );

    if (!orderedIds.length) {
      return;
    }

    try {
      const result = (await createShowcaseNode(showcaseId, {
        type: "notes",
        parent_id: addTarget.parent.id,
        note_ids: orderedIds,
      })) as ShowcaseNodesPayload;
      await placeCreated(addTarget.parent.id, addTarget.afterId, result.nodes ?? []);
      setActionError("");
    } catch (error) {
      reportActionError(error, "Could not add the notes.");
      throw error;
    }
  }

  async function handleAddShells(entries: CatalogEntry[]) {
    if (!addTarget?.parent?.id) {
      throw new Error("A placeholder needs a category or grouping.");
    }

    const created: ShowcaseNode[] = [];

    try {
      for (const entry of entries ?? []) {
        const { node } = (await createCatalogEntry(showcaseId, {
          parentId: addTarget.parent.id,
          entry,
        })) as ShowcaseNodePayload;
        created.push(node);
      }

      await placeCreated(addTarget.parent.id, addTarget.afterId, created);
      setActionError("");
    } catch (error) {
      reportActionError(error, "Could not add the placeholders.");
      throw error;
    }
  }

  async function handleAddGrouping(name: string) {
    if (!addTarget?.parent?.id) {
      throw new Error("A grouping needs a category or grouping.");
    }

    const { node } = (await createShowcaseNode(showcaseId, {
      type: "grouping",
      parent_id: addTarget.parent.id,
      name,
    })) as ShowcaseNodePayload;
    await placeCreated(addTarget.parent.id, addTarget.afterId, [node]);
    setActionError("");
  }

  async function submitNameDialog(trimmed: string) {
    if (!nameDialog) {
      return;
    }

    if (nameDialog.kind === "add-category") {
      await handleAddCategory(trimmed);
      return;
    }

    const target = findNodeById(nodesRef.current, nameDialog.node.id);

    if (!target || trimmed === target.name) {
      return;
    }

    // The dialog owns the error line for a failed rename; adding a banner or
    // toast here would show the same message twice.
    const { node } = await updateNode(target.id, { name: trimmed });
    replaceServerNode(node);
    setActionError("");

    if (target.node_type === "category") {
      // The rename is already committed; a lagging pool must not read as one.
      await refreshCategoryPool();
      refreshShowcases?.().catch(() => {});
    }
  }

  function openRename(node: ShowcaseNode) {
    const isCategory = node.node_type === "category";
    setNameDialog({
      kind: "rename",
      node,
      title: `Rename ${isCategory ? "category" : "grouping"}`,
      subtitle: isCategory
        ? "Pick a category from the pool or type a new name. Only this showcase changes."
        : "The new name is saved immediately.",
      label: "Name",
      initialValue: node.name ?? "",
      submitLabel: "Save name",
      suggestionsLabel: isCategory ? "Category suggestions" : undefined,
    });
  }

  function openDuplicate(node: ShowcaseNode) {
    duplicateReturnNodeIdRef.current = node.id;
    setDuplicateSourceId(node.id);
  }

  function closeDuplicate() {
    setDuplicateSourceId(null);
  }

  async function handleDuplicateNode(
    targetShowcaseId: number,
    parentId?: number | null,
  ) {
    const source =
      duplicateSourceId == null
        ? null
        : findNodeById(nodesRef.current, duplicateSourceId);

    if (!source) {
      throw new Error("This item is no longer on the canvas.");
    }

    const target = showcases.find((entry) => entry.id === targetShowcaseId);

    // The copy lives in the target: the source canvas stays exactly as it is.
    // `parentId` is undefined for a Category, and the client omits it there.
    const { node } = await duplicateNode(
      source.id,
      targetShowcaseId,
      parentId,
    );
    setActionError("");
    toastHost?.current?.show(
      `Duplicated ${node?.name ?? source.name} to ${target?.name ?? "showcase"}`,
      "success",
    );

    // Only a Category copy touches the shared pool.
    if (source.node_type === "category") {
      await refreshCategoryPool();
    }
    refreshShowcases?.().catch(() => {});
  }

  async function handleMoveCategory(node: ShowcaseNode, direction: number) {
    const ids = nodesRef.current.map((entry) => entry.id);
    const index = ids.indexOf(node.id);
    const nextIndex = index + direction;

    if (index < 0 || nextIndex < 0 || nextIndex >= ids.length) {
      return;
    }

    [ids[index], ids[nextIndex]] = [ids[nextIndex], ids[index]];
    await handleReorder(null, ids);
  }

  async function handleRemove(node: ShowcaseNode | null) {
    if (!node) {
      return;
    }

    const label =
      node.node_type === "grouping"
        ? node.name
        : node.node_type === "category"
          ? node.name
          : node.node_type === "note"
            ? noteNodeLabel(node)
            : catalogEntryIdentity(node.entry);
    const confirmed = await confirm({
      title: `Remove “${label}” from this showcase?`,
      body:
        node.node_type === "grouping"
          ? "The grouping and everything inside it leave this showcase. The notes stay in their collections."
          : "The card leaves this showcase. The note stays in its collection.",
      confirmLabel: "Remove",
      cancelLabel: "Keep",
    });

    if (!confirmed) {
      return;
    }

    const parentId: number | null = findParentId(nodesRef.current, node.id);

    try {
      await deleteNode(node.id);
      setNodes((current) => removeNodeTree(current, node.id));
      setActionError("");
      refreshShowcases?.().catch(() => {});

      const onCurrentPath = urlDrillIds.includes(node.id);

      if (onCurrentPath) {
        navigate({ search: showcaseNodeSearch(parentId) });
      }
    } catch (error) {
      reportActionError(error, "Could not remove the item.");
    }
  }

  async function handleSetCover(noteNode: ShowcaseNode) {
    if (!displayNode || displayNode.node_type !== "grouping") {
      return;
    }

    const coverNoteId = noteNode.note_id ?? noteNode.note?.id ?? null;

    try {
      const { node } = await updateNode(displayNode.id, {
        cover_note_id: coverNoteId,
      });
      replaceServerNode(node);
      setActionError("");
    } catch (error) {
      reportActionError(error, "Could not set the cover.");
    }
  }

  async function handleClearCover(groupingNode: ShowcaseNode) {
    try {
      const { node } = await updateNode(groupingNode.id, {
        cover_note_id: null,
      });
      replaceServerNode(node);
      setActionError("");
    } catch (error) {
      reportActionError(error, "Could not clear the cover.");
    }
  }

  async function handleEditShell(entries: CatalogEntry[]) {
    const target = editShellId == null ? null : findNodeById(nodesRef.current, editShellId);

    if (!target) {
      return;
    }

    try {
      const { node } = await updateCatalogEntry(
        target.id,
        entries[0] ?? {},
      );
      replaceServerNode(node);
      setActionError("");
    } catch (error) {
      reportActionError(error, "Could not save the placeholder.");
      throw error;
    }
  }

  // A shell converts to a note; a note card swaps the note it presents. Both
  // keep the node's id, parent, and position. A write that answers 200 without
  // converting the node is not a success: adopt the server's tree so the canvas
  // shows what the server actually holds before the mismatch is reported.
  async function swapNodeNote(
    nodeId: number,
    noteId: number,
    { fromShell = false }: { fromShell?: boolean } = {},
  ) {
    const { node } = fromShell
      ? await replaceCatalogEntryWithNote(nodeId, noteId)
      : await updateNode(nodeId, { note_id: noteId });
    let replaced =
      node?.node_type === "note" && node.note_id === noteId ? node : null;

    if (!replaced) {
      const tree = await getShowcaseTree(showcaseId).catch(() => null);

      if (tree) {
        setNodes(tree.nodes ?? []);
        replaced = findNodeById(tree.nodes ?? [], nodeId);
      }
    }

    if (!replaced || replaced.node_type !== "note" || replaced.note_id !== noteId) {
      throw new Error(
        fromShell
          ? "The placeholder was not replaced."
          : "The note was not replaced.",
      );
    }

    replaceServerNode(replaced);
    return replaced;
  }

  async function handleReplaceNode(noteIds: number[]) {
    const target =
      replaceNodeId == null ? null : findNodeById(nodesRef.current, replaceNodeId);
    const noteId = noteIds?.[0];

    if (!target || noteId == null) {
      return;
    }

    const wasShell = isCatalogEntry(target);

    try {
      await swapNodeNote(target.id, noteId, { fromShell: wasShell });
      setReplaceNodeId(null);
      setActionError("");
      refreshShowcases?.().catch(() => {});
      toastHost?.current?.show(
        wasShell ? "Placeholder replaced with a note." : "Note replaced.",
        "success",
      );
    } catch (error) {
      reportActionError(
        error,
        wasShell ? "Could not replace the shell." : "Could not replace the note.",
      );
      throw error;
    }
  }

  // ── Catalog checklist writes ─────────────────────────────────────────────
  function noteOwnershipPayload(note: Note, owned: boolean): NoteInput {
    return {
      catalog_number: note.catalog_number ?? "",
      denomination: note.denomination ?? "",
      grading_company: note.grading_company ?? "",
      grade: note.grade ?? "",
      issue_date: note.issue_date ?? "",
      notes: note.notes ?? "",
      owned,
      scraped_data: note.scraped_data ?? null,
      serial: note.serial ?? "",
      tags: (Array.isArray(note.tags) ? note.tags : [])
        .map((tag) => (typeof tag === "string" ? tag : tag?.name))
        .filter(Boolean),
      url: note.url ?? "",
      watermark: note.watermark ?? "",
    };
  }

  async function applyNoteOwnership(
    note: Note,
    owned: boolean,
    {
      nodeId = null,
      announce = true,
    }: { nodeId?: number | null; announce?: boolean } = {},
  ) {
    const previous = noteOwnedInTree(nodes, note.id) ?? note.owned;
    const targetNodeId: number | null =
      nodeId ?? findNodeIdForNote(nodes, note.id);
    const label = showcaseNoteDisplayParts(note).join(" · ") || "Note";

    setNodes((current) => setNoteOwned(current, note.id, owned));
    ownershipFocusRef.current = {
      nodeId: targetNodeId,
      role: owned ? "check" : "ownership",
    };

    try {
      await updateNote(
        note.id,
        noteOwnershipPayload(note, owned),
        note.collection_id,
      );
      refreshShowcases?.().catch(() => {});

      if (!announce) {
        return;
      }

      toastHost?.current?.show(
        `${label} marked ${owned ? "owned" : "not owned"}`,
        "success",
        {
          label: "Undo",
          onClick: () => {
            applyNoteOwnership(note, previous, {
              announce: false,
              nodeId: targetNodeId,
            });
          },
        },
      );
    } catch (error) {
      setNodes((current) => setNoteOwned(current, note.id, previous));
      toastHost?.current?.show(
        errorText(error, "Could not update ownership."),
        "danger",
      );
    }
  }

  function handleOwnershipToggle(
    note: Note | null,
    owned: boolean,
    nodeId: number | null = null,
  ) {
    if (note) {
      applyNoteOwnership(note, owned, { nodeId });
    }
  }

  // ── Note editor ───────────────────────────────────────────────────────────
  // Editing a note changes its own record, not the Showcase structure: the
  // canvas stays as it is and the shared editor opens over it. Saving refetches
  // the tree so every card and slide shows the new record.
  function navigateNoteEditor(
    noteId: number | null,
    { replace = false }: { replace?: boolean } = {},
  ) {
    const hash = noteId == null ? "" : noteEditorHash(noteId);
    navigate(showcaseLocation(location, { hash }), { replace });
  }

  function openNoteEditor(note: Note | null, nodeId: number | null = null) {
    if (!note?.id) {
      return;
    }

    noteEditorReturnNodeIdRef.current = nodeId;
    navigateNoteEditor(note.id);
  }

  function closeNoteEditor() {
    navigateNoteEditor(null, { replace: true });
  }

  // Closing discards the form, so an edited Note asks first, with Keep editing
  // as the safe default, exactly like the Table screen's editor overlay.
  function guardNoteEditorExit(action: () => void) {
    if (confirmOpen) {
      return;
    }

    if (!noteEditorDirtyRef.current) {
      action();
      return;
    }

    confirm({
      title: "Discard changes?",
      body: "Your changes will be lost.",
      cancelLabel: "Keep editing",
      confirmLabel: "Discard",
    }).then((confirmed: boolean) => {
      if (confirmed) {
        action();
      }
    });
  }

  async function handleNoteSaved(
    _savedNote: Note,
    _reorderedNotes: Note[] | null,
    _collection: Collection | null | undefined,
    intent = "return",
  ) {
    // Save and stay keeps the editor open on the saved Note, matching the
    // Table screen; the form's own live region reports that save. Only a
    // return closes the overlay and adds the toast.
    if (intent !== "stay") {
      closeNoteEditor();
      toastHost?.current?.show("Note saved", "success");
    }

    try {
      const tree = await getShowcaseTree(showcaseId);
      setNodes(tree.nodes ?? []);
    } catch (error) {
      reportActionError(error, "Could not refresh the showcase.");
    }

    // A save can change what the showcase list row counts: a catalog showcase
    // prints owned over total entries, so toggling a note's ownership here has
    // to reach the rail's badge as well as the canvas. The tree above repaints
    // the cards; this keeps the collapsed row in step with them.
    refreshShowcases?.().catch(() => {});
  }

  // Closing returns focus to the card the menu belonged to, so the canvas
  // picks up where the collector left it. Opening from a `#edit/<noteId>` URL
  // has no menu hand-off, so the tree-resolved card fills the gap.
  useEffect(() => {
    if (editingNote != null) {
      noteEditorReturnNodeIdRef.current ??= editingNote.nodeId;
      return;
    }

    const nodeId = noteEditorReturnNodeIdRef.current;

    if (nodeId == null) {
      return;
    }

    noteEditorReturnNodeIdRef.current = null;
    const cardSelector = `.showcase-card[data-showcase-node-id="${nodeId}"]`;
    const selector = sectionRef.current?.querySelector(cardSelector)
      ? cardSelector
      : SHOWCASE_CARD_SELECTOR;
    focusShowcaseControl(sectionRef, selector);
  }, [editingNote]);

  // A `#edit/<noteId>` whose Note is not in this Showcase (deleted, or a stale
  // bookmark) falls back to the canvas, matching a `?node=` that no longer
  // resolves.
  useEffect(() => {
    if (loading || loadError || editingNoteId == null || editingNote != null) {
      return;
    }

    navigate(showcaseLocation(location, { hash: "" }), { replace: true });
  }, [
    editingNote,
    editingNoteId,
    loading,
    loadError,
    location,
    navigate,
  ]);

  // Escape belongs to the editor while it is open: a focused field gets the
  // first press (blur keeps the collector in the editor), and a second press
  // asks to discard or closes an untouched form.
  useEffect(() => {
    if (editingNote == null) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || confirmOpen) {
        return;
      }

      const activeElement = document.activeElement;

      if (
        activeElement instanceof HTMLElement &&
        isEditableElement(activeElement) &&
        noteEditorOverlayRef.current?.contains(activeElement)
      ) {
        activeElement.blur();
        return;
      }

      guardNoteEditorExit(closeNoteEditor);
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmOpen, editingNote]);

  // ── Preview and presentation ─────────────────────────────────────────────
  const entryNode = new URLSearchParams(location.search).get("node");
  const urlDrillIds: number[] = entryNode
    ? findNodeIdPath(nodes, Number(entryNode))
    : [];
  const currentPath: ShowcaseNode[] = findNodePath(nodes, urlDrillIds);
  const currentNode: ShowcaseNode | null = currentPath.length
    ? currentPath[currentPath.length - 1]
    : null;
  // The view toolbar belongs to every Showcase, and every note leaf reads as a
  // catalog card, whether or not the tree has placeholders. Note leaves carry an
  // owned flag too, so the filters, meter, and Complete chip read the same
  // states either way.
  const showViewToolbar = !loadError;
  const displayNode =
    currentNode?.node_type === "category" ? null : currentNode;
  const displayPath: ShowcaseNode[] = displayNode ? currentPath : [];
  const displayChildren: ShowcaseNode[] = displayNode
    ? (displayNode.children ?? [])
    : nodes;
  const filterActive = cardFilter !== "all";
  const filteredDisplayChildren: ShowcaseNode[] = filterActive
    ? filterCatalogTree(displayChildren, cardFilter)
    : displayChildren;
  const isRootExpanded = displayNode == null;
  // An empty Showcase already has its own invitation; a filter on it must not
  // stack a second empty box on top.
  const filterEmpty =
    filterActive &&
    filteredDisplayChildren.length === 0 &&
    displayChildren.length > 0;
  const activeFilter =
    CARD_FILTERS.find((filter) => filter.value === cardFilter) ??
    CARD_FILTERS[0];
  const filterEmptyText = activeFilter.emptyText;
  // One slide per owned card: a catalog entry uses its primary, a note leaf
  // its own Note. Seen and unseen cards are skipped. A presentation-only
  // Showcase reads note leaves through the same owned flag.
  const presentationNotes = useMemo<PresentationNote[]>(
    () => catalogPresentationNotes(nodes),
    [nodes],
  );
  const slideshowReady = presentationNotes.length > 0;
  const slideshowTitle = slideshowReady
    ? "Show the notes you own as a slideshow"
    : "Add an owned note to start a slideshow";
  // The chips and the meter describe the level on screen, never the whole
  // Showcase: drilled into a Grouping, "All 3" has to agree with the three
  // cards beneath it. At the root the two readings are the same.
  const levelTotals = catalogCounts(displayChildren);
  // The meter keeps its slot even when the level is empty, so the toolbar's
  // trailing cluster never slides left. A zero-range bar is decoration, not a
  // progressbar.
  const meterAria: MeterAria =
    levelTotals.total > 0
      ? {
          "aria-label": "Owned cards",
          "aria-valuemax": levelTotals.total,
          "aria-valuemin": 0,
          "aria-valuenow": levelTotals.owned,
          "aria-valuetext": `${levelTotals.owned} of ${levelTotals.total} owned`,
          role: "progressbar",
        }
      : { "aria-hidden": "true" };

  const previewParamRaw = new URLSearchParams(location.search).get("preview");
  const previewRequest = previewParamRaw
    ? parseShowcasePreviewParam(previewParamRaw)
    : null;
  const previewItems = useMemo<ShowcasePreviewItem[]>(
    () => getShowcasePreviewItems(nodes),
    [nodes],
  );
  const previewIndex: number = previewRequest
    ? findShowcasePreviewIndex(
        previewItems,
        previewRequest.nodeId,
        previewRequest.kind,
      )
    : -1;
  const previewOpen = previewRequest != null && previewIndex >= 0;
  const activePreviewItem: ShowcasePreviewItem | null = previewOpen
    ? (previewItems[previewIndex] ?? null)
    : null;
  const neighbouringPreviewImages: string[] = useMemo(
    () =>
      previewOpen ? neighbouringImageSources(previewItems, previewIndex) : [],
    [previewIndex, previewItems, previewOpen],
  );
  useImagePreload(neighbouringPreviewImages, { delay: 120 });
  const restorePreviewFocusNodeIdRef = useRef<number | null>(null);
  const wasPreviewOpenRef = useRef(false);

  function openShowcasePreview(node: ShowcaseNode | null, kind: PreviewKind) {
    if (node?.node_type !== "note") {
      return;
    }

    const nodeItems = previewItems.filter((item) => item.nodeId === node.id);

    if (!nodeItems.length) {
      return;
    }

    const item = nodeItems.find((entry) => entry.kind === kind) ?? nodeItems[0];
    restorePreviewFocusNodeIdRef.current = node.id;
    const nodeRaw = new URLSearchParams(location.search).get("node");
    navigate({
      search: buildShowcasePreviewSearch({
        node: nodeRaw,
        previewKind: item.kind,
        previewNodeId: item.nodeId,
      }),
    });
  }

  function replaceShowcasePreview(item: ShowcasePreviewItem) {
    const levelId = getShowcasePreviewContainingLevelId(nodes, item.nodeId);
    restorePreviewFocusNodeIdRef.current = item.nodeId;
    navigate(
      {
        search: buildShowcasePreviewSearch({
          node: levelId,
          previewKind: item.kind,
          previewNodeId: item.nodeId,
        }),
      },
      { replace: true },
    );
  }

  function moveShowcasePreview(offset: number) {
    if (!previewOpen || previewItems.length === 0) {
      return;
    }

    const next =
      previewItems[
        (previewIndex + offset + previewItems.length) % previewItems.length
      ];

    if (next) {
      replaceShowcasePreview(next);
    }
  }

  function selectShowcaseSide(kind: string) {
    if (!activePreviewItem) {
      return;
    }

    const target = previewItems.find(
      (item) => item.nodeId === activePreviewItem.nodeId && item.kind === kind,
    );

    if (target) {
      replaceShowcasePreview(target);
    }
  }

  function jumpShowcasePreview(position: number) {
    const target = previewItems[position - 1];

    if (target) {
      replaceShowcasePreview(target);
      return true;
    }

    return false;
  }

  function startShowcasePreview() {
    const first = previewItems[0];

    if (first && previewIndex !== 0) {
      replaceShowcasePreview(first);
      return true;
    }

    return false;
  }

  function endShowcasePreview() {
    const last = previewItems[previewItems.length - 1];

    if (last && previewIndex !== previewItems.length - 1) {
      replaceShowcasePreview(last);
      return true;
    }

    return false;
  }

  function closeShowcasePreview() {
    const params = new URLSearchParams(location.search);
    const nodeRaw = params.get("node");
    const nodeResolves =
      nodeRaw == null || findNodeIdPath(nodes, Number(nodeRaw)).length > 0;

    if (nodeResolves) {
      params.delete("preview");
      const text = params.toString();
      navigate({ search: text ? `?${text}` : "" }, { replace: true });
      return;
    }

    const levelId =
      activePreviewItem != null
        ? getShowcasePreviewContainingLevelId(nodes, activePreviewItem.nodeId)
        : null;
    navigate({ search: showcaseNodeSearch(levelId) }, { replace: true });
  }

  useEffect(() => {
    if (loading || previewParamRaw == null || previewOpen) {
      return;
    }

    if (previewRequest == null || previewIndex < 0) {
      const params = new URLSearchParams(location.search);
      params.delete("preview");
      const text = params.toString();
      navigate(showcaseLocation(location, { search: text ? `?${text}` : "" }), {
        replace: true,
      });
    }
  }, [
    loading,
    location,
    navigate,
    previewIndex,
    previewOpen,
    previewParamRaw,
    previewRequest,
  ]);

  useEffect(() => {
    if (wasPreviewOpenRef.current && !previewOpen) {
      const nodeId = restorePreviewFocusNodeIdRef.current;
      restorePreviewFocusNodeIdRef.current = null;

      if (nodeId != null && siblingTrayNodeId != null) {
        // The current Note's photo in the tray opened this preview, so the
        // popover returns focus there, not to the card behind the tray.
        requestAnimationFrame(() => {
          sectionRef.current
            ?.querySelector<HTMLElement>(".showcase-tray-current-photo")
            ?.focus?.();
        });
      } else if (nodeId != null) {
        focusShowcaseControl(
          sectionRef,
          `.showcase-card[data-showcase-node-id="${nodeId}"]`,
        );
      }
    }

    wasPreviewOpenRef.current = previewOpen;
  }, [previewOpen, siblingTrayNodeId]);

  // A `?node=` that no longer resolves falls back to the root.
  useEffect(() => {
    if (loading || !entryNode) {
      return;
    }

    if (findNodeIdPath(nodes, Number(entryNode)).length === 0) {
      const params = new URLSearchParams(location.search);
      params.delete("node");
      const text = params.toString();
      navigate(showcaseLocation(location, { search: text ? `?${text}` : "" }), {
        replace: true,
      });
    }
  }, [entryNode, loading, location, navigate, nodes]);

  // The live region counts the same cards the filter chips count, so one
  // screen never uses two units for the same list.
  const announcedCount = filterActive
    ? catalogCounts(filteredDisplayChildren).total
    : levelTotals.total;

  useEffect(() => {
    if (loading) {
      return;
    }

    const name = displayNode ? displayNode.name : showcaseName;
    const noun = announcedCount === 1 ? "card" : "cards";
    // A filter change re-announces on purpose: the count is the answer to the
    // filter, so the live region names the filter it counted.
    const filterSuffix =
      cardFilter !== "all"
        ? `, ${activeFilter.label.toLowerCase()} filter`
        : "";

    setAnnouncement(
      `${name}, ${announcedCount} ${noun}${filterSuffix}`,
    );
  }, [
    activeFilter,
    announcedCount,
    cardFilter,
    displayNode,
    loading,
    showcaseName,
  ]);

  function openNode(node: ShowcaseNode | null) {
    if (!node || node.node_type === "category") {
      return;
    }

    restoreFocusNodeIdRef.current = node.id;
    navigate({ search: showcaseNodeSearch(node.id) });
  }

  function navigateTo(targetIndex: number) {
    restoreFocusNodeIdRef.current = displayNode?.id ?? null;
    const rawTargetId =
      targetIndex < 0 ? null : (urlDrillIds[targetIndex] ?? null);
    const target =
      rawTargetId == null ? null : findNodeById(nodes, rawTargetId);
    const targetId = target?.node_type === "category" ? null : rawTargetId;
    navigate({ search: showcaseNodeSearch(targetId) });
  }

  function openPresentation(nodeId: number | null = null) {
    if (!presentationNotes.length) {
      return;
    }

    const index =
      nodeId == null
        ? 0
        : presentationNotes.findIndex((item) => item.nodeId === nodeId);
    const resolved = index >= 0 ? index : 0;

    presentReturnNodeIdRef.current = presentationNotes[resolved]?.nodeId ?? null;
    setPresentIndex(resolved);
  }

  function closePresentation() {
    setPresentIndex(null);
  }

  useEffect(() => {
    if (presentIndex != null) {
      return;
    }

    const nodeId = presentReturnNodeIdRef.current;

    if (nodeId == null) {
      return;
    }

    presentReturnNodeIdRef.current = null;
    focusShowcaseControl(
      sectionRef,
      `.showcase-card[data-showcase-node-id="${nodeId}"]`,
    );
  }, [presentIndex]);

  useEffect(() => {
    const target = ownershipFocusRef.current;

    if (!target || target.nodeId == null || loading) {
      return;
    }

    ownershipFocusRef.current = null;
    const targetSelector =
      `.showcase-catalog-cell[data-showcase-node-id="${target.nodeId}"] ` +
      `[data-showcase-focus="${target.role}"]`;
    const selector = sectionRef.current?.querySelector(targetSelector)
      ? targetSelector
      : `[data-showcase-filter="${cardFilter}"]`;
    focusShowcaseControl(sectionRef, selector);
  }, [cardFilter, loading, nodes]);

  // ── Keyboard navigation ─────────────────────────────────────────────────
  const drillDepth = urlDrillIds.length;

  function showcaseCardElements(): HTMLElement[] {
    const root = sectionRef.current;

    if (!root) {
      return [];
    }

    return Array.from(
      root.querySelectorAll<HTMLElement>(SHOWCASE_CARD_SELECTOR),
    );
  }

  function focusedShowcaseCard(): HTMLElement | null {
    const active = document.activeElement;

    if (!(active instanceof Element) || !sectionRef.current?.contains(active)) {
      return null;
    }

    return (
      active.closest<HTMLElement>(SHOWCASE_CARD_SELECTOR) ??
      active
        .closest<HTMLElement>(".showcase-reorder-cell, .showcase-cell")
        ?.querySelector<HTMLElement>(".showcase-card") ??
      null
    );
  }

  function moveCardFocus(offset: number) {
    const cards = showcaseCardElements();

    if (!cards.length) {
      return;
    }

    const current = focusedShowcaseCard();
    const currentIndex = current ? cards.indexOf(current) : -1;
    const baseIndex = currentIndex >= 0 ? currentIndex : offset > 0 ? -1 : 0;
    const nextIndex = Math.min(
      Math.max(baseIndex + offset, 0),
      cards.length - 1,
    );

    cards[nextIndex]?.focus();
  }

  function focusCardAt(index: number) {
    const cards = showcaseCardElements();

    if (!cards.length) {
      return;
    }

    const clamped = Math.min(Math.max(index, 0), cards.length - 1);
    cards[clamped]?.focus();
  }

  function cardPageStep(cards: HTMLElement[]) {
    if (cards.length < 2) {
      return 1;
    }

    const rects = cards.map((card) => card.getBoundingClientRect());
    const firstTop = rects[0].top;
    const columns =
      rects.filter((rect) => Math.abs(rect.top - firstTop) < 1).length || 1;
    const tops = Array.from(
      new Set(rects.map((rect) => Math.round(rect.top))),
    ).sort((a, b) => a - b);
    const pitch = tops.length > 1 ? tops[1] - tops[0] : rects[0].height;
    const viewport = window.innerHeight || 0;
    const rowsPerPage =
      pitch > 0 && viewport > 0 ? Math.max(1, Math.floor(viewport / pitch)) : 1;

    return Math.max(1, rowsPerPage * columns);
  }

  function pageCardFocus(direction: number) {
    const cards = showcaseCardElements();

    if (!cards.length) {
      return;
    }

    const current = focusedShowcaseCard();
    const currentIndex = current ? cards.indexOf(current) : -1;
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;

    focusCardAt(baseIndex + direction * cardPageStep(cards));
  }

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (
        showShortcutsHelp ||
        addTarget != null ||
        replaceNodeId != null ||
        nameDialog != null ||
        editShellId != null ||
        editingNote != null ||
        siblingTrayNodeId != null ||
        confirmOpen ||
        presentIndex != null
      ) {
        return;
      }

      if (previewOpen) {
        return;
      }

      if (isEditableElement(event.target)) {
        return;
      }

      if (
        event.target instanceof Element &&
        event.target.closest("#app-sidebar")
      ) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        setShowShortcutsHelp(true);
        return;
      }

      const down = event.key === "ArrowDown" || event.key === "j";
      const up = event.key === "ArrowUp" || event.key === "k";
      const next = event.key === "ArrowRight" || event.key === "l";
      const previous = event.key === "ArrowLeft" || event.key === "h";

      if (down || next) {
        event.preventDefault();
        moveCardFocus(1);
        return;
      }

      if (up || previous) {
        event.preventDefault();
        moveCardFocus(-1);
        return;
      }

      if (event.key === "Home") {
        event.preventDefault();
        focusCardAt(0);
        return;
      }

      if (event.key === "End") {
        event.preventDefault();
        focusCardAt(showcaseCardElements().length - 1);
        return;
      }

      if (event.key === "PageDown" || event.key === "PageUp") {
        event.preventDefault();
        pageCardFocus(event.key === "PageDown" ? 1 : -1);
        return;
      }

      if (event.key === "a") {
        const card = focusedShowcaseCard();
        const nodeId =
          card?.dataset?.showcaseNodeId != null
            ? Number(card.dataset.showcaseNodeId)
            : null;
        const node = Number.isInteger(nodeId)
          ? findNodeById(nodesRef.current, nodeId)
          : null;
        const parentId = node ? findParentId(nodesRef.current, node.id) : null;
        const parent =
          parentId == null ? null : findNodeById(nodesRef.current, parentId);

        if (node && parent) {
          event.preventDefault();
          openAdd(parent, node.id, "notes");
        }

        return;
      }

      if (event.key === "Escape") {
        const card = focusedShowcaseCard();

        if (card) {
          event.preventDefault();

          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }

          return;
        }

        if (drillDepth > 0) {
          event.preventDefault();
          navigateTo(drillDepth - 2);
        }
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    addTarget,
    cardFilter,
    confirmOpen,
    displayNode,
    drillDepth,
    editShellId,
    editingNote,
    nameDialog,
    presentIndex,
    previewOpen,
    replaceNodeId,
    showShortcutsHelp,
    siblingTrayNodeId,
  ]);

  const drillKey = urlDrillIds.join("/");

  useEffect(() => {
    if (loading) {
      return;
    }

    const nodeId = restoreFocusNodeIdRef.current;

    if (nodeId == null) {
      return;
    }

    restoreFocusNodeIdRef.current = null;

    const card = sectionRef.current?.querySelector<HTMLElement>(
      `.showcase-card[data-showcase-node-id="${nodeId}"]`,
    );

    card?.focus();
  }, [drillKey, loading]);

  // Closing the duplicate dialog returns focus to the menu trigger that opened
  // it, so keyboard flow is not lost with the overlay.
  useEffect(() => {
    if (duplicateSourceId != null) {
      return;
    }

    const nodeId = duplicateReturnNodeIdRef.current;

    if (nodeId == null) {
      return;
    }

    duplicateReturnNodeIdRef.current = null;

    const card = sectionRef.current?.querySelector<HTMLElement>(
      `.showcase-card[data-showcase-node-id="${nodeId}"]`,
    );
    // The menu trigger is the card's sibling, not a descendant.
    const trigger =
      card?.parentElement?.querySelector<HTMLElement>(
        ".showcase-item-menu-trigger",
      );

    (trigger ?? card)?.focus();
  }, [duplicateSourceId]);

  // Closing the tray returns focus to the chip that opened it. After a
  // replacement the chip is still there (the old Note became a sibling), but a
  // count that dropped to zero falls back to the card itself. Browse all notes
  // clears the return id so the picker keeps focus.
  useEffect(() => {
    if (siblingTrayNodeId != null) {
      return;
    }

    const nodeId = siblingTrayReturnNodeIdRef.current;

    if (nodeId == null) {
      return;
    }

    siblingTrayReturnNodeIdRef.current = null;
    requestAnimationFrame(() => {
      const cell = sectionRef.current?.querySelector<HTMLElement>(
        `.showcase-catalog-cell[data-showcase-node-id="${nodeId}"]`,
      );
      (
        cell?.querySelector<HTMLElement>('[data-showcase-focus="siblings"]') ??
        cell?.querySelector<HTMLElement>(".showcase-card")
      )?.focus?.();
    });
  }, [siblingTrayNodeId]);

  const replaceNode =
    replaceNodeId == null ? null : findNodeById(nodes, replaceNodeId);
  const siblingTrayNode =
    siblingTrayNodeId == null ? null : findNodeById(nodes, siblingTrayNodeId);
  const showcaseNoteIds = useMemo<number[]>(
    () => collectShowcaseNoteIds(nodes),
    [nodes],
  );
  const editShellNode =
    editShellId == null ? null : findNodeById(nodes, editShellId);
  const moveTargetNode =
    moveTargetId == null ? null : findNodeById(nodes, moveTargetId);
  const duplicateSourceNode =
    duplicateSourceId == null
      ? null
      : findNodeById(nodes, duplicateSourceId);
  const otherShowcases = useMemo(
    () => showcases.filter((entry) => entry.id !== showcaseId),
    [showcaseId, showcases],
  );
  const ownedPercent = levelTotals.total
    ? Math.round((levelTotals.owned / levelTotals.total) * 100)
    : 0;

  const showEmpty = !loading && !loadError && nodes.length === 0;
  const placedCategoryIds = new Set(
    nodes
      .map((node) => node.category_id)
      .filter((categoryId) => categoryId != null),
  );
  const placedCategoryNames = new Set(
    nodes
      .filter((node) => node.node_type === "category")
      .map((node) => String(node.name ?? "").toLowerCase()),
  );
  const availableCategories = categories.filter(
    (category) =>
      !placedCategoryIds.has(category.id) &&
      !placedCategoryNames.has(String(category.name ?? "").toLowerCase()),
  );
  // A category name field is a pool picker, whether it creates or renames; a
  // grouping name field has no pool. Read live so the delete action updates it.
  const nameDialogSuggestions = !nameDialog
    ? []
    : nameDialog.kind === "add-category" ||
        (nameDialog.kind === "rename" &&
          nameDialog.node?.node_type === "category")
      ? availableCategories
      : (nameDialog.suggestions ?? []);
  const reorderEnabled = !filterActive;

  function openReplaceFinder(node: ShowcaseNode) {
    setReplaceNodeId(node.id);
  }

  function handlePhotoSizeChange(value: string) {
    if (isPhotoSize(value)) {
      setPhotoSize(value);
    }
  }

  function handleCatalogLayoutChange(value: string) {
    if (isCatalogLayout(value)) {
      setCatalogLayout(value);
    }
  }

  const closeSiblingTray = useCallback(() => {
    setSiblingTrayNodeId(null);
  }, []);

  function openSiblingTray(node: ShowcaseNode | null) {
    if (!node || !isNoteNode(node) || !node.note) {
      return;
    }

    siblingTrayReturnNodeIdRef.current = node.id;
    setSiblingTrayNodeId(node.id);
  }

  function browseAllSiblings(node: ShowcaseNode) {
    // The picker takes focus, so the tray must not pull it back to the chip.
    siblingTrayReturnNodeIdRef.current = null;
    setSiblingTrayNodeId(null);
    setReplaceNodeId(node.id);
  }

  async function handleSiblingReplace(sibling: Note) {
    const target = findNodeById(nodesRef.current, siblingTrayNodeId);
    const previousNoteId = target?.note_id;

    if (!target || previousNoteId == null || sibling?.id == null) {
      return;
    }

    const oldLabel =
      showcaseNoteTitleParts(target.note ?? {}).join(" · ") || "Note";
    const newLabel =
      showcaseNoteTitleParts(sibling).join(" · ") || "the sibling";

    try {
      await swapNodeNote(target.id, sibling.id);
      setSiblingTrayNodeId(null);
      setActionError("");
      refreshShowcases?.().catch(() => {});
      toastHost?.current?.show(
        `Replaced ${oldLabel} with ${newLabel}.`,
        "success",
        {
          label: "Undo",
          onClick: async () => {
            try {
              await swapNodeNote(target.id, previousNoteId);
            } catch (error) {
              toastHost?.current?.show(
                errorText(error, "Could not undo the replacement."),
                "danger",
              );
            }
          },
        },
      );
    } catch (error) {
      reportActionError(error, "Could not replace the note.");
    }
  }

  const gridProps = {
    canDuplicate: otherShowcases.length > 0,
    catalogLayout,
    onAdd: (parent: ShowcaseNode | null) => openAdd(parent, null, "notes"),
    onAddGroupingAfter: addAfter("grouping"),
    onAddNoteAfter: addAfter("notes"),
    onAddShellAfter: addAfter("catalog"),
    onClearCover: handleClearCover,
    onEditShell: (node: ShowcaseNode) => setEditShellId(node.id),
    onEditNote: openNoteEditor,
    onOpenGrouping: openNode,
    onOpenNote: openShowcasePreview,
    onOpenShell: openReplaceFinder,
    onOpenSiblings: openSiblingTray,
    onReplaceNote: openReplaceFinder,
    onOwnershipToggle: handleOwnershipToggle,
    onPresent: (node: ShowcaseNode) => openPresentation(node.id),
    onRemove: handleRemove,
    onRenameGrouping: openRename,
    onReorder: handleReorder,
    onMove: handleMoveNode,
    onMoveOut: handleMoveOut,
    onMoveInto: (node: ShowcaseNode) => setMoveTargetId(node.id),
    onDragState: handleDragState,
    onDuplicate: openDuplicate,
    onSetCover: handleSetCover,
    photoSize,
    reorderEnabled,
  };

  const showcaseActionItems: ActionMenuItem[] = showcase
    ? [
        {
          key: "rename",
          label: "Rename",
          icon: "edit",
          onSelect: startNameRename,
        },
        {
          key: "delete",
          label: "Delete showcase…",
          icon: "delete",
          danger: true,
          disabled: deleting,
          separated: true,
          onSelect: handleDelete,
        },
      ]
    : [];

  return (
    <section
      className="screen-stack showcase-screen"
      ref={sectionRef}
    >
      <div className="screen-body" inert={editingNote != null}>
        <div className="panel-heading">
          <div className="panel-heading-copy">
            {renamingName ? (
              <form
                className="collection-rename-form"
                onSubmit={submitNameRename}
              >
                <input
                  aria-label="Showcase name"
                  className="showcase-name-field"
                  disabled={savingName}
                  onChange={(event) => {
                    setNameDraft(event.target.value);
                    setNameError("");
                    setActionError("");
                  }}
                  onKeyDown={handleNameKeyDown}
                  ref={nameFieldRef}
                  value={nameDraft}
                />
                <button
                  className="button button-primary"
                  disabled={savingName}
                  title="Save (Enter)"
                  type="submit"
                >
                  {savingName ? "Saving…" : "Save"}
                </button>
                <button
                  className="button"
                  disabled={savingName}
                  onClick={cancelNameRename}
                  title="Cancel (Esc)"
                  type="button"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="collection-title-row">
                {showcase ? (
                  <h1 aria-label={showcaseName}>
                    <button
                      aria-label={`Rename showcase: ${showcaseName}`}
                      className="collection-title-button"
                      onClick={startNameRename}
                      ref={nameTitleButtonRef}
                      title="Rename showcase"
                      type="button"
                    >
                      {showcaseName}
                    </button>
                  </h1>
                ) : (
                  <h1>{showcaseName}</h1>
                )}
                {showcase ? (
                  <ActionsMenu
                    items={showcaseActionItems}
                    label="Showcase actions"
                  />
                ) : null}
              </div>
            )}
            {nameError ? (
              <p className="error-text" role="alert">
                {nameError}
              </p>
            ) : null}
          </div>
        </div>

        <p aria-live="polite" className="showcase-announcer" role="status">
          {announcement}
        </p>

        {actionError ? (
          <p className="showcase-error" role="alert">
            {actionError}
          </p>
        ) : null}

        {loading ? (
          <p className="muted showcase-empty">Loading showcase…</p>
        ) : null}

        {!loading && loadError ? (
          <div
            className="showcase-empty-box showcase-empty-box--quiet showcase-load-error"
          >
            <div className="showcase-load-error-copy" role="alert">
              <p className="showcase-empty-title">
                Could not load this showcase.
              </p>
              <p className="showcase-empty-text muted">{loadError}</p>
              <p className="showcase-empty-text muted">
                The saved Showcase is untouched. Try the request again.
              </p>
            </div>
            <div className="showcase-empty-actions">
              <button
                className="button button-primary"
                onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          </div>
        ) : null}

        {showViewToolbar ? (
          <div className="showcase-filter-bar">
            <div
              aria-label="Card filters"
              className="showcase-filter-chips"
              role="group"
            >
              {CARD_FILTERS.map((filter) => {
                const count =
                  filter.value === "all"
                    ? levelTotals.total
                    : levelTotals[filter.value];

                return (
                  <button
                    aria-label={`${filter.label} (${count})`}
                    aria-pressed={cardFilter === filter.value}
                    className="showcase-filter-chip"
                    data-showcase-filter={filter.value}
                    key={filter.value}
                    onClick={() => setCardFilter(filter.value)}
                    type="button"
                  >
                    <span>{filter.label}</span>
                    <span className="showcase-filter-count">{count}</span>
                  </button>
                );
              })}
            </div>
            {/* The one ownership reading for the level: the chips carry the
                state counts, so the rail adds the owned share and the meter's
                fill. The words come before the bar, so the reading needs no
                hover and no legend. The meter keeps its slot on an empty level
                so the trailing controls never move. */}
            <span className="showcase-filter-progress">
              <span className="showcase-progress-label">
                {`${levelTotals.owned} of ${levelTotals.total} owned`}
              </span>
              <span
                {...meterAria}
                className="showcase-progress"
                title={`${levelTotals.owned} of ${levelTotals.total} owned`}
              >
                <span
                  className="showcase-progress-fill"
                  style={{ width: `${ownedPercent}%` }}
                />
              </span>
              <span aria-hidden="true" className="showcase-progress-pct">
                {`${ownedPercent}%`}
              </span>
              {levelTotals.complete ? (
                <span className="showcase-complete-chip">
                  <span
                    aria-hidden="true"
                    className="showcase-complete-mark"
                  >
                    ✓
                  </span>
                  Complete
                </span>
              ) : null}
            </span>
            <div className="showcase-filter-actions">
              <ShowcaseLayoutControl
                onArrowDown={() => focusCardAt(0)}
                onChange={handleCatalogLayoutChange}
                value={catalogLayout}
              />
              <ShowcasePhotoSizeControl
                onArrowDown={() => focusCardAt(0)}
                onChange={handlePhotoSizeChange}
                value={photoSize}
              />
              <button
                className="button"
                disabled={!slideshowReady}
                onClick={() => openPresentation()}
                title={slideshowTitle}
                type="button"
              >
                Slideshow
              </button>
            </div>
          </div>
        ) : null}

        {showEmpty ? (
          <div className="showcase-empty-box">
            <p className="showcase-empty-title">This showcase is empty.</p>
            <p className="showcase-empty-text muted">
              Start with a category, then add notes, groupings, and placeholders
              inside it.
            </p>
            <ShowcaseCategoryTile centered onOpen={openAddCategory} />
          </div>
        ) : null}

        {!loading && !loadError && displayNode ? (
          <ShowcaseBreadcrumb
            showcaseName={showcaseName}
            onNavigate={navigateTo}
            path={displayPath}
          />
        ) : null}

        {filterEmpty ? (
          <div className="showcase-empty-box showcase-empty-box--quiet">
            <p className="showcase-empty-title">{activeFilter.emptyTitle}</p>
            <p className="showcase-empty-text muted">{filterEmptyText}</p>
            <div className="showcase-empty-actions">
              <button
                className="button"
                onClick={() => setCardFilter("all")}
                type="button"
              >
                Show all cards
              </button>
            </div>
          </div>
        ) : null}

        {!loading && !loadError && !showEmpty && !filterEmpty ? (
          isRootExpanded ? (
            <>
              {filteredDisplayChildren.map((node) => {
                if (node.node_type !== "category") {
                  return null;
                }

                const rootIndex = nodes.findIndex(
                  (entry) => entry.id === node.id,
                );

                return (
                  <ShowcaseCategorySection
                    canMoveDown={rootIndex >= 0 && rootIndex < nodes.length - 1}
                    canMoveUp={rootIndex > 0}
                    category={node}
                    key={node.id}
                    {...gridProps}
                    onMoveDown={(target: ShowcaseNode) =>
                      handleMoveCategory(target, 1)
                    }
                    onMoveUp={(target: ShowcaseNode) =>
                      handleMoveCategory(target, -1)
                    }
                    onRemove={handleRemove}
                    onRename={openRename}
                  />
                );
              })}
              <ShowcaseCategoryTile onOpen={openAddCategory} />
            </>
          ) : (
            <ShowcaseItemsGrid
              items={filteredDisplayChildren}
              parent={displayNode}
              {...gridProps}
            />
          )
        ) : null}
      </div>

      {dragState ? (
        <div className="showcase-drag-dock">
          <p aria-hidden="true" className="showcase-drag-outcome">
            {dragOutcomeLabel(dragState)}
          </p>
          {displayPath.length ? (
            <div
              aria-label="Move to a level"
              className="showcase-drag-levels"
              role="group"
            >
              <span className="showcase-drag-levels-label">Move to</span>
              {displayPath.map((level) => (
                <button
                  className="showcase-drag-level"
                  key={level.id}
                  onDragLeave={(event) =>
                    event.currentTarget.classList.remove("is-target")
                  }
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    event.currentTarget.classList.add("is-target");
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    event.currentTarget.classList.remove("is-target");
                    handleDropAtLevel(level.id);
                  }}
                  title={`Move to the end of ${level.name}`}
                  type="button"
                >
                  {level.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {addTarget ? (
        <ShowcaseAddDialog
          afterId={addTarget.afterId}
          collections={collections}
          initialMode={addTarget.mode}
          onAddGrouping={handleAddGrouping}
          onAddNotes={handleAddNotes}
          onAddShells={handleAddShells}
          onClose={() => setAddTarget(null)}
          parent={addTarget.parent}
        />
      ) : null}

      {replaceNode && (isCatalogEntry(replaceNode) || isNoteNode(replaceNode)) ? (
        <ShowcaseNotePicker
          collections={collections}
          excludeNoteIds={
            isNoteNode(replaceNode) && replaceNode.note_id != null
              ? [replaceNode.note_id]
              : undefined
          }
          node={{
            ...replaceNode,
            name: isCatalogEntry(replaceNode)
              ? catalogEntryIdentity(replaceNode.entry)
              : showcaseNoteTitleParts(replaceNode.note ?? {}).join(" · ") ||
                "note",
          }}
          onAdd={handleReplaceNode}
          onClose={() => setReplaceNodeId(null)}
          singleSelect
        />
      ) : null}

      {duplicateSourceNode ? (
        <ShowcaseDuplicateDialog
          source={duplicateSourceNode}
          onClose={closeDuplicate}
          onDuplicate={handleDuplicateNode}
          showcases={otherShowcases}
        />
      ) : null}

      {nameDialog ? (
        <ShowcaseNameDialog
          initialValue={nameDialog.initialValue}
          label={nameDialog.label}
          onClose={() => setNameDialog(null)}
          onDeleteSuggestion={nameDialog.onDeleteSuggestion}
          onSubmit={submitNameDialog}
          submitLabel={nameDialog.submitLabel}
          subtitle={nameDialog.subtitle}
          suggestions={nameDialogSuggestions}
          suggestionsLabel={nameDialog.suggestionsLabel}
          title={nameDialog.title}
        />
      ) : null}

      {moveTargetNode ? (
        <ShowcaseMoveDialog
          nodes={nodes}
          onClose={() => setMoveTargetId(null)}
          onMove={handleMoveNode}
          source={moveTargetNode}
        />
      ) : null}

      {editShellNode && isCatalogEntry(editShellNode) ? (
        <ShowcaseDialog
          className="showcase-shell-dialog"
          onClose={() => setEditShellId(null)}
          subtitle="Only this planned card's catalog metadata changes."
          title="Edit placeholder"
        >
          <ShowcaseCatalogShellForm
            entry={editShellNode.entry ?? null}
            onAdd={handleEditShell}
            onClose={() => setEditShellId(null)}
            submitLabel="Save details"
          />
        </ShowcaseDialog>
      ) : null}

      {presentIndex != null && presentationNotes[presentIndex] ? (
        <Slideshow
          collectionName={showcaseName}
          collectionNames={collectionNames}
          currentIndex={presentIndex}
          notes={presentationNotes.map((item) => item.note)}
          onChangeIndex={(
            updater: number | ((current: number) => number),
          ) =>
            setPresentIndex((current) =>
              typeof updater === "function"
                ? updater(current ?? 0)
                : updater,
            )
          }
          onClose={closePresentation}
          onJump={(position: number) => setPresentIndex(position - 1)}
          readOnly
        />
      ) : null}

      {editingNote ? (
        <section className="edit-note-overlay" ref={noteEditorOverlayRef}>
          <div className="edit-note-overlay-frame">
            <NoteEditForm
              cancelLabel="Close"
              noteId={editingNote.id}
              onCancel={() => guardNoteEditorExit(closeNoteEditor)}
              onDirtyChange={handleNoteEditorDirtyChange}
              onSaveSuccess={handleNoteSaved}
              overlay
              selectedCollectionId={editingNote.collectionId}
              showCounter={false}
              shortcutsDisabled={confirmOpen}
            />
          </div>
        </section>
      ) : null}

      {showShortcutsHelp ? (
        <KeyboardShortcutsHelp onClose={() => setShowShortcutsHelp(false)} />
      ) : null}

      {siblingTrayNode?.node_type === "note" && siblingTrayNode.note ? (
        <ShowcaseSiblingTray
          collections={collections}
          inShowcaseNoteIds={showcaseNoteIds}
          node={siblingTrayNode}
          onBrowseAll={browseAllSiblings}
          onClose={closeSiblingTray}
          onOpenCurrentImage={(node: ShowcaseNode) =>
            openShowcasePreview(node, "front")
          }
          onReplace={handleSiblingReplace}
          previewOpen={previewOpen}
        />
      ) : null}

      {previewOpen && activePreviewItem ? (
        <ImagePopover
          alt={activePreviewItem.alt}
          availableSides={previewItems
            .filter((item) => item.nodeId === activePreviewItem.nodeId)
            .map((item) => item.kind)}
          canGoNext={previewItems.length > 1}
          canGoPrevious={previewItems.length > 1}
          collectionName={
            String(activePreviewItem.note?.collection_name ?? "").trim() ||
            collectionNames[activePreviewItem.note?.collection_id] ||
            ""
          }
          counterPosition={previewIndex + 1}
          counterTotal={previewItems.length}
          noteKey={activePreviewItem.noteId}
          noteLabel={activePreviewItem.noteLabel}
          onClose={closeShowcasePreview}
          onJump={jumpShowcasePreview}
          onNext={() => moveShowcasePreview(1)}
          onPrevious={() => moveShowcasePreview(-1)}
          onPreviewEnd={endShowcasePreview}
          onPreviewStart={startShowcasePreview}
          onSelectSide={selectShowcaseSide}
          placeholderText="No image exists for this note yet."
          side={activePreviewItem.kind}
          src={activePreviewItem.src}
          thumb={activePreviewItem.thumb}
        />
      ) : null}

      {dialog}
    </section>
  );
}

export { ShowcaseScreen };
