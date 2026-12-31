/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-negated-condition, eslint/no-ternary, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-boolean-name, unicorn/no-negated-condition, unicorn/no-null -- Collection table screen composes its data load, persisted view state, table controller, bulk panels and route overlays. */
import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
} from "solid-js";
import { useLocation, useNavigate, useParams } from "@solidjs/router";
import AddNoteButton from "./add-note-button";
import BulkOwnershipPanel from "./bulk-ownership-panel";
import BulkTagPanel from "./bulk-tag-panel";
import CollectionHeading from "./collection-heading";
import MoveNotesDialog from "./move-notes-dialog";
import Slideshow from "./slideshow";
import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "../lib/note-form";
import type { JSX } from "@solidjs/web";
import NoteEditForm from "./note-edit-form";
import NotesTableView from "./notes-table-view";
import TableBulkBar from "./table-bulk-bar";
import TableEmptyContent from "./table-empty-content";
import TablePerformanceBoundary from "./table-performance-boundary";
import TableThumbPreview from "./table-thumb-preview";
import type { TableFilterBarHandle } from "./table-filter-bar";
import type TableViewTypes from "../types/table-view";
import allNotesScreenModel from "../lib/all-notes-screen-model";
import apiModule from "../lib/api";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import connectionModule from "../lib/connection";
import copyNoteDetailsModule from "../lib/copy-note-details";
import errorMessage from "../lib/error-message";
import isCollectionRouteMissing from "../lib/collection-route";
import noteEditorControllerModule from "../lib/note-editor-controller";
import noteViewModule from "../lib/note-view";
import routesModule from "../lib/routes";
import tableColumnsModule from "../lib/table-columns";
import tableLoadBodiesModule from "./table-load-bodies";
import noteDeletionConfirmModule from "../lib/table-note-deletion-confirm";
import tableRouteModule, { type TableRoute } from "../lib/table-route";
import tableViewStateModule from "../lib/table-view-state";
import tagNamesModule from "../lib/tag-names";
import toastModule from "./toast";
import useCollectionEditing from "../lib/use-collection-editing";
import useNoteView from "../lib/use-note-view";
import useNotesTable from "../lib/use-notes-table";
import useTableFocusGlue from "../lib/use-table-focus-glue";
import useTableSlideshow from "../lib/use-table-slideshow";
import useTableRowHandlers from "../lib/use-table-row-handlers";
import useTableSelection from "../lib/use-table-selection";
import useTableShortcuts from "../lib/use-table-shortcuts";
import useTableViewState from "../lib/use-table-view-state";
import useThumbPreview, {
  type ThumbPreviewState,
} from "../lib/use-thumb-preview";

interface CollectionScreenProperties {
  readonly mode: "edit" | "view";
}

interface NotesTableHandoffState {
  readonly highlightNoteIds?: readonly number[];
  readonly toast?: string;
}

type TimerHandle = ReturnType<typeof setTimeout>;

interface PendingReorderState {
  readonly collectionId: number;
  readonly notes: readonly DomainTypes.Note[];
  readonly positionNoteId: number;
}

interface ReorderRollbackState {
  readonly collectionId: number;
  readonly notes: readonly DomainTypes.Note[];
}

interface ReorderUndoState {
  readonly committedIds: readonly number[];
  readonly noteId: number;
  readonly position: number;
  readonly previousNotes: readonly DomainTypes.Note[];
}

interface NoteRun {
  readonly end: number;
  readonly start: number;
}

class NullableReference<Value> implements LockedReferenceObject<Value | null> {
  declare public current: Value | null;
}

// Table rows and slideshow cards skip audit timestamps and scraped details;
// The editor fetches those per note.
const COLLECTION_TABLE_NOTE_FIELDS = [
  "id",
  "collection_id",
  "display_order",
  "denomination",
  "issue_date",
  "catalog_number",
  "grading_company",
  "grade",
  "watermark",
  "serial",
  "url",
  "notes",
  "owned",
  "images",
  "updated_at",
  "tags",
] as const;

const { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  { NEW_COLLECTION_ID, CATALOG_ROUTES } = routesModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  { reportConnectionFailure } = connectionModule,
  {
    deleteNote,
    getNotes,
    getTags,
    reorderNotes,
    updateNotesOwned,
    updateNotesTags,
  } = apiModule,
  { addTagCondition } = noteViewModule,
  {
    defaultSortKey,
    getTableColumn,
    hideableColumns,
    hideableColumnKeys,
    tableColumns,
  } = tableColumnsModule,
  { buildTableHash, isCreateRoute, parseTableHash } = tableRouteModule,
  { deriveEditorControllerState, discardPromptText } =
    noteEditorControllerModule,
  { clearLegacyTableState, pruneTableStates } = tableViewStateModule,
  collectTagNames = tagNamesModule,
  { copyNoteDetails } = copyNoteDetailsModule,
  pluralNote = function pluralNote(count: number): string {
    if (count === 1) {
      return "note";
    }
    return "notes";
  },
  selectedSuffix = function selectedSuffix(count: number): string {
    if (count > 0) {
      return ` · ${String(count)} selected`;
    }
    return "";
  },
  ownershipWord = function ownershipWord(isOwned: boolean): string {
    if (isOwned) {
      return "owned";
    }
    return "unowned";
  },
  clearTimer = function clearTimer(timer: TimerHandle | undefined): void {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  },
  selectedRunFromList = function selectedRunFromList(
    list: readonly DomainTypes.Note[],
    selected: Readonly<Set<number>>,
  ): NoteRun | undefined {
    const indices: number[] = [];
    for (const [index, note] of list.entries()) {
      if (selected.has(note.id)) {
        indices.push(index);
      }
    }
    if (indices.length === 0) {
      return undefined;
    }
    const start = indices[0] ?? 0,
      end = indices.at(-1) ?? start;
    if (end - start + 1 !== indices.length) {
      return undefined;
    }
    return { end, start };
  },
  moveNotesRun = function moveNotesRun(
    list: readonly DomainTypes.Note[],
    run: NoteRun | undefined,
    direction: number,
  ): readonly DomainTypes.Note[] | undefined {
    if (!run) {
      return undefined;
    }
    if (direction < 0) {
      if (run.start <= 0) {
        return undefined;
      }
      return [
        ...list.slice(0, run.start - 1),
        ...list.slice(run.start, run.end + 1),
        list[run.start - 1],
        ...list.slice(run.end + 1),
      ];
    }
    if (run.end >= list.length - 1) {
      return undefined;
    }
    return [
      ...list.slice(0, run.start),
      list[run.end + 1],
      ...list.slice(run.start, run.end + 1),
      ...list.slice(run.end + 2),
    ];
  },
  REORDER_SAVE_DEBOUNCE_MS = 250,
  withColumns = function withColumns(
    state: DomainTypes.VisibleTableState,
    visibleColumnKeys: readonly string[],
  ): DomainTypes.VisibleTableState {
    return { ...state, visibleColumnKeys };
  },
  withDefaultSortState = function withDefaultSortState(
    state: DomainTypes.VisibleTableState,
  ): DomainTypes.VisibleTableState {
    return { ...state, sortDirection: "asc", sortKey: defaultSortKey };
  },
  handoffStateFor = function handoffStateFor(
    value: unknown,
  ): NotesTableHandoffState | undefined {
    if (value === null || value === undefined || typeof value !== "object") {
      return undefined;
    }
    const toastValue = "toast" in value ? value.toast : undefined;
    if (
      toastValue !== null &&
      toastValue !== undefined &&
      typeof toastValue !== "string"
    ) {
      return undefined;
    }
    if (!("highlightNoteIds" in value)) {
      return { toast: toastValue ?? undefined };
    }
    const { highlightNoteIds: highlightIds } = value;
    if (highlightIds === null || highlightIds === undefined) {
      return { toast: toastValue ?? undefined };
    }
    if (
      !Array.isArray(highlightIds) ||
      highlightIds.some((id: unknown) => typeof id !== "number")
    ) {
      return undefined;
    }
    return {
      highlightNoteIds: highlightIds,
      toast: toastValue ?? undefined,
    };
  },
  blurEditableEditorField = function blurEditableEditorField(
    overlay: LockedHTMLElement | null,
  ): boolean {
    const { activeElement } = document;
    if (
      activeElement instanceof HTMLElement &&
      overlay?.contains(activeElement) === true &&
      (activeElement.tagName === "INPUT" ||
        activeElement.tagName === "TEXTAREA" ||
        activeElement.tagName === "SELECT" ||
        // eslint-disable-next-line typescript/no-unnecessary-boolean-literal-compare -- Jsdom leaves isContentEditable undefined on non-editable elements.
        activeElement.isContentEditable === true)
    ) {
      activeElement.blur();
      return true;
    }
    return false;
  },
  withDisplayOrder = function withDisplayOrder(
    note: DomainTypes.Note,
    index: number,
  ): DomainTypes.Note {
    return { ...note, display_order: index + 1 };
  },
  withFallbackDisplayOrder = function withFallbackDisplayOrder(
    note: DomainTypes.Note,
    index: number,
  ): DomainTypes.Note {
    return { ...note, display_order: note.display_order ?? index + 1 };
  },
  normalizeReorderPayload = function normalizeReorderPayload(
    payloadNotes: readonly DomainTypes.Note[],
    fallback: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] {
    if (payloadNotes.length === 0) {
      return fallback;
    }
    return payloadNotes.map((note, index) =>
      withFallbackDisplayOrder(note, index),
    );
  },
  collectRemovedOrders = function collectRemovedOrders(
    noteList: readonly DomainTypes.Note[],
    removed: Readonly<Set<number>>,
  ): number[] {
    return noteList
      .filter((note) => removed.has(note.id))
      .map((note) => note.display_order)
      .filter((order): order is number => order !== undefined);
  },
  renumberNote = function renumberNote(
    note: DomainTypes.Note,
    removedOrders: readonly number[],
  ): DomainTypes.Note {
    const displayOrder = note.display_order;
    if (displayOrder === undefined) {
      return note;
    }
    {
      const shift = removedOrders.filter(
        (removedOrder) => removedOrder < displayOrder,
      ).length;
      if (shift > 0) {
        return { ...note, display_order: displayOrder - shift };
      }
      return note;
    }
  },
  dropNotesAndRenumber = function dropNotesAndRenumber(
    noteList: readonly DomainTypes.Note[],
    removedIds: readonly number[],
  ): readonly DomainTypes.Note[] {
    const removed = new Set(removedIds);
    if (removed.size === 0) {
      return noteList;
    }
    const removedOrders = collectRemovedOrders(noteList, removed),
      remaining = noteList.filter((note) => !removed.has(note.id));
    if (removedOrders.length === 0) {
      return remaining;
    }
    return remaining.map((note) => renumberNote(note, removedOrders));
  },
  rowNoteIdAfterRemoval = function rowNoteIdAfterRemoval(
    remaining: readonly DomainTypes.Note[],
    firstRemovedIndex: number,
  ): number | undefined {
    if (firstRemovedIndex === -1 || remaining.length === 0) {
      return undefined;
    }
    const index = Math.min(firstRemovedIndex, remaining.length - 1);
    return remaining[index].id;
  },
  deleteFocusAfterRemoval = function deleteFocusAfterRemoval(
    noteList: readonly DomainTypes.Note[],
    removedIds: readonly number[],
  ): {
    readonly emptiesView: boolean;
    readonly rowNoteId: number | undefined;
  } {
    const removed = new Set(removedIds),
      remaining = noteList.filter((note) => !removed.has(note.id)),
      firstRemovedIndex = noteList.findIndex((note) => removed.has(note.id));
    return {
      emptiesView: noteList.length > 0 && remaining.length === 0,
      rowNoteId: rowNoteIdAfterRemoval(remaining, firstRemovedIndex),
    };
  },
  applyDeleteRemovalFocus = function applyDeleteRemovalFocus(
    removal: Readonly<{
      readonly emptiesView: boolean;
      readonly rowNoteId: number | undefined;
    }>,
    anchorFocusReference: LockedReferenceObject<boolean>,
    rowFocusNoteIdReference: LockedReferenceObject<number | undefined>,
  ): void {
    if (removal.emptiesView) {
      anchorFocusReference.current = true;
      return;
    }
    if (removal.rowNoteId !== undefined) {
      rowFocusNoteIdReference.current = removal.rowNoteId;
    }
  },
  shouldRestoreColumn = function shouldRestoreColumn(
    currentKey: string,
    key: string,
    visibleColumnKeys: readonly string[],
  ): boolean {
    return currentKey === key || visibleColumnKeys.includes(currentKey);
  },
  restoredColumnKeys = function restoredColumnKeys(
    key: string,
    visibleColumnKeys: readonly string[],
  ): readonly string[] {
    return hideableColumnKeys.filter((currentKey) =>
      shouldRestoreColumn(currentKey, key, visibleColumnKeys),
    );
  },
  isDataColumnKey = function isDataColumnKey(key: string): boolean {
    return tableColumns.find((entry) => entry.key === key)?.kind === "data";
  },
  errorReason = function errorReason(error: unknown): unknown {
    if (Error.isError(error) && "reason" in error) {
      return error.reason;
    }
    return undefined;
  },
  CollectionBulkBar = function CollectionBulkBar(properties: {
    readonly model: {
      readonly barRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly canMove: boolean;
      readonly canMoveSelectionDown: boolean;
      readonly canMoveSelectionUp: boolean;
      readonly canReorder: boolean;
      readonly onClear: () => void;
      readonly onDelete: (
        reportWorkStarted?: () => void,
      ) => Promise<void> | void;
      readonly onLeaveBackward: () => void;
      readonly onLeaveForward: () => void;
      readonly onMove: () => void;
      readonly onMoveSelectionDown: () => void;
      readonly onMoveSelectionUp: () => void;
      readonly onOwnership: () => void;
      readonly onTags: () => void;
      readonly reorderLoading: boolean;
      readonly ownershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
      readonly ownershipOpen: boolean;
      readonly ownershipSaving: boolean;
      readonly selectedCount: number;
      readonly selectionContiguous: boolean;
      readonly tagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
      readonly tagsOpen: boolean;
      readonly tagsSaving: boolean;
    };
  }): JSX.Element {
    return (
      <Show when={properties.model.selectedCount > 0}>
        <TableBulkBar
          barRef={properties.model.barRef}
          canMove={properties.model.canMove}
          canMoveSelectionDown={properties.model.canMoveSelectionDown}
          canMoveSelectionUp={properties.model.canMoveSelectionUp}
          canReorder={properties.model.canReorder}
          onClear={properties.model.onClear}
          onDelete={properties.model.onDelete}
          onLeaveBackward={properties.model.onLeaveBackward}
          onLeaveForward={properties.model.onLeaveForward}
          onMove={properties.model.onMove}
          onMoveSelectionDown={properties.model.onMoveSelectionDown}
          onMoveSelectionUp={properties.model.onMoveSelectionUp}
          onOwnership={properties.model.onOwnership}
          onTags={properties.model.onTags}
          ownershipButtonRef={properties.model.ownershipButtonRef}
          ownershipOpen={properties.model.ownershipOpen}
          ownershipSaving={properties.model.ownershipSaving}
          saving={properties.model.reorderLoading}
          selectedCount={properties.model.selectedCount}
          selectionContiguous={properties.model.selectionContiguous}
          tagsButtonRef={properties.model.tagsButtonRef}
          tagsOpen={properties.model.tagsOpen}
          tagsSaving={properties.model.tagsSaving}
        />
      </Show>
    );
  },
  mergeNotePayload = function mergeNotePayload(
    current: readonly DomainTypes.Note[],
    payload: { readonly notes: readonly DomainTypes.Note[] },
  ): readonly DomainTypes.Note[] {
    const byId = new Map(payload.notes.map((note) => [note.id, note]));
    return current.map((note) => byId.get(note.id) ?? note);
  },
  CollectionScreen = function CollectionScreen(
    properties: CollectionScreenProperties,
  ): JSX.Element {
    const parameters = useParams(),
      location = useLocation(),
      navigate = useNavigate(),
      collections = useCollections(),
      confirmation = useConfirmation(),
      toast = useToastHost(),
      parametersCollectionId = createMemo((): number | undefined => {
        const raw = parameters.id,
          value = Number(raw);
        if (
          raw === NEW_COLLECTION_ID ||
          !Number.isInteger(value) ||
          value <= 0
        ) {
          return undefined;
        }
        return value;
      }),
      isNewCollection = (): boolean => parameters.id === NEW_COLLECTION_ID,
      collectionMemo = function collectionMemo():
        | DomainTypes.Collection
        | undefined {
        return collections.collections.find(
          (entry) => entry.id === parametersCollectionId(),
        );
      },
      collection = createMemo(collectionMemo),
      collectionEditing = useCollectionEditing({
        beginPendingCollection: collections.beginPendingCollection,
        collection,
        collectionId: parametersCollectionId,
        collections: () => collections.collections,
        confirm: confirmation.confirm,
        confirmOpen: () => confirmation.isOpen,
        createCollection: collections.createCollection,
        deleteCollection: collections.deleteCollection,
        discardPendingCollection: collections.discardPendingCollection,
        editMode: () => properties.mode === "edit",
        isNew: isNewCollection,
        loadingCollections: () => collections.loadingCollections,
        navigate: (to) => {
          navigate(to);
        },
        pendingCollection: () => collections.pendingCollection,
        renameCollection: collections.renameCollection,
        toastHost: toast,
        updatePendingCollectionName: collections.updatePendingCollectionName,
      }),
      [notes, setNotes] = createSignal<readonly DomainTypes.Note[]>([]),
      [loading, setLoading] = createSignal(true),
      [loadError, setLoadError] = createSignal(""),
      [reloadToken, setReloadToken] = createSignal(0),
      reload = function reload(): void {
        setReloadToken((token) => token + 1);
      },
      route = createMemo(() => parseTableHash(location.hash)),
      routeHash = function routeHash(hash: string): void {
        navigate(`${location.pathname}${location.search}${hash}`, {
          scroll: false,
        });
      },
      replaceHash = function replaceHash(hash: string): void {
        navigate(`${location.pathname}${location.search}${hash}`, {
          replace: true,
          scroll: false,
        });
      },
      clearHash = function clearHash(): void {
        replaceHash("");
      },
      [conditions, setConditions] = createSignal<
        readonly DomainTypes.FilterCondition[]
      >([]),
      handleConditionsChange = function handleConditionsChange(
        updater: TableViewTypes.ConditionsUpdater,
      ): void {
        setConditions((current) => {
          if (typeof updater === "function") {
            return updater(current);
          }
          return updater;
        });
      },
      collectionKey = function collectionKey(): string | undefined {
        const id = parametersCollectionId();
        if (id === undefined) {
          return undefined;
        }
        return String(id);
      },
      tableState = useTableViewState({
        key: collectionKey,
        load: (key) => {
          if (key === undefined) {
            return tableViewStateModule.defaultCollectionTableState();
          }
          return tableViewStateModule.loadCollectionTableState(Number(key));
        },
        save: (key, state) => {
          tableViewStateModule.saveCollectionTableState(Number(key), state);
        },
      }),
      visibleColumnKeys = (): readonly string[] =>
        tableState.state().visibleColumnKeys,
      sortDirection = (): DomainTypes.SortDirection =>
        tableState.state().sortDirection,
      sortKey = (): string | undefined => tableState.state().sortKey,
      noteView = useNoteView({
        conditions,
        notes,
        sortDirection,
        sortKey,
        visibleColumnKeys,
      }),
      { orderedNotes } = noteView,
      { visibleColumns } = noteView,
      { searchColumns } = noteView,
      { lastVisibleDataColumnKey } = noteView,
      { reorderRail } = noteView,
      { reorderHint } = noteView,
      [showShortcutsHelp, setShowShortcutsHelp] = createSignal(false),
      [actionError, setActionError] = createSignal(""),
      [reorderLoading, setReorderLoading] = createSignal(false),
      [reorderAnnouncement, setReorderAnnouncement] = createSignal(""),
      [reorderUndo, setReorderUndo] = createSignal<
        ReorderUndoState | undefined
      >(),
      [tagsOpen, setTagsOpen] = createSignal(false),
      [tagsSaving, setTagsSaving] = createSignal(false),
      [tagsError, setTagsError] = createSignal(""),
      [tagVocabulary, setTagVocabulary] = createSignal<readonly string[]>([]),
      [tagVocabularyLoading, setTagVocabularyLoading] = createSignal(false),
      [tagVocabularyError, setTagVocabularyError] = createSignal(""),
      [ownershipOpen, setOwnershipOpen] = createSignal(false),
      [ownershipSaving, setOwnershipSaving] = createSignal(false),
      [ownershipError, setOwnershipError] = createSignal(""),
      filterBarReference: LockedReferenceObject<TableFilterBarHandle | null> =
        new NullableReference<TableFilterBarHandle>(),
      focusAnchorReference: LockedReferenceObject<LockedHTMLElement | null> =
        new NullableReference<LockedHTMLElement>(),
      tableShellReference: LockedReferenceObject<LockedHTMLDivElement | null> =
        new NullableReference<LockedHTMLDivElement>(),
      tableScreenReference: LockedReferenceObject<LockedHTMLElement | null> =
        new NullableReference<LockedHTMLElement>(),
      selectAllReference: LockedReferenceObject<LockedHTMLInputElement | null> =
        new NullableReference<LockedHTMLInputElement>(),
      dragStateReference: LockedReferenceObject<TableViewTypes.DragState> = {
        current: { draggedNoteId: undefined, dropTarget: undefined },
      },
      bulkBarReference: LockedReferenceObject<LockedHTMLDivElement | null> =
        new NullableReference<LockedHTMLDivElement>(),
      tagsButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null> =
        new NullableReference<LockedHTMLButtonElement>(),
      ownershipButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null> =
        new NullableReference<LockedHTMLButtonElement>(),
      tagVocabularyRequestReference: LockedReferenceObject<number> = {
        current: 0,
      },
      confirmOpenReference: LockedReferenceObject<boolean> = { current: false },
      deferredAnchorFocusReference: LockedReferenceObject<boolean> = {
        current: false,
      },
      deferredRowFocusNoteIdReference: LockedReferenceObject<
        number | undefined
      > = {
        current: undefined,
      },
      escapeResumeNoteIdReference: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      focusRestoreNoteIdReference: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      editorCloseFocusReference: LockedReferenceObject<
        { readonly noteId: number | undefined } | undefined
      > = { current: undefined },
      lastRowFocusNoteIdReference: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      mouseFocusSuppressReference: LockedReferenceObject<boolean> = {
        current: false,
      },
      reorderSaveInFlightReference: LockedReferenceObject<boolean> = {
        current: false,
      },
      reorderSaveTimerReference: LockedReferenceObject<
        TimerHandle | undefined
      > = { current: undefined },
      announcementTimerReference: LockedReferenceObject<
        TimerHandle | undefined
      > = { current: undefined },
      pendingReorderReference: LockedReferenceObject<
        PendingReorderState | undefined
      > = { current: undefined },
      reorderRollbackReference: LockedReferenceObject<
        ReorderRollbackState | undefined
      > = { current: undefined },
      editorDirtyReference: LockedReferenceObject<boolean> = { current: false },
      imagePreviewOpenReference: LockedReferenceObject<boolean> = {
        current: false,
      },
      [moveIds, setMoveIds] = createSignal<readonly number[] | undefined>(),
      [pendingHighlightNoteIds, setPendingHighlightNoteIds] = createSignal<
        readonly number[] | undefined
      >(),
      editorOverlayReference: LockedReferenceObject<LockedHTMLElement | null> =
        { current: null },
      selection = useTableSelection({
        notes,
        orderedNotes,
      }),
      { selectedIdSet, selectedIds, selectedNotes } = selection,
      isConfirmOpen = (): boolean => confirmation.isOpen,
      collectionNoteCount = createMemo(() => notes().length),
      closeEditor = function closeEditor(restoreFocus = true): void {
        editorDirtyReference.current = false;
        imagePreviewOpenReference.current = false;
        const current = route();
        if (current.kind === "slideshow") {
          replaceHash(
            buildTableHash({
              ...current,
              overlayCreate: false,
              overlayEdit: false,
            }),
          );
          return;
        }
        if (
          restoreFocus &&
          (current.kind === "edit" || current.kind === "create")
        ) {
          const preferred =
              (current.kind === "edit" ? current.noteId : undefined) ??
              lastRowFocusNoteIdReference.current,
            notes = orderedNotes(),
            targetNoteId =
              preferred !== undefined &&
              notes.some((note) => note.id === preferred)
                ? preferred
                : notes[0]?.id;
          editorCloseFocusReference.current = { noteId: targetNoteId };
        }
        clearHash();
      },
      guardEditorExit = function guardEditorExit(action: () => void): void {
        if (isConfirmOpen()) {
          return;
        }
        if (!editorDirtyReference.current) {
          action();
          return;
        }
        const prompt = discardPromptText(isCreateRoute(route()));
        void confirmation
          .confirm({
            body: prompt.body,
            cancelLabel: "Keep editing",
            confirmLabel: "Discard",
            title: prompt.title,
          })
          .then((confirmed) => {
            if (confirmed) {
              action();
            }
          });
      },
      openCreateNote = function openCreateNote(afterId?: number): void {
        imagePreviewOpenReference.current = false;
        const hash = buildTableHash({
          afterId,
          kind: "create",
        });
        closeEditor(false);
        routeHash(hash);
      },
      openCreateNoteBefore = function openCreateNoteBefore(
        referenceNoteId: number,
      ): void {
        if (isNewCollection()) {
          return;
        }
        imagePreviewOpenReference.current = false;
        setActionError("");
        routeHash(
          buildTableHash({
            beforeId: referenceNoteId,
            kind: "create",
          }),
        );
      },
      openCreateNoteOverSlideshowAt = function openCreateNoteOverSlideshowAt(
        referenceNoteId: number,
        currentRoute: TableRoute,
      ): void {
        if (isNewCollection()) {
          return;
        }
        imagePreviewOpenReference.current = false;
        setActionError("");
        routeHash(
          buildTableHash({
            ...currentRoute,
            kind: "slideshow",
            noteId: referenceNoteId,
            overlayCreate: true,
            overlayEdit: false,
          }),
        );
      },
      openCreateNoteOverSlideshow = function openCreateNoteOverSlideshow(
        referenceNoteId: number,
      ): void {
        openCreateNoteOverSlideshowAt(referenceNoteId, route());
      },
      openEditor = function openEditor(noteId: number): void {
        imagePreviewOpenReference.current = false;
        setActionError("");
        const currentRoute = route();
        if (currentRoute.kind === "slideshow") {
          routeHash(
            buildTableHash({
              ...currentRoute,
              kind: "slideshow",
              noteId,
              overlayEdit: true,
            }),
          );
          return;
        }
        routeHash(buildTableHash({ kind: "edit", noteId }));
      },
      openSlideshow = function openSlideshow(noteId: number): void {
        routeHash(
          buildTableHash({
            kind: "slideshow",
            noteId,
            slideshowCollectionId: parametersCollectionId(),
            slideshowConditions: conditions(),
            slideshowSortDirection: sortDirection(),
            slideshowSortKey: sortKey(),
          }),
        );
      },
      table = useNotesTable({
        allRows: notes,
        columns: visibleColumns,
        conditions,
        hasActiveFilters: () => conditions().length > 0,
        measureDeps: (): readonly unknown[] => {
          const dependencies = [
            collections.loadingCollections,
            collections.collectionsError,
            loading(),
            loadError(),
          ];
          return dependencies;
        },
        onFocusAnchor: (): void => {
          focusAnchorReference.current?.focus({ preventScroll: true });
        },
        onPanEnd: (): void => {
          mouseFocusSuppressReference.current = false;
        },
        onSearchAll: (): void => {
          setConditions([]);
        },
        resetKey: () => collectionKey(),
        rows: orderedNotes,
        searchColumns,
      }),
      thumbPreview = useThumbPreview({
        tableScrollRef: table.cursor.scrollRef,
      }),
      thumbPreviewState = (): ThumbPreviewState | undefined =>
        thumbPreview.thumbPreviewState,
      handleThumbPreviewError = function handleThumbPreviewError(): void {
        thumbPreview.setThumbPreviewState(undefined);
      },
      currentCollectionId = (): number | undefined => parametersCollectionId(),
      slideshow = useTableSlideshow({
        get collectionId(): number | undefined {
          return currentCollectionId();
        },
        get conditions(): readonly DomainTypes.FilterCondition[] {
          return conditions();
        },
        get currentRoute() {
          return route();
        },
        focusRestoreNoteIdRef: focusRestoreNoteIdReference,
        get loading(): boolean {
          return loading() || collections.loadingCollections;
        },
        navigate: (url, options): void => {
          navigate(url, options);
        },
        get notes(): readonly DomainTypes.Note[] {
          return notes();
        },
        get orderedNotes(): readonly DomainTypes.Note[] {
          return orderedNotes();
        },
        get pathname(): string {
          return location.pathname;
        },
        resetColumnScroll: (): void => {
          table.columnPan.resetColumnScroll();
        },
        setActiveNoteId: (noteId): void => {
          table.cursor.setActiveNoteId(noteId);
        },
        get sortDirection(): DomainTypes.SortDirection {
          return sortDirection();
        },
        get sortKey(): string | undefined {
          return sortKey();
        },
      }),
      editorState = createMemo(() => {
        return deriveEditorControllerState({
          currentRoute: route(),
          notes: notes(),
          orderedNotes: orderedNotes(),
          slideshowNotes: slideshow.slideshowNotes,
          slideshowRouteActive: slideshow.slideshowRouteActive,
        });
      }),
      editingNoteId = (): number | undefined => editorState().editingNoteId,
      isCreatingNote = (): boolean => editorState().creatingNote,
      closeSlideshow = function closeSlideshow(): void {
        slideshow.closeSlideshow();
      },
      isSlideshowOpen = (): boolean => slideshow.slideshowOpen,
      isEditorOverlayOpen = (): boolean => editorState().editorOverlayOpen,
      isInertBody = (): boolean => isEditorOverlayOpen() || isSlideshowOpen(),
      openNote = function openNote(noteId: number): void {
        table.cursor.markActiveNote(noteId);
        slideshow.openSlideshow(noteId);
      },
      applyReorderLocally = function applyReorderLocally(
        nextNotes: readonly DomainTypes.Note[],
        movedNoteId: number | undefined,
      ): readonly DomainTypes.Note[] {
        const reordered = nextNotes.map((note, index) =>
          withDisplayOrder(note, index),
        );
        setActionError("");
        setNotes(reordered);
        if (movedNoteId !== undefined) {
          table.cursor.focusRowByNoteId(movedNoteId);
        }
        return reordered;
      },
      announceReorder = function announceReorder(message: string): void {
        setReorderAnnouncement("");
        clearTimer(announcementTimerReference.current);
        announcementTimerReference.current = setTimeout(() => {
          announcementTimerReference.current = undefined;
          setReorderAnnouncement(message);
        }, 0);
      },
      announceReorderBlock = function announceReorderBlock(
        message: string | undefined,
      ): void {
        if (message !== undefined && message.length > 0) {
          announceReorder(message);
        }
      },
      recordCommittedReorder = function recordCommittedReorder(
        committedNotes: readonly DomainTypes.Note[],
        context: {
          readonly offerUndo: boolean;
          readonly positionNoteId: number | undefined;
          readonly previousNotes: readonly DomainTypes.Note[];
        },
      ): void {
        const position =
          committedNotes.findIndex(
            (note) => note.id === context.positionNoteId,
          ) + 1;
        if (
          !context.offerUndo ||
          position <= 0 ||
          context.positionNoteId === undefined
        ) {
          setReorderUndo(undefined);
        } else {
          setReorderUndo({
            committedIds: committedNotes.map((note) => note.id),
            noteId: context.positionNoteId,
            position,
            previousNotes: context.previousNotes,
          });
        }
        if (position > 0) {
          announceReorder(
            `Moved to position ${String(position)} of ${String(committedNotes.length)}`,
          );
        }
      },
      applyPersistedNotes = function applyPersistedNotes(options: {
        readonly notes: readonly DomainTypes.Note[];
        readonly offerUndo: boolean;
        readonly ownerCollectionId: number;
        readonly positionNoteId: number | undefined;
        readonly previousNotes: readonly DomainTypes.Note[];
      }): void {
        if (
          currentCollectionId() !== options.ownerCollectionId ||
          pendingReorderReference.current !== undefined
        ) {
          return;
        }
        setNotes(options.notes);
        recordCommittedReorder(options.notes, {
          offerUndo: options.offerUndo,
          positionNoteId: options.positionNoteId,
          previousNotes: options.previousNotes,
        });
      },
      rollbackPersistedNotes = function rollbackPersistedNotes(
        ownerCollectionId: number,
        previousNotes: readonly DomainTypes.Note[],
        reorderError: unknown,
      ): void {
        if (currentCollectionId() !== ownerCollectionId) {
          return;
        }
        setNotes(previousNotes);
        setActionError(errorMessage(reorderError));
      },
      persistReorder = async function persistReorder(request: {
        readonly offerUndo: boolean;
        readonly ownerCollectionId: number;
        readonly positionNoteId: number | undefined;
        readonly previousNotes: readonly DomainTypes.Note[];
        readonly reorderedNotes: readonly DomainTypes.Note[];
      }): Promise<{
        readonly notes: readonly DomainTypes.Note[];
        readonly ok: boolean;
      }> {
        setReorderLoading(true);
        try {
          const payload = await reorderNotes(
            request.reorderedNotes.map((note) => note.id),
            request.ownerCollectionId,
          );
          const committedNotes = normalizeReorderPayload(
            payload.notes,
            request.reorderedNotes,
          );
          applyPersistedNotes({ ...request, notes: committedNotes });
          return { notes: committedNotes, ok: true };
        } catch (error) {
          rollbackPersistedNotes(
            request.ownerCollectionId,
            request.previousNotes,
            error,
          );
          return { notes: request.previousNotes, ok: false };
        } finally {
          setReorderLoading(false);
        }
      },
      takePreviousRollbackNotes =
        function takePreviousRollbackNotes(): readonly DomainTypes.Note[] {
          const previousNotes =
            reorderRollbackReference.current?.notes ?? orderedNotes();
          clearTimer(reorderSaveTimerReference.current);
          reorderSaveTimerReference.current = undefined;
          pendingReorderReference.current = undefined;
          reorderRollbackReference.current = undefined;
          return previousNotes;
        },
      commitOrder = async function commitOrder(
        nextNotes: readonly DomainTypes.Note[],
        movedNoteId: number | undefined,
        options: {
          readonly offerUndo?: boolean;
          readonly positionNoteId?: number;
        } = {},
      ): Promise<void> {
        const collectionId = currentCollectionId();
        if (collectionId === undefined) {
          return;
        }
        const previousNotes = takePreviousRollbackNotes(),
          reorderedNotes = applyReorderLocally(nextNotes, movedNoteId);
        await persistReorder({
          offerUndo: options.offerUndo ?? true,
          ownerCollectionId: collectionId,
          positionNoteId: options.positionNoteId ?? movedNoteId,
          previousNotes,
          reorderedNotes,
        });
      },
      finishPendingSave = async function finishPendingSave(
        pending: PendingReorderState,
      ): Promise<void> {
        const rollbackNotes =
            reorderRollbackReference.current?.notes ?? pending.notes,
          result = await persistReorder({
            offerUndo: true,
            ownerCollectionId: pending.collectionId,
            positionNoteId: pending.positionNoteId,
            previousNotes: rollbackNotes,
            reorderedNotes: pending.notes,
          });
        reorderSaveInFlightReference.current = false;
        const queued = pendingReorderReference.current;
        if (result.ok) {
          if (!queued) {
            reorderRollbackReference.current = undefined;
          } else if (queued.collectionId === pending.collectionId) {
            reorderRollbackReference.current = {
              collectionId: pending.collectionId,
              notes: result.notes,
            };
          }
        } else if (!queued || queued.collectionId === pending.collectionId) {
          pendingReorderReference.current = undefined;
          reorderRollbackReference.current = undefined;
        }
      },
      readPendingReorder = function readPendingReorder():
        | PendingReorderState
        | undefined {
        return pendingReorderReference.current;
      },
      flushPendingReorder =
        async function flushPendingReorder(): Promise<void> {
          const pending = pendingReorderReference.current;
          if (reorderSaveInFlightReference.current || !pending) {
            return;
          }
          pendingReorderReference.current = undefined;
          reorderSaveInFlightReference.current = true;
          await finishPendingSave(pending);
          if (readPendingReorder() === undefined) {
            return;
          }
          clearTimer(reorderSaveTimerReference.current);
          reorderSaveTimerReference.current = setTimeout(() => {
            reorderSaveTimerReference.current = undefined;
            void flushPendingReorder();
          }, REORDER_SAVE_DEBOUNCE_MS);
        },
      schedulePendingFlush = function schedulePendingFlush(): void {
        clearTimer(reorderSaveTimerReference.current);
        reorderSaveTimerReference.current = setTimeout(() => {
          reorderSaveTimerReference.current = undefined;
          void flushPendingReorder();
        }, REORDER_SAVE_DEBOUNCE_MS);
      },
      reorderUndoAvailable = function reorderUndoAvailable(): boolean {
        const undo = reorderUndo();
        if (undo === undefined) {
          return false;
        }
        const currentNotes = orderedNotes();
        return (
          reorderRail() &&
          currentNotes.length === undo.committedIds.length &&
          currentNotes.every(
            (note, index) => note.id === undo.committedIds[index],
          )
        );
      },
      canUndoReorder = function canUndoReorder(): boolean {
        return (
          !reorderLoading() &&
          pendingReorderReference.current === undefined &&
          reorderUndoAvailable()
        );
      },
      handleUndoReorder = function handleUndoReorder(): void {
        const undo = reorderUndo();
        if (!canUndoReorder() || undo === undefined) {
          return;
        }
        void commitOrder(undo.previousNotes, undo.noteId, {
          offerUndo: false,
        });
      },
      clearCollectionReorderState =
        function clearCollectionReorderState(): void {
          clearTimer(reorderSaveTimerReference.current);
          reorderSaveTimerReference.current = undefined;
          pendingReorderReference.current = undefined;
          reorderRollbackReference.current = undefined;
          setReorderUndo(undefined);
        },
      flushPendingReorderOnUnmount =
        function flushPendingReorderOnUnmount(): void {
          clearTimer(reorderSaveTimerReference.current);
          reorderSaveTimerReference.current = undefined;
          clearTimer(announcementTimerReference.current);
          announcementTimerReference.current = undefined;
          const pending = pendingReorderReference.current;
          pendingReorderReference.current = undefined;
          if (pending) {
            void reorderNotes(
              pending.notes.map((note) => note.id),
              pending.collectionId,
            ).catch(() => {
              /* Persistence failure is not reported here. */
            });
          }
        },
      handleReorder = function handleReorder(
        draggedNoteId: number | undefined,
        targetNoteId: number,
        placement: TableViewTypes.DropPlacement,
      ): void {
        if (
          !reorderRail() ||
          reorderLoading() ||
          draggedNoteId === undefined ||
          draggedNoteId === targetNoteId
        ) {
          return;
        }
        const currentNotes = orderedNotes(),
          startIndex = currentNotes.findIndex(
            (note) => note.id === draggedNoteId,
          ),
          targetIndex = currentNotes.findIndex(
            (note) => note.id === targetNoteId,
          );
        if (startIndex === -1 || targetIndex === -1) {
          return;
        }
        if (
          (placement === "before" && startIndex === targetIndex) ||
          (placement === "after" && startIndex === targetIndex + 1)
        ) {
          return;
        }
        let insertIndex = targetIndex + (placement === "after" ? 1 : 0);
        if (startIndex < insertIndex) {
          insertIndex -= 1;
        }
        const nextNotes = [...currentNotes];
        nextNotes.splice(insertIndex, 0, ...nextNotes.splice(startIndex, 1));
        void commitOrder(nextNotes, draggedNoteId);
      },
      handleReorderNote = function handleReorderNote(
        noteId: number,
        direction: number,
      ): void {
        if (reorderLoading()) {
          return;
        }
        const currentNotes = orderedNotes(),
          index = currentNotes.findIndex((note) => note.id === noteId);
        if (index === -1) {
          return;
        }
        const nextNotes = moveNotesRun(
          currentNotes,
          { end: index, start: index },
          direction,
        );
        if (!nextNotes) {
          return;
        }
        void commitOrder(nextNotes, noteId);
      },
      selectedRun = createMemo((): NoteRun | undefined => {
        const selected = selectedIdSet();
        if (selected.size === 0) {
          return undefined;
        }
        return selectedRunFromList(orderedNotes(), selected);
      }),
      moveSelection = function moveSelection(direction: number): void {
        if (!reorderRail() || reorderLoading()) {
          return;
        }
        const currentNotes = orderedNotes(),
          run = selectedRunFromList(currentNotes, new Set(selectedIds()));
        if (!run) {
          return;
        }
        const nextNotes = moveNotesRun(currentNotes, run, direction);
        if (!nextNotes) {
          return;
        }
        void commitOrder(nextNotes, undefined, {
          positionNoteId: currentNotes[run.start].id,
        });
      },
      applyQueuedKeyboardReorder =
        function applyQueuedKeyboardReorder(request: {
          readonly collectionId: number;
          readonly currentNotes: readonly DomainTypes.Note[];
          readonly direction: number;
          readonly focusNoteId: number | undefined;
          readonly run: NoteRun;
        }): void {
          const nextNotes = moveNotesRun(
            request.currentNotes,
            request.run,
            request.direction,
          );
          if (!nextNotes) {
            return;
          }
          reorderRollbackReference.current ??= {
            collectionId: request.collectionId,
            notes: request.currentNotes,
          };
          const reorderedNotes = applyReorderLocally(
            nextNotes,
            request.focusNoteId,
          );
          pendingReorderReference.current = {
            collectionId: request.collectionId,
            notes: reorderedNotes,
            positionNoteId: request.currentNotes[request.run.start].id,
          };
          schedulePendingFlush();
        },
      handleKeyboardReorder = function handleKeyboardReorder(
        direction: number,
      ): void {
        const collectionId = currentCollectionId();
        if (collectionId === undefined) {
          return;
        }
        const currentNotes = orderedNotes(),
          focusedId = table.cursor.focusedRowIdRef.current,
          selectedIdList = selectedIds();
        if (selectedIdList.length > 0) {
          const run = selectedRunFromList(
            currentNotes,
            new Set(selectedIdList),
          );
          if (!run) {
            announceReorderBlock("Select a continuous range to reorder");
            return;
          }
          const focusedIndex = currentNotes.findIndex(
            (note) => note.id === focusedId,
          );
          let focusNoteId = currentNotes[run.start].id;
          if (
            focusedId !== undefined &&
            focusedIndex >= run.start &&
            focusedIndex <= run.end
          ) {
            focusNoteId = focusedId;
          }
          applyQueuedKeyboardReorder({
            collectionId,
            currentNotes,
            direction,
            focusNoteId,
            run,
          });
          return;
        }
        if (focusedId === undefined) {
          return;
        }
        const index = currentNotes.findIndex((note) => note.id === focusedId);
        if (index === -1) {
          return;
        }
        applyQueuedKeyboardReorder({
          collectionId,
          currentNotes,
          direction,
          focusNoteId: focusedId,
          run: { end: index, start: index },
        });
      },
      showToast = function showToast(
        message: string,
        tone: "danger" | "info" | "success" = "success",
      ): void {
        toast?.show(message, tone);
      },
      findNoteForDeletion = function findNoteForDeletion(
        noteId: number,
      ): DomainTypes.Note | undefined {
        return (
          notes().find((entry) => entry.id === noteId) ??
          slideshow.slideshowNotes.find((entry) => entry.id === noteId)
        );
      },
      isDeleteNoteFlow = async function isDeleteNoteFlow(
        noteId: number,
        collectionId: number,
      ): Promise<boolean> {
        const note = findNoteForDeletion(noteId),
          confirmed = await confirmation.confirm({
            ...noteDeletionConfirmModule.singleDeleteConfirmationOptions(
              note,
              noteId,
            ),
            cancelLabel: "Cancel",
          });
        if (!confirmed) {
          return false;
        }
        setActionError("");
        const removal = deleteFocusAfterRemoval(orderedNotes(), [noteId]),
          applyDeletionSuccessSolid = (): void => {
            if (isSlideshowOpen()) {
              const slideList = slideshow.slideshowNotes,
                slideIndex = slideList.findIndex((note) => note.id === noteId),
                landingNote =
                  slideIndex !== -1
                    ? (slideList[slideIndex + 1] ?? slideList[slideIndex - 1])
                    : undefined;
              slideshow.pendingSlideshowLandingRef.current = {
                landingId: landingNote?.id,
                removedId: noteId,
              };
            }
            setNotes((current) => dropNotesAndRenumber(current, [noteId]));
            selection.setSelectedIds((current) =>
              current.filter((id) => id !== noteId),
            );
            applyDeleteRemovalFocus(
              removal,
              deferredAnchorFocusReference,
              deferredRowFocusNoteIdReference,
            );
            showToast("Note deleted");
          };
        try {
          await deleteNote(noteId, collectionId);
          applyDeletionSuccessSolid();
          return true;
        } catch (error) {
          showToast(errorMessage(error), "danger");
          return false;
        }
      },
      handleDeleteNote = async function handleDeleteNote(
        noteId: number,
      ): Promise<boolean> {
        const collectionId = currentCollectionId();
        if (collectionId === undefined || isConfirmOpen()) {
          return false;
        }
        return isDeleteNoteFlow(noteId, collectionId);
      },
      applyDeletedSelection = function applyDeletedSelection(
        ids: readonly number[],
      ): void {
        setNotes((current) => dropNotesAndRenumber(current, ids));
        selection.clearSelection();
        showToast(`${String(ids.length)} ${pluralNote(ids.length)} deleted`);
      },
      performDeleteSelection = async function performDeleteSelection(
        ids: readonly number[],
        collectionId: number,
      ): Promise<void> {
        const deleteRequests = ids.map(async (id) =>
            deleteNote(id, collectionId),
          ),
          removal = deleteFocusAfterRemoval(orderedNotes(), ids);
        try {
          await Promise.all(deleteRequests);
          applyDeletedSelection(ids);
          applyDeleteRemovalFocus(
            removal,
            deferredAnchorFocusReference,
            deferredRowFocusNoteIdReference,
          );
        } catch (error) {
          showToast(errorMessage(error), "danger");
        }
      },
      deleteSelectionFlow = async function deleteSelectionFlow(
        ids: readonly number[],
        collectionId: number,
        reportWorkStarted?: () => void,
      ): Promise<void> {
        const confirmed = await confirmation.confirm({
          ...noteDeletionConfirmModule.bulkDeleteConfirmationOptions(
            ids,
            orderedNotes(),
            selectedIdSet(),
          ),
          cancelLabel: "Cancel",
        });
        if (!confirmed) {
          return;
        }
        reportWorkStarted?.();
        await performDeleteSelection(ids, collectionId);
      },
      handleDeleteSelection = async function handleDeleteSelection(
        reportWorkStarted?: () => void,
      ): Promise<void> {
        const collectionId = currentCollectionId(),
          ids = selectedIds();
        if (collectionId === undefined || ids.length === 0 || isConfirmOpen()) {
          return;
        }
        setActionError("");
        await deleteSelectionFlow(ids, collectionId, reportWorkStarted);
      },
      handleCopyNote = function handleCopyNote(note: DomainTypes.Note): void {
        void copyNoteDetails(note)
          .then(() => {
            showToast("Note details copied");
          })
          .catch((error: unknown) => {
            showToast(errorMessage(error), "danger");
          });
      },
      applyRepaintPayload = function applyRepaintPayload(
        collectionId: number,
        payload: { readonly notes: readonly DomainTypes.Note[] },
      ): void {
        if (parametersCollectionId() === collectionId) {
          setNotes(payload.notes);
        }
      },
      repaintNotes = async function repaintNotes(): Promise<void> {
        const collectionId = currentCollectionId();
        if (collectionId === undefined) {
          return;
        }
        try {
          const payload = await getNotes(
            collectionId,
            COLLECTION_TABLE_NOTE_FIELDS,
          );
          applyRepaintPayload(collectionId, payload);
        } catch (error) {
          setActionError(errorMessage(error));
        }
      },
      closeTagsPanel = function closeTagsPanel(): void {
        tagVocabularyRequestReference.current += 1;
        setTagsOpen(false);
        setTagsError("");
        setTagVocabularyLoading(false);
        requestAnimationFrame(() => {
          tagsButtonReference.current?.focus();
        });
      },
      openTagsPanel = async function openTagsPanel(): Promise<void> {
        setTagVocabulary([]);
        setTagVocabularyError("");
        setTagsError("");
        setOwnershipOpen(false);
        setOwnershipError("");
        setTagsOpen(true);
        const collectionId = currentCollectionId(),
          requestId = tagVocabularyRequestReference.current + 1;
        tagVocabularyRequestReference.current = requestId;
        setTagVocabularyLoading(true);
        let payload: Awaited<ReturnType<typeof getTags>> | null = null,
          loadError: unknown = null,
          failed = false;
        try {
          payload = await getTags(collectionId);
        } catch (error) {
          failed = true;
          loadError = error;
        }
        if (tagVocabularyRequestReference.current !== requestId) {
          return;
        }
        if (failed) {
          setTagVocabularyError(errorMessage(loadError));
        } else if (payload !== null) {
          setTagVocabulary(payload.tags.map((tag) => tag.name));
        }
        setTagVocabularyLoading(false);
      },
      toggleTagsPanel = function toggleTagsPanel(): void {
        if (tagsOpen()) {
          closeTagsPanel();
          return;
        }
        void openTagsPanel();
      },
      closeOwnershipPanel = function closeOwnershipPanel(): void {
        setOwnershipOpen(false);
        setOwnershipError("");
        requestAnimationFrame(() => {
          ownershipButtonReference.current?.focus();
        });
      },
      openOwnershipPanel = function openOwnershipPanel(): void {
        setOwnershipError("");
        tagVocabularyRequestReference.current += 1;
        setTagsOpen(false);
        setTagsError("");
        setTagVocabularyLoading(false);
        setOwnershipOpen(true);
      },
      toggleOwnershipPanel = function toggleOwnershipPanel(): void {
        if (ownershipOpen()) {
          closeOwnershipPanel();
          return;
        }
        openOwnershipPanel();
      },
      applyTagsSuccess = async function applyTagsSuccess(
        ids: readonly number[],
        payload: { readonly notes: readonly DomainTypes.Note[] },
      ): Promise<void> {
        setNotes((current) => mergeNotePayload(current, payload));
        closeTagsPanel();
        showToast(
          `Tags updated on ${String(ids.length)} ${pluralNote(ids.length)}`,
        );
        await repaintNotes();
      },
      applyTags = async function applyTags(change: {
        readonly add: readonly string[];
        readonly remove: readonly string[];
      }): Promise<void> {
        const collectionId = currentCollectionId(),
          ids = selectedNotes().map((note) => note.id);
        if (
          collectionId === undefined ||
          ids.length === 0 ||
          tagsSaving() ||
          (change.add.length === 0 && change.remove.length === 0)
        ) {
          return;
        }
        setTagsError("");
        setTagsSaving(true);
        try {
          const payload = await updateNotesTags({
            add: change.add,
            collectionId,
            noteIds: ids,
            remove: change.remove,
          });
          await applyTagsSuccess(ids, payload);
        } catch (error) {
          setTagsError(errorMessage(error));
        } finally {
          setTagsSaving(false);
        }
      },
      clearAllTags = async function clearAllTags(
        tagNames: readonly string[],
      ): Promise<void> {
        if (tagsSaving() || tagNames.length === 0) {
          return;
        }
        const selectedCount = selectedNotes().length,
          expectedIds = selectedNotes()
            .map((note) => note.id)
            .toSorted((left, right) => left - right)
            .join(","),
          confirmed = await confirmation.confirm({
            body: "Every selected note loses every tag.",
            cancelLabel: "Cancel",
            confirmLabel: "Remove all tags",
            title: `Remove all tags from ${String(selectedCount)} ${pluralNote(selectedCount)}?`,
          });
        const currentIds = selection
          .selectedIds()
          .toSorted((left, right) => left - right)
          .join(",");
        if (confirmed && currentIds === expectedIds) {
          await applyTags({ add: [], remove: tagNames });
        }
      },
      applyOwnershipSuccess = async function applyOwnershipSuccess(
        ids: readonly number[],
        isOwned: boolean,
        payload: { readonly notes: readonly DomainTypes.Note[] },
      ): Promise<void> {
        setNotes((current) => mergeNotePayload(current, payload));
        closeOwnershipPanel();
        showToast(
          `Marked ${String(ids.length)} ${pluralNote(ids.length)} as ${ownershipWord(isOwned)}`,
        );
        await repaintNotes();
      },
      applyOwnership = async function applyOwnership(
        isOwned: boolean,
      ): Promise<void> {
        const collectionId = currentCollectionId(),
          ids = selectedNotes().map((note) => note.id);
        if (
          collectionId === undefined ||
          ids.length === 0 ||
          ownershipSaving()
        ) {
          return;
        }
        setOwnershipError("");
        setOwnershipSaving(true);
        try {
          const payload = await updateNotesOwned(collectionId, ids, isOwned);
          await applyOwnershipSuccess(ids, isOwned, payload);
        } catch (error) {
          setOwnershipError(errorMessage(error));
        } finally {
          setOwnershipSaving(false);
        }
      },
      openMove = function openMove(noteIds: readonly number[]): void {
        setMoveIds(noteIds);
      },
      closeMove = function closeMove(): void {
        setMoveIds(undefined);
      },
      handleMoveMoved = function handleMoveMoved(
        destinationCollectionId: number,
        movedCount: number,
      ): void {
        const sourceId = currentCollectionId(),
          sourceCollection = collections.collections.find(
            (entry) => entry.id === sourceId,
          ),
          destination = collections.collections.find(
            (entry) => entry.id === destinationCollectionId,
          );
        if (sourceId !== undefined && sourceCollection) {
          collections.setCollectionNoteCount(
            sourceId,
            Math.max(0, sourceCollection.note_count - movedCount),
          );
        }
        if (destination) {
          collections.setCollectionNoteCount(
            destinationCollectionId,
            destination.note_count + movedCount,
          );
        }
      },
      handleMoveStayed = function handleMoveStayed(
        message: string | undefined,
        movedIds: readonly number[],
      ): void {
        if (movedIds.length > 0) {
          setNotes((current) => dropNotesAndRenumber(current, movedIds));
        }
        selection.clearSelection();
        if (message !== undefined && message.length > 0) {
          showToast(message);
        }
      },
      { rowHandlers, rowActionsMenuMapRef } = useTableRowHandlers({
        applyTagFilter: function applyTagFilter(tagName, options) {
          handleConditionsChange((current) =>
            addTagCondition(current, tagName, options),
          );
        },
        copyNote: handleCopyNote,
        cursor: table.cursor,
        deleteNote: handleDeleteNote,
        editNote: openEditor,
        focusedRowIdRef: table.cursor.focusedRowIdRef,
        hideThumbPreview: thumbPreview.hideThumbPreview,
        insertNoteAfter: openCreateNote,
        lastRowFocusNoteIdRef: lastRowFocusNoteIdReference,
        mouseFocusSuppressRef: mouseFocusSuppressReference,
        moveNote: function moveNote(noteId) {
          openMove([noteId]);
        },
        openNote,
        reorderNote: handleReorderNote,
        showThumbPreview: thumbPreview.showThumbPreview,
        thumbPreviewElementMapRef: thumbPreview.thumbPreviewElementMapRef,
        toggleNote: selection.toggleNote,
      }),
      canMoveNotes = (): boolean => collections.collections.length > 1,
      footerSummary = (): string => {
        const effectiveSort = sortKey() ?? defaultSortKey,
          sortLabel = getTableColumn(effectiveSort)?.label ?? "#",
          selectedCount = selectedIds().length;
        return `Showing ${String(orderedNotes().length)} of ${allNotesScreenModel.noteCountLabel(notes().length)} · sorted by ${sortLabel} ${allNotesScreenModel.allNotesSortWord(sortDirection())}${table.find.status()}${selectedSuffix(selectedCount)}`;
      },
      tableEmptyContent = function tableEmptyContent(): JSX.Element {
        return (
          <TableEmptyContent
            hasActiveFilters={conditions().length > 0}
            isCollectionEditing={properties.mode === "edit"}
            isNewCollection={isNewCollection()}
            noCollections={collections.collections.length === 0}
            notesCount={notes().length}
            onClearFilters={(): void => {
              setConditions([]);
            }}
            onCreateNote={(): void => {
              openCreateNote();
            }}
          />
        );
      },
      canReorderSelection = function canReorderSelection(
        direction: "down" | "up",
      ): boolean {
        const run = selectedRun();
        if (!run || !reorderRail()) {
          return false;
        }
        if (direction === "up") {
          return run.start > 0;
        }
        return run.end < orderedNotes().length - 1;
      },
      isSelectionContiguous = (): boolean => selectedRun() !== undefined,
      handleResetView = function handleResetView(): void {
        setConditions([]);
        selection.clearSelection();
        tableState.setState(withDefaultSortState);
      },
      handleToggleSort = function handleToggleSort(key: string): void {
        tableState.setState((current) => {
          let direction: DomainTypes.SortDirection = "asc";
          if (current.sortKey === key && current.sortDirection === "asc") {
            direction = "desc";
          }
          return { ...current, sortDirection: direction, sortKey: key };
        });
      },
      restoreColumn = function restoreColumn(
        key: string,
        current: DomainTypes.VisibleTableState,
      ): void {
        const restored = restoredColumnKeys(key, current.visibleColumnKeys);
        tableState.setState((state) => withColumns(state, restored));
      },
      dropColumnConditions = function dropColumnConditions(key: string): void {
        if (conditions().some((condition) => condition.field === key)) {
          setConditions((existing) =>
            existing.filter((condition) => condition.field !== key),
          );
        }
      },
      saveColumnState = function saveColumnState(
        current: DomainTypes.VisibleTableState,
        key: string,
        remaining: readonly string[],
      ): void {
        let nextSortKey = current.sortKey,
          nextSortDirection = current.sortDirection;
        if (nextSortKey === key) {
          const fallback = tableColumns
            .filter((entry) => !entry.hideable || remaining.includes(entry.key))
            .find((entry) => entry.sortable);
          nextSortKey = fallback?.key ?? defaultSortKey;
          nextSortDirection = "asc";
        }
        const applyState = function applyState(
          state: DomainTypes.VisibleTableState,
        ): DomainTypes.VisibleTableState {
          return {
            ...state,
            sortDirection: nextSortDirection,
            sortKey: nextSortKey,
            visibleColumnKeys: remaining,
          };
        };
        tableState.setState(applyState);
      },
      removeColumn = function removeColumn(
        key: string,
        current: DomainTypes.VisibleTableState,
      ): void {
        const remaining = current.visibleColumnKeys.filter(
            (currentKey) => currentKey !== key,
          ),
          keepsData = remaining.some((currentKey) =>
            isDataColumnKey(currentKey),
          );
        if (!keepsData) {
          return;
        }
        dropColumnConditions(key);
        saveColumnState(current, key, remaining);
      },
      toggleColumnVisibility = function toggleColumnVisibility(
        key: string,
        current: DomainTypes.VisibleTableState,
      ): void {
        if (!current.visibleColumnKeys.includes(key)) {
          restoreColumn(key, current);
          return;
        }
        removeColumn(key, current);
      },
      handleToggleColumn = function handleToggleColumn(key: string): void {
        const column = tableColumns.find((entry) => entry.key === key);
        if (column?.hideable !== true) {
          return;
        }
        toggleColumnVisibility(key, tableState.state());
      },
      hideableDataColumns = hideableColumns,
      collectionName = (): string => collectionEditing.currentName,
      loadErrorText = (): string => collections.collectionsError || loadError(),
      isLoading = (): boolean => collections.loadingCollections || loading(),
      isNotFound = function isNotFound(): boolean {
        return isCollectionRouteMissing({
          collection: collection(),
          collectionId: Number(parameters.id),
          collectionsError: collections.collectionsError,
          isNew: isNewCollection(),
          loadingCollections: collections.loadingCollections,
        });
      },
      canResetView = function canResetView(): boolean {
        return (
          conditions().length > 0 ||
          sortKey() !== defaultSortKey ||
          sortDirection() !== "asc" ||
          selectedIds().length > 0
        );
      },
      footerHint = function footerHint(): JSX.Element | undefined {
        const hint = reorderHint();
        if (hint === undefined || hint.length === 0) {
          return undefined;
        }
        return <span class="table-footer-segment">{hint}</span>;
      },
      footerAnnouncer = function footerAnnouncer(): JSX.Element {
        return (
          <p aria-atomic="true" aria-live="polite" class="table-announcer">
            {reorderAnnouncement()}
          </p>
        );
      },
      footerStatus = function footerStatus(): JSX.Element | undefined {
        if (reorderLoading()) {
          return (
            <span class="table-footer-status">Saving manual order...</span>
          );
        }
        const undo = reorderUndo();
        if (undo !== undefined && reorderUndoAvailable()) {
          return (
            <span class="table-footer-status">
              Moved to position {undo.position}
              <span aria-hidden="true"> · </span>
              <button
                class="table-footer-undo"
                onClick={(): void => {
                  handleUndoReorder();
                }}
                title="Restore the order from before the last move"
                type="button"
              >
                Undo
              </button>
            </span>
          );
        }
        return undefined;
      },
      selectedIdSetValue = (): ReadonlySet<number> => selectedIdSet(),
      handleRetry = function handleRetry(): void {
        if (collections.collectionsError) {
          void collections.refreshCollections();
          return;
        }
        reload();
      },
      closeOverlayEditor = function closeOverlayEditor(): void {
        guardEditorExit(closeEditor);
      },
      handleEditorSaved = function handleEditorSaved(
        result: SaveSuccessResult,
      ): void {
        editorDirtyReference.current = false;
        const movedToCollection = result.collection,
          currentSlideshowRoute = route(),
          isSlideshowRouteActive = currentSlideshowRoute.kind === "slideshow";
        if (movedToCollection) {
          setNotes((current) =>
            dropNotesAndRenumber(current, [result.note.id]),
          );
          selection.setSelectedIds((current) =>
            current.filter((id) => id !== result.note.id),
          );
          showToast(result.message ?? `Moved to ${movedToCollection.name}.`);
        } else if (result.reorderedNotes) {
          setNotes(result.reorderedNotes);
        } else {
          setNotes((current) => {
            if (current.some((note) => note.id === result.note.id)) {
              return current.map((note) =>
                note.id === result.note.id ? result.note : note,
              );
            }
            return [...current, result.note];
          });
        }
        if (result.intent === "stay" && !movedToCollection) {
          if (isSlideshowRouteActive) {
            replaceHash(
              buildTableHash({
                ...currentSlideshowRoute,
                kind: "slideshow",
                noteId: result.note.id,
                overlayCreate: false,
                overlayEdit: true,
              }),
            );
          } else {
            replaceHash(
              buildTableHash({ kind: "edit", noteId: result.note.id }),
            );
          }
          return;
        }
        if (!movedToCollection && isSlideshowRouteActive) {
          replaceHash(
            buildTableHash({
              ...currentSlideshowRoute,
              kind: "slideshow",
              noteId: result.note.id,
              overlayCreate: false,
              overlayEdit: false,
            }),
          );
          return;
        }
        deferredRowFocusNoteIdReference.current = result.note.id;
        replaceHash("");
      },
      handleAddBeforeEditingNote = function handleAddBeforeEditingNote(): void {
        const targetId = editingNoteId();
        if (targetId === undefined) {
          return;
        }
        const currentRoute = route();
        guardEditorExit(() => {
          if (currentRoute.kind === "slideshow") {
            openCreateNoteOverSlideshowAt(targetId, currentRoute);
            return;
          }
          openCreateNoteBefore(targetId);
        });
      },
      handleDeleteEditingNote =
        async function handleDeleteEditingNote(): Promise<void> {
          const targetId = editingNoteId();
          if (targetId === undefined) {
            return;
          }
          const wasDirty = editorDirtyReference.current;
          editorDirtyReference.current = false;
          const deleted = await handleDeleteNote(targetId);
          if (!deleted) {
            editorDirtyReference.current = wasDirty;
          }
        },
      navigateToAdjacentEdit = function navigateToAdjacentEdit(
        nextNoteId: number | undefined,
        currentRoute: TableRoute,
      ): void {
        if (nextNoteId === undefined || nextNoteId === 0) {
          return;
        }
        editorDirtyReference.current = false;
        if (currentRoute.kind === "slideshow") {
          replaceHash(
            buildTableHash({
              ...currentRoute,
              kind: "slideshow",
              noteId: nextNoteId,
              overlayEdit: true,
            }),
          );
          return;
        }
        replaceHash(buildTableHash({ kind: "edit", noteId: nextNoteId }));
      },
      handleEditorNavigate = function handleEditorNavigate(
        targetNoteId: number | undefined,
      ): void {
        const currentRoute = route();
        guardEditorExit(() => {
          navigateToAdjacentEdit(targetNoteId, currentRoute);
        });
      },
      handleEditorNavigateNext = function handleEditorNavigateNext(): void {
        handleEditorNavigate(editorState().nextEditingNoteId);
      },
      handleEditorNavigatePrevious =
        function handleEditorNavigatePrevious(): void {
          handleEditorNavigate(editorState().previousEditingNoteId);
        },
      jumpEditorToPosition = function jumpEditorToPosition(
        position: number,
      ): void {
        const target = editorState().editorList.at(position - 1);
        if (!target) {
          return;
        }
        const targetId = target.id;
        const currentRoute = route();
        guardEditorExit(() => {
          navigateToAdjacentEdit(targetId, currentRoute);
        });
      },
      resetEditorOverlayScroll = function resetEditorOverlayScroll(): void {
        if (editorOverlayReference.current) {
          Reflect.set(editorOverlayReference.current, "scrollTop", 0);
        }
      },
      renderNoteEditorOverlay = function renderNoteEditorOverlay(
        isCreating: boolean,
      ): JSX.Element {
        return (
          <section
            class="edit-note-overlay"
            ref={(element: LockedHTMLElement | null): void => {
              editorOverlayReference.current = element;
            }}
          >
            <div class="edit-note-overlay-frame">
              <NoteEditForm
                cancelLabel="Close"
                currentNotePosition={
                  isCreating
                    ? undefined
                    : editorState().currentEditingNotePosition
                }
                initialPositionMode={editorState().createPositionMode}
                initialPositionReferenceId={
                  editorState().createPositionReferenceId
                }
                nextNoteId={editorState().nextEditingNoteId}
                noteId={isCreating ? undefined : editingNoteId()}
                onAddBefore={handleAddBeforeEditingNote}
                onCancel={closeOverlayEditor}
                onDelete={isCreating ? undefined : handleDeleteEditingNote}
                onDirtyChange={(isDirty) => {
                  editorDirtyReference.current = isDirty;
                }}
                onImagePreviewChange={(isOpen) => {
                  imagePreviewOpenReference.current = isOpen;
                }}
                onJumpToPosition={jumpEditorToPosition}
                onNavigateNext={handleEditorNavigateNext}
                onNavigatePrevious={handleEditorNavigatePrevious}
                onReady={resetEditorOverlayScroll}
                onSaveSuccess={handleEditorSaved}
                overlay
                previousNoteId={editorState().previousEditingNoteId}
                selectedCollectionId={currentCollectionId()}
                shortcutsDisabled={isConfirmOpen()}
                totalNotesInView={editorState().totalNotesInEditorList}
              />
            </div>
          </section>
        );
      },
      handleMoveSelection = function handleMoveSelection(): void {
        const selected = new Set(selectedIds()),
          ids = orderedNotes()
            .filter((note) => selected.has(note.id))
            .map((note) => note.id);
        if (ids.length > 0) {
          openMove(ids);
        }
      },
      bulkBarExitNoteId = function bulkBarExitNoteId(): number | undefined {
        const active = table.cursor.activeNoteId();
        if (
          active !== undefined &&
          orderedNotes().some((note) => note.id === active)
        ) {
          return active;
        }
        return selection.selectedIds().at(-1);
      },
      focusRowControlByNoteId = function focusRowControlByNoteId(
        noteId: number | undefined,
        selector: string,
      ): void {
        if (
          noteId === undefined ||
          orderedNotes().every((note) => note.id !== noteId)
        ) {
          focusAnchorReference.current?.focus({ preventScroll: true });
          return;
        }
        table.cursor.requestFocus(noteId, { selector });
      },
      bulkBarModel = {
        barRef: bulkBarReference,
        get canMove(): boolean {
          return canMoveNotes();
        },
        get canMoveSelectionDown(): boolean {
          return canReorderSelection("down");
        },
        get canMoveSelectionUp(): boolean {
          return canReorderSelection("up");
        },
        get canReorder(): boolean {
          return reorderRail();
        },
        onClear: selection.clearSelection,
        onDelete: async function onDelete(
          reportWorkStarted?: () => void,
        ): Promise<void> {
          await handleDeleteSelection(reportWorkStarted);
        },
        onLeaveBackward: (): void => {
          selection.selectionTabArmedRef.current = false;
          focusRowControlByNoteId(
            bulkBarExitNoteId(),
            'button[aria-haspopup="menu"]',
          );
        },
        onLeaveForward: (): void => {
          selection.selectionTabArmedRef.current = false;
          focusRowControlByNoteId(
            bulkBarExitNoteId(),
            'input[type="checkbox"]',
          );
        },
        onMove: handleMoveSelection,
        onMoveSelectionDown: (): void => {
          moveSelection(1);
        },
        onMoveSelectionUp: (): void => {
          moveSelection(-1);
        },
        onOwnership: toggleOwnershipPanel,
        onTags: toggleTagsPanel,
        ownershipButtonRef: ownershipButtonReference,
        get ownershipOpen(): boolean {
          return ownershipOpen();
        },
        get ownershipSaving(): boolean {
          return ownershipSaving();
        },
        get reorderLoading(): boolean {
          return reorderLoading();
        },
        get selectedCount(): number {
          return selectedIds().length;
        },
        get selectionContiguous(): boolean {
          return isSelectionContiguous();
        },
        tagsButtonRef: tagsButtonReference,
        get tagsOpen(): boolean {
          return tagsOpen();
        },
        get tagsSaving(): boolean {
          return tagsSaving();
        },
      },
      handleEditorEscape = function handleEditorEscape(
        event: KeyboardEvent,
      ): void {
        if (blurEditableEditorField(editorOverlayReference.current)) {
          return;
        }
        event.preventDefault();
        guardEditorExit(closeEditor);
      },
      handleEscape = function handleEscape(event: KeyboardEvent): void {
        if (
          event.key !== "Escape" ||
          isConfirmOpen() ||
          imagePreviewOpenReference.current
        ) {
          return;
        }
        if (moveIds() !== undefined) {
          closeMove();
          return;
        }
        if (isEditorOverlayOpen()) {
          handleEditorEscape(event);
          return;
        }
        if (!isSlideshowOpen()) {
          return;
        }
        event.preventDefault();
        closeSlideshow();
      },
      loadEffectInput = function loadEffectInput(): {
        readonly collectionId: number | undefined;
        readonly collectionsError: string;
        readonly loadingCollections: boolean;
        readonly token: number;
      } {
        return {
          collectionId: parametersCollectionId(),
          collectionsError: collections.collectionsError,
          loadingCollections: collections.loadingCollections,
          token: reloadToken(),
        };
      },
      countSyncInput = function countSyncInput(): {
        readonly count: number;
        readonly id: number | undefined;
        readonly loading: boolean;
      } {
        return {
          count: collectionNoteCount(),
          id: parametersCollectionId(),
          loading: loading(),
        };
      },
      pruneInput = function pruneInput(): {
        readonly collectionIds: readonly number[];
        readonly collectionsError: string;
        readonly loadingCollections: boolean;
      } {
        return {
          collectionIds: collections.collections.map((entry) => entry.id),
          collectionsError: collections.collectionsError,
          loadingCollections: collections.loadingCollections,
        };
      };

    createEffect(loadEffectInput, (input): (() => void) | undefined => {
      if (input.collectionId === undefined) {
        setLoading(false);
        setLoadError("");
        setNotes([]);
        return undefined;
      }
      if (input.loadingCollections) {
        setLoading(true);
        return undefined;
      }
      if (input.collectionsError) {
        setLoading(false);
        return undefined;
      }
      let isActive = true;
      setLoading(true);
      setLoadError("");
      void getNotes(input.collectionId, COLLECTION_TABLE_NOTE_FIELDS)
        .then((payload) => {
          if (isActive) {
            setNotes(payload.notes);
          }
        })
        .catch((error: unknown) => {
          if (!isActive) {
            return;
          }
          if (!reportConnectionFailure(errorReason(error))) {
            setLoadError(errorMessage(error));
          }
        })
        .finally(() => {
          if (isActive) {
            setLoading(false);
          }
        });
      return (): void => {
        isActive = false;
      };
    });

    createEffect(countSyncInput, (state) => {
      if (state.id !== undefined && !state.loading) {
        collections.setCollectionNoteCount(state.id, state.count);
      }
    });

    createEffect(pruneInput, (state) => {
      if (state.loadingCollections || state.collectionsError) {
        return;
      }
      pruneTableStates(state.collectionIds);
    });

    createEffect(
      () => {
        return {
          hash: location.hash,
          pathname: location.pathname,
          search: location.search,
          state: location.state,
        };
      },
      (current) => {
        const handoff = handoffStateFor(current.state);
        if (handoff === undefined) {
          return;
        }
        if (handoff.toast !== undefined) {
          showToast(handoff.toast);
        }
        const highlightIds = handoff.highlightNoteIds;
        setPendingHighlightNoteIds(
          highlightIds !== undefined && highlightIds.length > 0
            ? [...highlightIds]
            : undefined,
        );
        tableState.setState(withDefaultSortState);
        navigate(`${current.pathname}${current.search}${current.hash}`, {
          replace: true,
          state: undefined,
        });
      },
    );

    let previousCollectionId: number | undefined = -1;
    createEffect(
      () => parametersCollectionId(),
      (nextId) => {
        if (previousCollectionId === -1) {
          previousCollectionId = nextId;
          return;
        }
        previousCollectionId = nextId;
        setConditions([]);
        selection.clearSelection();
        setActionError("");
        clearCollectionReorderState();
        tagVocabularyRequestReference.current += 1;
        setTagsOpen(false);
        setTagsError("");
        setTagVocabulary([]);
        setTagVocabularyError("");
        setTagVocabularyLoading(false);
        setOwnershipOpen(false);
        setOwnershipError("");
        closeMove();
      },
    );

    let previousSelectedIdsKey = "";
    createEffect(
      () => selectedIds().join(","),
      (key) => {
        if (previousSelectedIdsKey === key) {
          return;
        }
        previousSelectedIdsKey = key;
        tagVocabularyRequestReference.current += 1;
        setTagsOpen(false);
        setTagsError("");
        setTagVocabularyLoading(false);
        setOwnershipOpen(false);
        setOwnershipError("");
      },
    );

    createEffect(
      () => isConfirmOpen(),
      (open) => {
        confirmOpenReference.current = open;
      },
    );

    useTableFocusGlue({
      allVisibleSelected: selection.allVisibleSelected,
      clearPendingHighlightNoteIds: (): void => {
        setPendingHighlightNoteIds(undefined);
      },
      clearRowCursor: table.cursor.clearRowCursor,
      cursor: table.cursor,
      deferredAnchorFocusRef: deferredAnchorFocusReference,
      deferredRowFocusNoteIdRef: deferredRowFocusNoteIdReference,
      editorCloseFocusRef: editorCloseFocusReference,
      editorOverlayOpen: isEditorOverlayOpen,
      escapeResumeNoteIdRef: escapeResumeNoteIdReference,
      focusRestoreNoteIdRef: focusRestoreNoteIdReference,
      focusRowByNoteId: table.cursor.focusRowByNoteId,
      focusTableAnchor: (): void => {
        focusAnchorReference.current?.focus({ preventScroll: true });
      },
      lastRowFocusNoteIdRef: lastRowFocusNoteIdReference,
      loading,
      orderKey: function orderKey(): string {
        return JSON.stringify({
          collection: collectionKey() ?? "new",
          conditions: conditions(),
          sortDirection: sortDirection(),
          sortKey: sortKey() ?? "",
        });
      },
      orderedNotes,
      pendingHighlightNoteIds,
      pendingSlideshowLandingRef: slideshow.pendingSlideshowLandingRef,
      resetColumnScroll: table.columnPan.resetColumnScroll,
      scrollResetKey: () => collectionKey() ?? "new",
      selectAllRef: selectAllReference,
      selectionTabArmedRef: selection.selectionTabArmedRef,
      slideshowActive: isSlideshowOpen,
      someVisibleSelected: selection.someVisibleSelected,
      tableFocusAnchorRef: focusAnchorReference,
      tableScrollRef: table.cursor.scrollRef,
    });

    useTableShortcuts({
      allowCreateNote: () => !isNewCollection(),
      bulkBarRef: bulkBarReference,
      canRenameCollection: (): boolean => {
        const hasCollection = collection() !== undefined;
        return (
          hasCollection &&
          properties.mode !== "edit" &&
          !collectionEditing.renamingCollection
        );
      },
      canReorder: (): boolean => reorderRail() && !reorderLoading(),
      cancelCollectionRename: collectionEditing.cancelCollectionRename,
      clearFilters: (): void => {
        setConditions([]);
      },
      clearRowCursor: table.cursor.clearRowCursor,
      clearSelection: selection.clearSelection,
      columnPan: table.columnPan,
      confirmOpenRef: confirmOpenReference,
      copyNote: handleCopyNote,
      cursor: table.cursor,
      deleteNote: (noteId): void => {
        void handleDeleteNote(noteId);
      },
      editorOverlayOpen: isEditorOverlayOpen,
      escapeResumeNoteIdRef: escapeResumeNoteIdReference,
      filterBarRef: filterBarReference,
      find: table.find,
      focusRowByNoteId: table.cursor.focusRowByNoteId,
      focusTableAnchor: (): void => {
        focusAnchorReference.current?.focus({ preventScroll: true });
      },
      focusedRowIdRef: table.cursor.focusedRowIdRef,
      hasActiveFilters: () => conditions().length > 0,
      isCollectionEditing: (): boolean => {
        const isEditMode = properties.mode === "edit";
        return isEditMode && !isNewCollection();
      },
      onCancelCollectionEdit: collectionEditing.handleCancel,
      onKeyboardReorder: handleKeyboardReorder,
      onReorderBlock: (hint) => {
        announceReorderBlock(hint);
        if (hint !== undefined && hint.length > 0) {
          showToast(hint, "info");
        }
      },
      openCreateNote: (): void => {
        openCreateNote();
      },
      openCreateNoteAfter: openCreateNote,
      openEditor,
      openSlideshow: (noteId): void => {
        const target = noteId ?? table.cursor.activeNoteId();
        if (target !== undefined) {
          openSlideshow(target);
        }
      },
      orderedNotes,
      renamingCollection: (): boolean => collectionEditing.renamingCollection,
      reorderHint,
      reorderRail,
      reorderSaveInFlightRef: reorderSaveInFlightReference,
      rowActionsMenuMapRef,
      savingCollectionRename: (): boolean =>
        collectionEditing.savingCollectionRename,
      selectAllRef: selectAllReference,
      selectedIdsRef: selection.selectedIdsRef,
      selectionTabArmedRef: selection.selectionTabArmedRef,
      setShowShortcutsHelp: (isOpen: boolean): void => {
        setShowShortcutsHelp(isOpen);
      },
      showShortcutsHelp,
      slideshowActive: isSlideshowOpen,
      startCollectionRename: collectionEditing.startCollectionRename,
      tableFocusAnchorRef: focusAnchorReference,
      tableScreenRef: tableScreenReference,
      tableShellRef: tableShellReference,
    });

    onCleanup(flushPendingReorderOnUnmount);

    onSettled((): (() => void) => {
      clearLegacyTableState();
      addEventListener("keydown", handleEscape);
      return (): void => {
        removeEventListener("keydown", handleEscape);
      };
    });

    return (
      <section
        class={`screen-stack showcase-screen collection-screen collection-screen--${properties.mode}`}
        ref={(element: LockedHTMLElement | null): void => {
          tableScreenReference.current = element;
        }}
      >
        <TableThumbPreview
          onError={handleThumbPreviewError}
          rowModelsByNoteId={table.rowModelsByNoteId}
          thumbPreviewRef={thumbPreview.thumbPreviewRef}
          thumbPreviewState={thumbPreviewState}
        />
        <Show when={isNotFound()}>
          <div class="panel">
            <div class="showcase-empty-box">
              <p class="showcase-empty-title">Collection not found.</p>
              <p class="showcase-empty-text muted">
                This collection no longer exists.
              </p>
              <div class="showcase-empty-actions">
                <a class="button" href={CATALOG_ROUTES.collections}>
                  View collections
                </a>
              </div>
            </div>
          </div>
        </Show>
        <Show when={!isNotFound()}>
          <section class="screen-stack">
            <div class="screen-body" inert={isInertBody()}>
              <CollectionHeading model={collectionEditing} />
              <Show when={loadErrorText()}>
                <div class="panel">
                  <TableLoadErrorBody
                    error={loadErrorText()}
                    errorTitle="Couldn’t load this collection’s notes."
                    onRetry={handleRetry}
                  />
                </div>
              </Show>
              <Show when={!loadErrorText() && isLoading()}>
                <div class="panel">
                  <TableLoadingBody detail="Reading the notes stored on this device." />
                </div>
              </Show>
              <Show when={!loadErrorText() && !isLoading()}>
                <Show when={actionError()}>
                  <p class="error-text" role="alert">
                    {actionError()}
                  </p>
                </Show>
                <TablePerformanceBoundary>
                  <NotesTableView
                    ariaLabel={`${collectionName()} table`}
                    bulkBar={<CollectionBulkBar model={bulkBarModel} />}
                    canMove={canMoveNotes()}
                    canReorder={reorderRail() && !reorderLoading()}
                    canResetView={canResetView()}
                    columns={visibleColumns()}
                    conditions={conditions()}
                    dragStateRef={dragStateReference}
                    emptyContent={tableEmptyContent()}
                    emptyView={orderedNotes().length === 0}
                    filterBarHandleRef={filterBarReference}
                    focusAnchorRef={focusAnchorReference}
                    footerAnnouncer={footerAnnouncer()}
                    footerHint={footerHint()}
                    footerStatus={footerStatus()}
                    footerSummary={footerSummary()}
                    handlers={rowHandlers}
                    hideableColumns={hideableDataColumns}
                    lastVisibleDataColumnKey={lastVisibleDataColumnKey()}
                    loading={false}
                    notes={orderedNotes()}
                    onCloseShortcuts={(): void => {
                      setShowShortcutsHelp(false);
                    }}
                    onConditionsChange={handleConditionsChange}
                    onFirstRow={table.cursor.focusFirstRow}
                    onResetView={handleResetView}
                    onReorder={handleReorder}
                    onToggleColumn={handleToggleColumn}
                    railStart={
                      <Show
                        when={properties.mode !== "edit" && !isNewCollection()}
                      >
                        <AddNoteButton
                          disabled={isLoading()}
                          onClick={(): void => {
                            openCreateNote();
                          }}
                          shortcut="a"
                        />
                      </Show>
                    }
                    reorderRail={reorderRail()}
                    resetTitle="Clears filters, sort and selection — keeps your columns"
                    rowsPending={false}
                    searchColumns={searchColumns()}
                    selectAllRef={selectAllReference}
                    selectedIdSet={selectedIdSetValue()}
                    shellRef={tableShellReference}
                    showShortcutsHelp={showShortcutsHelp()}
                    showToolbar={collections.collections.length > 0}
                    sortDirection={sortDirection()}
                    sortKey={sortKey()}
                    table={table}
                    tagNames={collectTagNames(notes())}
                    toggleAllVisible={selection.toggleAllVisible}
                    toggleSort={handleToggleSort}
                    visibleColumnKeys={visibleColumnKeys()}
                  />
                </TablePerformanceBoundary>
              </Show>
            </div>
          </section>
        </Show>
        <Show when={isCreatingNote()}>{renderNoteEditorOverlay(true)}</Show>
        <Show when={editingNoteId()}>{renderNoteEditorOverlay(false)}</Show>
        <Show when={isSlideshowOpen()}>
          <Slideshow
            collectionName={collection()?.name}
            currentIndex={slideshow.slideshowIndex}
            filterConditions={slideshow.slideshowFilterConditions}
            keyboardDisabled={isEditorOverlayOpen()}
            notes={slideshow.slideshowNotes}
            onAdd={openCreateNoteOverSlideshow}
            onChangeIndex={slideshow.changeSlideshowIndex}
            onClose={closeSlideshow}
            onClosePreview={slideshow.closePreview}
            onCopy={(message): void => {
              showToast(message, "danger");
            }}
            onEdit={openEditor}
            onJump={(position): void => {
              slideshow.changeSlideshowIndex(position - 1);
            }}
            onJumpPreview={slideshow.jumpToPreview}
            onMovePreview={slideshow.movePreview}
            onOpenPreview={slideshow.openPreview}
            onPreviewEnd={(): boolean => slideshow.jumpPreview("end")}
            onPreviewStart={(): boolean => slideshow.jumpPreview("start")}
            previewKind={route().previewKind}
          />
        </Show>
        <Show when={tagsOpen() && selectedNotes().length > 0}>
          <BulkTagPanel
            anchor={bulkBarReference.current ?? undefined}
            error={tagsError()}
            notes={selectedNotes()}
            onApply={(change): void => {
              void applyTags(change);
            }}
            onClearAll={(tagNames): void => {
              void clearAllTags(tagNames);
            }}
            onClose={(): void => {
              closeTagsPanel();
            }}
            saving={tagsSaving()}
            vocabulary={tagVocabulary()}
            vocabularyError={tagVocabularyError()}
            vocabularyLoading={tagVocabularyLoading()}
          />
        </Show>
        <Show when={ownershipOpen() && selectedNotes().length > 0}>
          <BulkOwnershipPanel
            anchor={bulkBarReference.current ?? undefined}
            error={ownershipError()}
            notes={selectedNotes()}
            onApply={(isOwned): void => {
              void applyOwnership(isOwned);
            }}
            onClose={(): void => {
              closeOwnershipPanel();
            }}
            saving={ownershipSaving()}
          />
        </Show>
        <Show
          when={moveIds() !== undefined && currentCollectionId() !== undefined}
        >
          <MoveNotesDialog
            collections={collections.collections}
            currentCollectionId={currentCollectionId() ?? 0}
            noteIds={moveIds() ?? []}
            onClose={closeMove}
            onMoved={handleMoveMoved}
            onStayed={handleMoveStayed}
          />
        </Show>
        {confirmation.dialog}
      </section>
    );
  };

export default CollectionScreen;
