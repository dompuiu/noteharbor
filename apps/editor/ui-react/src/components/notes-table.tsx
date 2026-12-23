import {
  type Dispatch,
  type JSX,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type NavigateFunction,
  useLocation,
  useNavigate,
} from "react-router-dom";
import noteRunsModule, { type NoteRun } from "../lib/note-runs";
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "../lib/table-route";
import useTableSlideshow, {
  type PendingSlideshowLanding,
} from "../lib/use-table-slideshow";
import AddNoteButton from "./add-note-button";
import NotesTableBody from "./notes-table-body";
import type { NotesTableController } from "./notes-table-view";
import NotesTableLayers from "./notes-table-layers";
import type UiTypes from "../types/ui";
import chooseLazy from "../lib/choose-lazy";
import confirmDialogModule from "./confirm-dialog";
import isEmptyLibrary from "../lib/library-state";
import tableColumnsModule from "../lib/table-columns";
import toastModule from "./toast";
import useBulkNoteEditing from "../lib/use-bulk-note-editing";
import useCollectionRename from "../lib/use-collection-rename";
import useNoteEditorController from "../lib/use-note-editor-controller";
import useNoteView from "../lib/use-note-view";
import useNotesTable from "../lib/use-notes-table";
import useTableCommands from "../lib/use-table-commands";
import useTableDragScroll from "../lib/use-table-drag-scroll";
import useTableFilters from "../lib/use-table-filters";
import useTableFocusGlue from "../lib/use-table-focus-glue";
import useTableNoteDeletion from "../lib/use-table-note-deletion";
import useTableNotes from "../lib/use-table-notes";
import useTableReferences from "../lib/use-table-references";
import useTableReorder from "../lib/use-table-reorder";
import useTableRowHandlers from "../lib/use-table-row-handlers";
import useTableSelection from "../lib/use-table-selection";
import useTableShortcuts from "../lib/use-table-shortcuts";
import useTableViewState from "../lib/use-table-view-state";
import useThumbPreview from "../lib/use-thumb-preview";
import type useVirtualizer from "../lib/use-virtualizer";

import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import type DomainTypes from "../types/domain";
import type NotesTableProperties from "./notes-table.types";
import type { SaveSuccessResult } from "../lib/note-form";
import type TableViewTypes from "../types/table-view";

interface NotesTableHandoffState {
  readonly highlightNoteIds?: number[];
  readonly toast?: ReactNode;
}

interface NotesTableLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  readonly state: unknown;
}

const { conditionsFromRoute, emptyTableRoute, parseTableHash } =
    tableRouteModule,
  { hideableColumns } = tableColumnsModule,
  { selectedRunFor } = noteRunsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  isNotesTableHandoffState = function isNotesTableHandoffState(
    value: unknown,
  ): value is NotesTableHandoffState {
    if (value == undefined || typeof value !== "object") {
      return false;
    }
    if (!("highlightNoteIds" in value) || value.highlightNoteIds == undefined) {
      return true;
    }
    return (
      Array.isArray(value.highlightNoteIds) &&
      value.highlightNoteIds.every((id: unknown) => typeof id === "number")
    );
  },
  handoffStateFor = function handoffStateFor(
    value: unknown,
  ): NotesTableHandoffState | undefined {
    if (isNotesTableHandoffState(value)) {
      return value;
    }
    return undefined;
  },
  clearCursorSelection = function clearCursorSelection(
    focusedRowIdReference: LockedReferenceObject<number | undefined>,
    setActiveNoteId: NotesTableController["cursor"]["setActiveNoteId"],
  ): void {
    Reflect.set(focusedRowIdReference, "current", undefined);
    setActiveNoteId(undefined);
  },
  useNotesTableData = function useNotesTableData({
    collectionId,
    collections,
    collectionsError,
    currentRoute,
    initialRoute,
    loadingCollections,
    location,
    onNoteCountChange,
  }: Readonly<
    Pick<
      NotesTableProperties,
      | "collectionId"
      | "collections"
      | "collectionsError"
      | "loadingCollections"
      | "onNoteCountChange"
    >
  > & {
    readonly currentRoute: TableRoute;
    readonly initialRoute: TableRoute;
    readonly location: NotesTableLocation;
  }): {
    readonly actionError: string;
    readonly applyTagFilter: (
      tagName: string,
      options?: { readonly replace?: boolean },
    ) => void;
    readonly bulkBarRef: LockedReferenceObject<LockedHTMLDivElement | null>;
    readonly bumpCollectionNoteCount: (
      destinationCollectionId: number,
      delta: number,
    ) => void;
    readonly clearAllFilters: () => void;
    readonly clearFiltersAndResetDraft: () => void;
    readonly conditions: readonly DomainTypes.FilterCondition[];
    readonly currentRoute: TableRoute;
    readonly deferredAnchorFocusRef: LockedReferenceObject<boolean>;
    readonly deferredRowFocusNoteIdRef: LockedReferenceObject<
      number | undefined
    >;
    readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
    readonly editorCloseFocusRef: LockedReferenceObject<
      { readonly noteId: number | undefined } | undefined
    >;
    readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
    readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
    readonly filterBarRef: LockedReferenceObject<{
      readonly focus: () => void;
      readonly reset: () => void;
    } | null>;
    readonly focusRestoreNoteIdRef: LockedReferenceObject<number | undefined>;
    readonly handleConditionsChange: (
      next: TableViewTypes.ConditionsUpdater,
    ) => void;
    readonly hasActiveFilters: boolean;
    readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
    readonly loadError: string;
    readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
    readonly loading: boolean;
    readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
    readonly location: NotesTableLocation;
    readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
    readonly navigate: NavigateFunction;
    readonly notes: readonly DomainTypes.Note[];
    readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
    readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
    readonly pendingHighlightNoteIdsRef: LockedReferenceObject<
      readonly number[] | undefined
    >;
    readonly resetColumnScrollRef: LockedReferenceObject<
      (() => void) | undefined
    >;
    readonly resetSort: () => void;
    readonly retryNotesLoad: () => void;
    readonly setActionError: Dispatch<SetStateAction<string>>;
    readonly setConditions: Dispatch<
      SetStateAction<readonly DomainTypes.FilterCondition[]>
    >;
    readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
    readonly shellToastRef:
      | LockedReferenceObject<UiTypes.ToastHandle | null>
      | undefined;
    readonly sortDirection: DomainTypes.SortDirection;
    readonly sortKey: string | undefined;
    readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
    readonly tableScreenRef: LockedReferenceObject<LockedHTMLElement | null>;
    readonly tableShellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
    readonly toastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
    readonly toggleColumnVisibility: (key: string) => void;
    readonly toggleSort: (key: string) => void;
    readonly visibleColumnKeys: readonly string[];
  } {
    const {
        bulkBarRef,
        deferredAnchorFocusRef,
        deferredRowFocusNoteIdRef,
        dragStateRef,
        editorCloseFocusRef,
        editorOverlayRef,
        escapeResumeNoteIdRef,
        filterBarRef,
        focusRestoreNoteIdRef,
        lastRowFocusNoteIdRef,
        mouseFocusSuppressRef,
        resetColumnScrollRef,
        tableFocusAnchorRef,
        tableScreenRef,
        tableShellRef,
      } = useTableReferences(),
      navigate = useNavigate(),
      {
        applyTagFilter,
        clearAllFilters,
        clearFiltersAndResetDraft,
        conditions,
        handleConditionsChange,
        hasActiveFilters,
        setConditions,
      } = useTableFilters({
        collectionId,
        currentRoute,
        filterBarRef,
        initialConditions: () => conditionsFromRoute(initialRoute),
        resetColumnScrollRef,
      }),
      // Table structure — sort and visible columns — is one saved, per-collection
      // Preference. Filters, search and selection are not: they are seeded from a
      // Slideshow URL when it carries context and otherwise start empty.
      {
        resetSort,
        sortDirection,
        sortKey,
        toggleColumnVisibility,
        toggleSort,
        visibleColumnKeys,
      } = useTableViewState({
        collectionId,
        collections,
        collectionsError,
        initialRoute,
        loadingCollections,
        setConditions,
      }),
      {
        bumpCollectionNoteCount,
        loadError,
        loadNotes,
        loading,
        notes,
        notesCollectionIdRef,
        notesRef,
        retryNotesLoad,
        setNotes,
      } = useTableNotes({
        collectionId,
        collections,
        loadingCollections,
        onNoteCountChange,
      }),
      [actionError, setActionError] = useState(""),
      // The toast owns its message and timer; the table only tells it when to
      // Show one. Messages go through the shell's host, so the sidebar and every
      // Other chrome surface share the same card. A table rendered on its own
      // Mounts its own host instead; the shell's presence removes the local one,
      // So the app never shows two.
      shellToastReference = useToastHost(),
      localToastReference = useRef<UiTypes.ToastHandle | null>(null),
      toastReference = shellToastReference ?? localToastReference,
      // A hand-off from another table (a move or create that redirected here):
      // The notes to reveal, in the order the move saw them, once this table's
      // Own list has landed. The first id is the one that takes focus.
      pendingHighlightNoteIdsReference = useRef<number[] | undefined>(
        undefined,
      ),
      // A move or a create that switched collections lands here with a one-shot
      // Hand-off: the toast to show on this table, and the notes to reveal. It
      // Also reopens the destination fresh: default sort, no filters, no search.
      // The route state is cleared at once so a refresh or a back-navigation does
      // Not replay it.
      handoffState = handoffStateFor(location.state),
      consumeHandoff = useEffectEvent(() => {
        if (!handoffState) {
          return;
        }

        if (handoffState.toast != undefined) {
          toastReference.current?.show(handoffState.toast);
        }

        const highlightedIds = handoffState.highlightNoteIds ?? [];
        if (highlightedIds.length > 0) {
          pendingHighlightNoteIdsReference.current = highlightedIds;
        } else {
          pendingHighlightNoteIdsReference.current = undefined;
        }

        resetSort();

        void navigate(
          `${location.pathname}${location.search}${location.hash}`,
          {
            replace: true,
            state: undefined,
          },
        );
      });

    useEffect(() => {
      if (!handoffState) {
        return;
      }

      consumeHandoff();
    }, [handoffState]);

    return {
      actionError,
      applyTagFilter,
      bulkBarRef,
      bumpCollectionNoteCount,
      clearAllFilters,
      clearFiltersAndResetDraft,
      conditions,
      currentRoute,
      deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef,
      dragStateRef,
      editorCloseFocusRef,
      editorOverlayRef,
      escapeResumeNoteIdRef,
      filterBarRef,
      focusRestoreNoteIdRef,
      handleConditionsChange,
      hasActiveFilters,
      lastRowFocusNoteIdRef,
      loadError,
      loadNotes,
      loading,
      localToastRef: localToastReference,
      location,
      mouseFocusSuppressRef,
      navigate,
      notes,
      notesCollectionIdRef,
      notesRef,
      pendingHighlightNoteIdsRef: pendingHighlightNoteIdsReference,
      resetColumnScrollRef,
      resetSort,
      retryNotesLoad,
      setActionError,
      setConditions,
      setNotes,
      shellToastRef: shellToastReference,
      sortDirection,
      sortKey,
      tableFocusAnchorRef,
      tableScreenRef,
      tableShellRef,
      toastRef: toastReference,
      toggleColumnVisibility,
      toggleSort,
      visibleColumnKeys,
    };
  },
  useNotesTableUiState = function useNotesTableUiState(
    {
      collection,
      collectionId,
      collections,
      collectionsError,
      isNewCollection = false,
      loadingCollections,
      onCancelNewCollection,
      onDeleteCollection,
      onRenameCollection,
      onSaveNewCollection,
    }: Readonly<
      Pick<
        NotesTableProperties,
        | "collection"
        | "collectionId"
        | "collections"
        | "collectionsError"
        | "isNewCollection"
        | "loadingCollections"
        | "onCancelNewCollection"
        | "onDeleteCollection"
        | "onRenameCollection"
        | "onSaveNewCollection"
      >
    >,
    data: Readonly<ReturnType<typeof useNotesTableData>>,
  ): {
    readonly allVisibleSelected: boolean;
    readonly canMoveNotes: boolean;
    readonly cancelCollectionRename: () => void;
    readonly clearSelection: () => void;
    readonly collectionActionError: string;
    readonly collectionNameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly collectionRenameDraft: string;
    readonly collectionRenameErrorId: string;
    readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly collectionTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly confirmDialog: LockedReactNode;
    readonly confirmOpen: boolean;
    readonly confirmOpenRef: LockedReferenceObject<boolean>;
    readonly deferredConditions: readonly DomainTypes.FilterCondition[];
    readonly deferredOrderedNotes: readonly DomainTypes.Note[];
    readonly focusTableAnchor: () => void;
    readonly handleCollectionRenameKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    readonly handleDeleteCollectionAction: () => Promise<void>;
    readonly handleNewCollectionNameKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    readonly handleNewCollectionSubmit: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => void;
    readonly lastVisibleDataColumnKey: string | undefined;
    readonly noCollections: boolean;
    readonly orderedNotes: readonly DomainTypes.Note[];
    readonly renamingCollection: boolean;
    readonly reorderHint: string | undefined;
    readonly reorderRail: boolean;
    readonly requestConfirmation: (
      options: UiTypes.ConfirmationOptions,
    ) => Promise<boolean>;
    readonly resetTableState: () => void;
    readonly rowsPending: boolean;
    readonly savingCollectionRename: boolean;
    readonly searchColumns: readonly DomainTypes.TableColumn[];
    readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly selectedIdSet: Readonly<Set<number>>;
    readonly selectedIds: readonly number[];
    readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
    readonly selectedNotes: readonly DomainTypes.Note[];
    readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
    readonly setCollectionActionError: Dispatch<SetStateAction<string>>;
    readonly setCollectionRenameDraft: Dispatch<SetStateAction<string>>;
    readonly setRemovedNoteIds: Dispatch<SetStateAction<readonly number[]>>;
    readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
    readonly setShowShortcutsHelp: Dispatch<SetStateAction<boolean>>;
    readonly showShortcutsHelp: boolean;
    readonly showingNewCollectionForm: boolean;
    readonly someVisibleSelected: boolean;
    readonly startCollectionRename: () => void;
    readonly submitCollectionRename: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => Promise<void>;
    readonly toggleAllVisible: () => void;
    readonly toggleNote: (noteId: number) => void;
    readonly visibleColumns: readonly DomainTypes.TableColumn[];
  } {
    const canMoveNotes = Array.isArray(collections) && collections.length > 1,
      [showShortcutsHelp, setShowShortcutsHelp] = useState<boolean>(false),
      selectAllReference = useRef<HTMLInputElement | null>(null),
      confirmOpenReference = useRef<boolean>(false),
      {
        confirm: requestConfirmation,
        dialog: confirmDialog,
        isOpen: confirmOpen,
      } = useConfirmation();
    useLayoutEffect(() => {
      confirmOpenReference.current = confirmOpen;
    }, [confirmOpen]);

    {
      const {
          cancelCollectionRename,
          collectionActionError,
          collectionNameFieldRef,
          collectionRenameDraft,
          collectionRenameErrorId,
          collectionRenameFieldRef,
          collectionTitleButtonRef,
          handleCollectionRenameKeyDown,
          handleDeleteCollectionAction,
          handleNewCollectionNameKeyDown,
          handleNewCollectionSubmit,
          renamingCollection,
          savingCollectionRename,
          setCollectionActionError,
          setCollectionRenameDraft,
          showingNewCollectionForm,
          startCollectionRename,
          submitCollectionRename,
        } = useCollectionRename({
          collection,
          collectionId,
          confirm: async (options) => requestConfirmation(options),
          isNewCollection,
          onCancelNewCollection,
          onDeleteCollection,
          onRenameCollection,
          onSaveNewCollection,
        }),
        // An empty library is not an outage; a failed load keeps its inline
        // `collectionsError` instead.
        noCollections = isEmptyLibrary({
          collections,
          collectionsError,
          loadingCollections,
        }),
        [removedNoteIds, setRemovedNoteIds] = useState<readonly number[]>([]),
        {
          deferredConditions,
          deferredOrderedNotes,
          lastVisibleDataColumnKey,
          orderedNotes,
          reorderHint,
          reorderRail,
          rowsPending,
          searchColumns,
          visibleColumns,
        } = useNoteView({
          conditions: data.conditions,
          notes: data.notes,
          removedNoteIds,
          sortDirection: data.sortDirection,
          sortKey: data.sortKey,
          visibleColumnKeys: data.visibleColumnKeys,
        }),
        {
          allVisibleSelected,
          clearSelection,
          selectedIdSet,
          selectedIds,
          selectedIdsRef,
          selectedNotes,
          selectionTabArmedRef,
          setSelectedIds,
          someVisibleSelected,
          toggleAllVisible,
          toggleNote,
        } = useTableSelection({ notes: data.notes, orderedNotes }),
        focusTableAnchor = function focusTableAnchor(): void {
          // With no rows left there is no row to land on. Keeping focus on the
          // Anchor rather than letting it fall to <body> preserves the table's
          // Escape and Tab behaviour.
          data.tableFocusAnchorRef.current?.focus({ preventScroll: true });
        },
        // Reset view only undoes view state; the column choice is structure and
        // Stays put.
        resetTableState = function resetTableState(): void {
          data.clearFiltersAndResetDraft();
          data.resetSort();
          setSelectedIds([]);
        };

      return {
        allVisibleSelected,
        canMoveNotes,
        cancelCollectionRename,
        clearSelection,
        collectionActionError,
        collectionNameFieldRef,
        collectionRenameDraft,
        collectionRenameErrorId,
        collectionRenameFieldRef,
        collectionTitleButtonRef,
        confirmDialog,
        confirmOpen,
        confirmOpenRef: confirmOpenReference,
        deferredConditions,
        deferredOrderedNotes,
        focusTableAnchor,
        handleCollectionRenameKeyDown,
        handleDeleteCollectionAction,
        handleNewCollectionNameKeyDown,
        handleNewCollectionSubmit,
        lastVisibleDataColumnKey,
        noCollections,
        orderedNotes,
        renamingCollection,
        reorderHint,
        reorderRail,
        requestConfirmation,
        resetTableState,
        rowsPending,
        savingCollectionRename,
        searchColumns,
        selectAllRef: selectAllReference,
        selectedIdSet,
        selectedIds,
        selectedIdsRef,
        selectedNotes,
        selectionTabArmedRef,
        setCollectionActionError,
        setCollectionRenameDraft,
        setRemovedNoteIds,
        setSelectedIds,
        setShowShortcutsHelp,
        showShortcutsHelp,
        showingNewCollectionForm,
        someVisibleSelected,
        startCollectionRename,
        submitCollectionRename,
        toggleAllVisible,
        toggleNote,
        visibleColumns,
      };
    }
  },
  useNotesTableController = function useNotesTableController(
    { collectionId }: Readonly<Pick<NotesTableProperties, "collectionId">>,
    data: Readonly<ReturnType<typeof useNotesTableData>>,
    ui: Readonly<ReturnType<typeof useNotesTableUiState>>,
  ): {
    readonly activeNoteId: number | undefined;
    readonly clearRowCursor: () => void;
    readonly columnPan: {
      readonly columnPanAvailable: boolean;
      readonly handleColumnPanClickCapture: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanMouseDown: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerDown: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerEnd: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerMove: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly panColumnsBy: (delta: number) => boolean;
      readonly panColumnsToEdge: (isForward: boolean) => boolean;
      readonly resetColumnScroll: () => void;
      readonly scrollHandlers: {
        readonly onClickCapture: (
          event: LockedReactMouseEvent<LockedHTMLDivElement>,
        ) => void;
        readonly onLostPointerCapture: (
          event?: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        readonly onMouseDown: (
          event: LockedReactMouseEvent<LockedHTMLDivElement>,
        ) => void;
        readonly onPointerCancel: (
          event?: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        readonly onPointerDown: (
          event: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        readonly onPointerMove: (
          event: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        readonly onPointerUp: (
          event?: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
      };
      readonly syncColumnScroll: (
        scroller: LockedHTMLDivElement | undefined,
      ) => boolean;
    };
    readonly cursor: {
      readonly activeNoteId: number | undefined;
      readonly bottomSpacerHeight: number;
      readonly cancelPendingFocus: () => void;
      readonly clearRowCursor: () => void;
      readonly ensureRowVisible: (element: LockedHTMLElement) => void;
      readonly focusFirstRow: () => void;
      readonly focusLastRow: () => void;
      readonly focusRowByNoteId: (
        noteId: number | undefined,
        options?: {
          readonly after?: () => void;
          readonly pinToTop?: boolean;
          readonly selector?: string;
        },
      ) => void;
      readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
      readonly lastActiveNoteIdRef: LockedReferenceObject<number | undefined>;
      readonly markActiveNote: (noteId: number) => void;
      readonly moveRowFocus: (
        offset: number,
        {
          onAfterFocus,
          onBeforeFirst,
        }?: {
          readonly onAfterFocus?: (noteId: number) => void;
          readonly onBeforeFirst?: () => void;
        },
      ) => number | undefined;
      readonly pageRows: (
        direction: number,
        { onAfterFocus }?: { readonly onAfterFocus?: (noteId: number) => void },
      ) => number | undefined;
      readonly pinRowToTop: (element: LockedHTMLElement) => void;
      readonly registerRowElement: (
        noteId: number,
        element: LockedHTMLElement | null | undefined,
      ) => void;
      readonly requestFocus: (
        noteId: number | undefined,
        {
          after,
          pinToTop,
          selector,
        }?: {
          readonly after?: () => void;
          readonly pinToTop?: boolean;
          readonly selector?: string;
        },
      ) => void;
      readonly revealRow: (noteId: number) => void;
      readonly rowElementMapRef: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      >;
      readonly rowVirtualizer: {
        readonly getTotalSize: () => number;
        readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
        readonly measureElement: ReturnType<
          typeof useVirtualizer<HTMLDivElement, HTMLTableRowElement>
        >["measureElement"];
        readonly options: Readonly<
          Pick<
            ReactVirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
            "count" | "estimateSize" | "getScrollElement"
          >
        >;
        readonly renderVersion: number;
        readonly scrollToIndex: (
          index: number,
          options?: Readonly<ScrollToOptions>,
        ) => void;
        readonly scrollToOffset: (
          toOffset: number,
          options?: Readonly<ScrollToOptions>,
        ) => void;
      };
      readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
      readonly topSpacerHeight: number;
      readonly virtualRows: readonly Readonly<VirtualItem>[];
    };
    readonly find: {
      readonly barProps: {
        readonly canSearchAll: boolean;
        readonly currentIndex: number;
        readonly filtersActive: boolean;
        readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
        readonly matchCount: number;
        readonly onClose: () => void;
        readonly onQueryChange: Dispatch<SetStateAction<string>>;
        readonly onSearchAll: () => void;
        readonly onStep: (direction: number) => void;
        readonly pending: boolean;
        readonly query: string;
      };
      readonly canSearchAll: boolean;
      readonly close: () => void;
      readonly currentIndex: number;
      readonly currentMatchId: number | undefined;
      readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
      readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
      readonly isOpen: boolean;
      readonly marksByNoteId: Readonly<
        Map<number, Readonly<Record<string, readonly string[]>>>
      >;
      readonly matches: readonly DomainTypes.Note[];
      readonly open: () => void;
      readonly pending: boolean;
      readonly query: string;
      readonly queryActive: boolean;
      readonly searchAll: () => void;
      readonly setQuery: Dispatch<SetStateAction<string>>;
      readonly status: string;
      readonly step: (direction: number) => void;
    };
    readonly focusRowByNoteId: (
      noteId: number | undefined,
      options?: {
        readonly after?: () => void;
        readonly pinToTop?: boolean;
        readonly selector?: string;
      },
    ) => void;
    readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
    readonly moveCursorFocus: (
      offset: number,
      {
        onAfterFocus,
        onBeforeFirst,
      }?: {
        readonly onAfterFocus?: (noteId: number) => void;
        readonly onBeforeFirst?: () => void;
      },
    ) => number | undefined;
    readonly pageCursor: (
      direction: number,
      { onAfterFocus }?: { readonly onAfterFocus?: (noteId: number) => void },
    ) => number | undefined;
    readonly panColumnsBy: (delta: number) => boolean;
    readonly panColumnsToEdge: (isForward: boolean) => boolean;
    readonly resetColumnScroll: () => void;
    readonly rowElementMapRef: LockedReferenceObject<
      Readonly<Map<number, LockedHTMLElement>>
    >;
    readonly rowModelsByNoteId: {
      readonly get: (noteId: number) =>
        | {
            readonly cells: Map<string, TableViewTypes.StickyCellAttributes>;
            readonly frontThumb: string | undefined;
            readonly marks: Readonly<Record<string, readonly string[]>>;
            readonly tagPlan:
              | {
                  readonly visibleTags: readonly DomainTypes.Tag[];
                  readonly hiddenTags: readonly DomainTypes.Tag[];
                }
              | undefined;
          }
        | undefined;
    };
    readonly rowVirtualizer: {
      readonly getTotalSize: () => number;
      readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
      readonly measureElement: ReturnType<
        typeof useVirtualizer<HTMLDivElement, HTMLTableRowElement>
      >["measureElement"];
      readonly options: Readonly<
        Pick<
          ReactVirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
          "count" | "estimateSize" | "getScrollElement"
        >
      >;
      readonly renderVersion: number;
      readonly scrollToIndex: (
        index: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
      readonly scrollToOffset: (
        toOffset: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
    };
    readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
    readonly table: {
      readonly columnPan: {
        readonly columnPanAvailable: boolean;
        readonly handleColumnPanClickCapture: (
          event: LockedReactMouseEvent<LockedHTMLDivElement>,
        ) => void;
        readonly handleColumnPanMouseDown: (
          event: LockedReactMouseEvent<LockedHTMLDivElement>,
        ) => void;
        readonly handleColumnPanPointerDown: (
          event: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        readonly handleColumnPanPointerEnd: (
          event?: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        readonly handleColumnPanPointerMove: (
          event: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        readonly panColumnsBy: (delta: number) => boolean;
        readonly panColumnsToEdge: (isForward: boolean) => boolean;
        readonly resetColumnScroll: () => void;
        readonly scrollHandlers: {
          readonly onClickCapture: (
            event: LockedReactMouseEvent<LockedHTMLDivElement>,
          ) => void;
          readonly onLostPointerCapture: (
            event?: LockedReactPointerEvent<LockedHTMLDivElement>,
          ) => void;
          readonly onMouseDown: (
            event: LockedReactMouseEvent<LockedHTMLDivElement>,
          ) => void;
          readonly onPointerCancel: (
            event?: LockedReactPointerEvent<LockedHTMLDivElement>,
          ) => void;
          readonly onPointerDown: (
            event: LockedReactPointerEvent<LockedHTMLDivElement>,
          ) => void;
          readonly onPointerMove: (
            event: LockedReactPointerEvent<LockedHTMLDivElement>,
          ) => void;
          readonly onPointerUp: (
            event?: LockedReactPointerEvent<LockedHTMLDivElement>,
          ) => void;
        };
        readonly syncColumnScroll: (
          scroller: LockedHTMLDivElement | undefined,
        ) => boolean;
      };
      readonly columnWidths: Readonly<Record<string, number>>;
      readonly cursor: {
        readonly activeNoteId: number | undefined;
        readonly bottomSpacerHeight: number;
        readonly cancelPendingFocus: () => void;
        readonly clearRowCursor: () => void;
        readonly ensureRowVisible: (element: LockedHTMLElement) => void;
        readonly focusFirstRow: () => void;
        readonly focusLastRow: () => void;
        readonly focusRowByNoteId: (
          noteId: number | undefined,
          options?: {
            readonly after?: () => void;
            readonly pinToTop?: boolean;
            readonly selector?: string;
          },
        ) => void;
        readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
        readonly lastActiveNoteIdRef: LockedReferenceObject<number | undefined>;
        readonly markActiveNote: (noteId: number) => void;
        readonly moveRowFocus: (
          offset: number,
          {
            onAfterFocus,
            onBeforeFirst,
          }?: {
            readonly onAfterFocus?: (noteId: number) => void;
            readonly onBeforeFirst?: () => void;
          },
        ) => number | undefined;
        readonly pageRows: (
          direction: number,
          {
            onAfterFocus,
          }?: { readonly onAfterFocus?: (noteId: number) => void },
        ) => number | undefined;
        readonly pinRowToTop: (element: LockedHTMLElement) => void;
        readonly registerRowElement: (
          noteId: number,
          element: LockedHTMLElement | null | undefined,
        ) => void;
        readonly requestFocus: (
          noteId: number | undefined,
          {
            after,
            pinToTop,
            selector,
          }?: {
            readonly after?: () => void;
            readonly pinToTop?: boolean;
            readonly selector?: string;
          },
        ) => void;
        readonly revealRow: (noteId: number) => void;
        readonly rowElementMapRef: LockedReferenceObject<
          Readonly<Map<number, LockedHTMLElement>>
        >;
        readonly rowVirtualizer: {
          readonly getTotalSize: () => number;
          readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
          readonly measureElement: ReturnType<
            typeof useVirtualizer<HTMLDivElement, HTMLTableRowElement>
          >["measureElement"];
          readonly options: Readonly<
            Pick<
              ReactVirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
              "count" | "estimateSize" | "getScrollElement"
            >
          >;
          readonly renderVersion: number;
          readonly scrollToIndex: (
            index: number,
            options?: Readonly<ScrollToOptions>,
          ) => void;
          readonly scrollToOffset: (
            toOffset: number,
            options?: Readonly<ScrollToOptions>,
          ) => void;
        };
        readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
        readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
        readonly topSpacerHeight: number;
        readonly virtualRows: readonly Readonly<VirtualItem>[];
      };
      readonly find: {
        readonly barProps: {
          readonly canSearchAll: boolean;
          readonly currentIndex: number;
          readonly filtersActive: boolean;
          readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
          readonly matchCount: number;
          readonly onClose: () => void;
          readonly onQueryChange: Dispatch<SetStateAction<string>>;
          readonly onSearchAll: () => void;
          readonly onStep: (direction: number) => void;
          readonly pending: boolean;
          readonly query: string;
        };
        readonly canSearchAll: boolean;
        readonly close: () => void;
        readonly currentIndex: number;
        readonly currentMatchId: number | undefined;
        readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
        readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
        readonly isOpen: boolean;
        readonly marksByNoteId: Readonly<
          Map<number, Readonly<Record<string, readonly string[]>>>
        >;
        readonly matches: readonly DomainTypes.Note[];
        readonly open: () => void;
        readonly pending: boolean;
        readonly query: string;
        readonly queryActive: boolean;
        readonly searchAll: () => void;
        readonly setQuery: Dispatch<SetStateAction<string>>;
        readonly status: string;
        readonly step: (direction: number) => void;
      };
      readonly rowModelsByNoteId: {
        readonly get: (noteId: number) =>
          | {
              readonly cells: Map<string, TableViewTypes.StickyCellAttributes>;
              readonly frontThumb: string | undefined;
              readonly marks: Readonly<Record<string, readonly string[]>>;
              readonly tagPlan:
                | {
                    readonly visibleTags: readonly DomainTypes.Tag[];
                    readonly hiddenTags: readonly DomainTypes.Tag[];
                  }
                | undefined;
            }
          | undefined;
      };
      readonly setVScrollVisible: Dispatch<SetStateAction<boolean>>;
      readonly tableCellAttributes: (
        column: DomainTypes.TableColumn,
      ) => TableViewTypes.StickyCellAttributes;
      readonly tableWidth: number | undefined;
      readonly totalColumnCount: number;
      readonly vScrollVisible: boolean;
    };
    readonly tableScrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  } {
    const mouseFocusSuppressReference = data.mouseFocusSuppressRef,
      { resetColumnScrollRef } = data,
      table = useNotesTable({
        allRows: data.notes,
        columns: ui.visibleColumns,
        conditions: ui.deferredConditions,
        hasActiveFilters: data.hasActiveFilters,
        indexRows: ui.orderedNotes,
        measureDeps: [data.loading, data.loadError],
        onFocusAnchor: ui.focusTableAnchor,
        onPanEnd: () => {
          // A pan captures the pointer to the scroller, so the row's mouseup may
          // Never run. Reset here so a stale press flag cannot suppress a later
          // Keyboard paint.
          Reflect.set(mouseFocusSuppressReference, "current", false);
        },
        onSearchAll: data.clearFiltersAndResetDraft,
        resetKey: collectionId,
        rows: ui.deferredOrderedNotes,
        searchColumns: ui.searchColumns,
      }),
      columnPan = table.columnPan,
      {
        columnPan: { panColumnsBy, panColumnsToEdge, resetColumnScroll },
        cursor,
        find,
        rowModelsByNoteId,
      } = table,
      {
        activeNoteId,
        focusRowByNoteId,
        focusedRowIdRef,
        moveRowFocus: moveCursorFocus,
        pageRows: pageCursor,
        rowElementMapRef,
        rowVirtualizer,
        scrollRef: tableScrollReference,
        setActiveNoteId,
      } = cursor,
      clearRowCursor = useCallback(() => {
        // The keyboard cursor is focus memory plus paint: both must drop
        // Together so the highlight can never outlive its focus target or
        // Vice versa. The last-focused-row memory is deliberately left alone —
        // It is what lets the editor overlay hand the cursor back on close.
        clearCursorSelection(focusedRowIdRef, setActiveNoteId);
      }, [focusedRowIdRef, setActiveNoteId]);
    // The filter reset effects run in the passive phase.
    useLayoutEffect(() => {
      Reflect.set(resetColumnScrollRef, "current", resetColumnScroll);
    }, [resetColumnScroll, resetColumnScrollRef]);

    return {
      activeNoteId,
      clearRowCursor,
      columnPan,
      cursor,
      find,
      focusRowByNoteId,
      focusedRowIdRef,
      moveCursorFocus,
      pageCursor,
      panColumnsBy,
      panColumnsToEdge,
      resetColumnScroll,
      rowElementMapRef,
      rowModelsByNoteId,
      rowVirtualizer,
      setActiveNoteId,
      table,
      tableScrollRef: tableScrollReference,
    };
  },
  useNotesTableInteractions = function useNotesTableInteractions({
    controller,
    data,
    props: { collectionId, isNewCollection = false },
    ui,
  }: {
    readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
    readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
    readonly props: Readonly<
      Pick<NotesTableProperties, "collectionId" | "isNewCollection">
    >;
    readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
  }): {
    readonly announceReorderBlock: (message: string | undefined) => void;
    readonly applyOwnership: (isOwned: boolean) => Promise<void>;
    readonly applyTags: (change: {
      readonly add: readonly string[];
      readonly remove: readonly string[];
    }) => Promise<void>;
    readonly bulkBarExitNoteId: () => number | undefined;
    readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly canReorder: boolean;
    readonly changeSlideshowIndex: (
      updater: number | ((currentIndex: number) => number),
    ) => void;
    readonly clearRowCursor: () => void;
    readonly closeEditorRef: LockedReferenceObject<(() => void) | undefined>;
    readonly closeOwnershipPanel: () => void;
    readonly closePreview: (noteId: number) => void;
    readonly closeSlideshow: () => void;
    readonly closeTagsPanel: () => void;
    readonly createPositionMode: "before" | "end" | "after";
    readonly createPositionReferenceId: number | undefined;
    readonly currentEditingNotePosition: number | undefined;
    readonly editingNoteId: number | undefined;
    readonly editorOverlayOpen: boolean;
    readonly focusRowActionsButtonByNoteId: (
      noteId: number | undefined,
    ) => void;
    readonly focusRowCheckboxByNoteId: (noteId: number | undefined) => void;
    readonly guardEditorExit: (action: () => void) => void;
    readonly handleAddBeforeEditingNote: () => void;
    readonly handleBulkDelete: (
      reportWorkStarted?: () => void,
    ) => Promise<void>;
    readonly handleClearAllTags: (tagNames: readonly string[]) => Promise<void>;
    readonly handleCopyNoteDetails: (note: DomainTypes.Note) => Promise<void>;
    readonly handleDeleteEditingNote: () => Promise<void>;
    readonly handleDeleteNote: (
      noteId: number,
      { fromSlideshow }?: { readonly fromSlideshow?: boolean },
    ) => Promise<boolean>;
    readonly handleEditorDirtyChange: (isDirty: boolean) => void;
    readonly handleEditorImagePreviewChange: (isOpen: boolean) => void;
    readonly handleKeyboardReorder: (direction: number) => void;
    readonly handleMoveStayed: (
      message?: LockedReactNode,
      movedIds?: readonly number[],
    ) => void;
    readonly handleReorder: (
      draggedNoteId: number | undefined,
      targetNoteId: number | undefined,
      placement: "before" | "after",
    ) => Promise<void>;
    readonly handleRowReorder: (noteId: number, direction: number) => void;
    readonly handleSaveEditedNote: (result: SaveSuccessResult) => void;
    readonly handleSelectionReorder: (direction: number) => void;
    readonly handleUndoReorder: () => void;
    readonly hideThumbPreview: (noteId: number) => void;
    readonly jumpEditorToPosition: (position: number) => void;
    readonly jumpPreview: (edge: "start" | "end") => boolean;
    readonly jumpToPreview: (position: number) => void;
    readonly landFocusAfterDelete: ({
      rowNoteId,
      emptiesView,
    }: {
      readonly rowNoteId: number | undefined;
      readonly emptiesView: boolean;
    }) => void;
    readonly movePreview: (offset: number) => void;
    readonly moveRequest: { readonly noteIds: readonly number[] } | undefined;
    readonly moveRowFocus: (
      offset: number,
      onAfterFocus?: (noteId: number) => void,
    ) => void;
    readonly navigateToAdjacentEdit: (nextNoteId?: number) => void;
    readonly navigateToTableRoute: (
      nextRoute: TableRouteInput,
      { replace }?: { readonly replace?: boolean },
    ) => void;
    readonly nextEditingNoteId: number | undefined;
    readonly openCreateNote: () => void;
    readonly openCreateNoteAfter: (referenceNoteId: number) => void;
    readonly openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
    readonly openEditor: (noteId: number) => void;
    readonly openMoveForNote: (noteId: number) => void;
    readonly openMoveForSelection: () => void;
    readonly openPreview: (noteId: number, previewKind: string) => void;
    readonly openSlideshow: (startId?: number) => void;
    readonly ownershipError: string;
    readonly ownershipOpen: boolean;
    readonly ownershipSaving: boolean;
    readonly pageTable: (
      direction: number,
      onAfterFocus?: (noteId: number) => void,
    ) => void;
    readonly pendingSlideshowLandingRef: LockedReferenceObject<
      PendingSlideshowLanding | undefined
    >;
    readonly previousEditingNoteId: number | undefined;
    readonly reorderAnnouncement: string;
    readonly reorderLoading: boolean;
    readonly reorderSaveInFlightRef: LockedReferenceObject<boolean>;
    readonly reorderUndo:
      | {
          readonly committedIds: readonly number[];
          readonly noteId: number;
          readonly position: number;
          readonly previousNotes: readonly DomainTypes.Note[];
        }
      | undefined;
    readonly reorderUndoAvailable: boolean;
    readonly resetEditorOverlayScroll: () => void;
    readonly setMoveRequest: Dispatch<
      SetStateAction<{ readonly noteIds: readonly number[] } | undefined>
    >;
    readonly setThumbPreviewState: Dispatch<
      SetStateAction<
        | {
            readonly noteId: number;
            readonly top: number | undefined;
            readonly left: number | undefined;
          }
        | undefined
      >
    >;
    readonly showThumbPreview: (noteId: number) => void;
    readonly slideshowFilterConditions: readonly DomainTypes.FilterCondition[];
    readonly slideshowIndex: number;
    readonly slideshowNotes: readonly DomainTypes.Note[];
    readonly slideshowOpen: boolean;
    readonly slideshowRoute: (
      noteId: number | undefined,
      overrides?: Readonly<Partial<TableRoute>>,
    ) => TableRouteInput;
    readonly slideshowRouteActive: boolean;
    readonly tagVocabulary: readonly string[];
    readonly tagVocabularyError: string;
    readonly tagVocabularyLoading: boolean;
    readonly tagsError: string;
    readonly tagsOpen: boolean;
    readonly tagsSaving: boolean;
    readonly thumbPreviewElementMapRef: LockedReferenceObject<
      Readonly<Map<number, LockedHTMLElement>>
    >;
    readonly thumbPreviewState:
      | {
          readonly noteId: number;
          readonly top: number | undefined;
          readonly left: number | undefined;
        }
      | undefined;
    readonly toggleOwnershipPanel: () => void;
    readonly toggleTagsPanel: () => void;
    readonly totalNotesInEditorList: number;
  } {
    const {
        hideThumbPreview,
        setThumbPreviewState,
        showThumbPreview,
        thumbPreviewElementMapRef,
        thumbPreviewState,
      } = useThumbPreview({ tableScrollRef: controller.tableScrollRef }),
      {
        changeSlideshowIndex,
        closePreview,
        closeSlideshow,
        jumpPreview,
        jumpToPreview,
        movePreview,
        navigateToTableRoute,
        openPreview,
        openSlideshow,
        pendingSlideshowLandingRef,
        slideshowFilterConditions,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        slideshowRoute,
        slideshowRouteActive,
      } = useTableSlideshow({
        collectionId,
        conditions: data.conditions,
        currentRoute: data.currentRoute,
        focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
        loading: data.loading,
        navigate: (url, options) => void data.navigate(url, options),
        notes: data.notes,
        orderedNotes: ui.orderedNotes,
        pathname: data.location.pathname,
        resetColumnScroll: controller.resetColumnScroll,
        setActiveNoteId: controller.setActiveNoteId,
        sortDirection: data.sortDirection,
        sortKey: data.sortKey,
      }),
      {
        bulkBarExitNoteId,
        focusRowActionsButtonByNoteId,
        focusRowCheckboxByNoteId,
        landFocusAfterDelete,
        moveRowFocus,
        pageTable,
      } = useTableCommands({
        activeNoteId: controller.activeNoteId,
        cursor: controller.cursor,
        deferredAnchorFocusRef: data.deferredAnchorFocusRef,
        deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
        filterBarRef: data.filterBarRef,
        focusTableAnchor: ui.focusTableAnchor,
        moveCursorFocus: (offset, options) => {
          controller.moveCursorFocus(offset, options);
        },
        orderedNotes: ui.orderedNotes,
        pageCursor: (direction, options) => {
          controller.pageCursor(direction, options);
        },
        selectedIdsRef: ui.selectedIdsRef,
      }),
      { handleBulkDelete, handleCopyNoteDetails, handleDeleteNote } =
        useTableNoteDeletion({
          collectionId,
          deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
          landFocusAfterDelete,
          loadNotes: data.loadNotes,
          notes: data.notes,
          orderedNotes: ui.orderedNotes,
          pendingSlideshowLandingRef,
          requestConfirmation: ui.requestConfirmation,
          selectedIdSet: ui.selectedIdSet,
          selectedIds: ui.selectedIds,
          setActionError: data.setActionError,
          setNotes: data.setNotes,
          setSelectedIds: ui.setSelectedIds,
          slideshowNotes,
        }),
      {
        applyOwnership,
        applyTags,
        bulkOwnershipButtonRef,
        bulkTagsButtonRef,
        closeOwnershipPanel,
        closeTagsPanel,
        handleClearAllTags,
        handleMoveStayed,
        moveRequest,
        openMoveForNote,
        openMoveForSelection,
        ownershipError,
        ownershipOpen,
        ownershipSaving,
        setMoveRequest,
        tagVocabulary,
        tagVocabularyError,
        tagVocabularyLoading,
        tagsError,
        tagsOpen,
        tagsSaving,
        toggleOwnershipPanel,
        toggleTagsPanel,
      } = useBulkNoteEditing({
        canMoveNotes: ui.canMoveNotes,
        clearSelection: ui.clearSelection,
        collectionId,
        loadNotes: data.loadNotes,
        onNotesRemoved: (noteIds) => {
          ui.setRemovedNoteIds((current) => {
            const nextIds = new Set(current);
            for (const noteId of noteIds) {
              nextIds.add(noteId);
            }
            return [...nextIds];
          });
        },
        orderedNotes: ui.orderedNotes,
        requestConfirmation: ui.requestConfirmation,
        selectedIds: ui.selectedIds,
        selectedIdsRef: ui.selectedIdsRef,
        selectedNotes: ui.selectedNotes,
        setActionError: data.setActionError,
        setNotes: data.setNotes,
        showToast: (message) => data.toastRef.current?.show(message),
      }),
      {
        closeEditorRef,
        createPositionMode,
        createPositionReferenceId,
        currentEditingNotePosition,
        editingNoteId,
        editorOverlayOpen,
        guardEditorExit,
        handleAddBeforeEditingNote,
        handleDeleteEditingNote,
        handleEditorDirtyChange,
        handleEditorImagePreviewChange,
        handleSaveEditedNote,
        jumpEditorToPosition,
        navigateToAdjacentEdit,
        nextEditingNoteId,
        openCreateNote,
        openCreateNoteAfter,
        openCreateNoteOverSlideshow,
        openEditor,
        previousEditingNoteId,
        resetEditorOverlayScroll,
        totalNotesInEditorList,
      } = useNoteEditorController({
        confirmOpenRef: ui.confirmOpenRef,
        currentRoute: data.currentRoute,
        deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
        editorCloseFocusRef: data.editorCloseFocusRef,
        editorOverlayRef: data.editorOverlayRef,
        handleDeleteNote,
        isNewCollection,
        lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
        navigateToTableRoute,
        notes: data.notes,
        orderedNotes: ui.orderedNotes,
        requestConfirmation: ui.requestConfirmation,
        setActionError: data.setActionError,
        setNotes: data.setNotes,
        setSelectedIds: ui.setSelectedIds,
        showToast: (message) => data.toastRef.current?.show(message),
        slideshowNotes,
        slideshowRoute,
        slideshowRouteActive,
      }),
      {
        announceReorderBlock,
        canReorder,
        handleKeyboardReorder,
        handleReorder,
        handleRowReorder,
        handleSelectionReorder,
        handleUndoReorder,
        reorderAnnouncement,
        reorderLoading,
        reorderSaveInFlightRef,
        reorderUndo,
        reorderUndoAvailable,
      } = useTableReorder({
        collectionId,
        focusRowByNoteId: controller.focusRowByNoteId,
        focusedRowIdRef: controller.focusedRowIdRef,
        notes: data.notes,
        notesCollectionIdRef: data.notesCollectionIdRef,
        notesRef: data.notesRef,
        reorderRail: ui.reorderRail,
        selectedIdsRef: ui.selectedIdsRef,
        setActionError: data.setActionError,
        setNotes: data.setNotes,
      });

    return {
      announceReorderBlock,
      applyOwnership,
      applyTags,
      bulkBarExitNoteId,
      bulkOwnershipButtonRef,
      bulkTagsButtonRef,
      canReorder,
      changeSlideshowIndex,
      clearRowCursor: controller.clearRowCursor,
      closeEditorRef,
      closeOwnershipPanel,
      closePreview,
      closeSlideshow,
      closeTagsPanel,
      createPositionMode,
      createPositionReferenceId,
      currentEditingNotePosition,
      editingNoteId,
      editorOverlayOpen,
      focusRowActionsButtonByNoteId,
      focusRowCheckboxByNoteId,
      guardEditorExit,
      handleAddBeforeEditingNote,
      handleBulkDelete,
      handleClearAllTags,
      handleCopyNoteDetails,
      handleDeleteEditingNote,
      handleDeleteNote,
      handleEditorDirtyChange,
      handleEditorImagePreviewChange,
      handleKeyboardReorder,
      handleMoveStayed,
      handleReorder,
      handleRowReorder,
      handleSaveEditedNote,
      handleSelectionReorder,
      handleUndoReorder,
      hideThumbPreview,
      jumpEditorToPosition,
      jumpPreview,
      jumpToPreview,
      landFocusAfterDelete,
      movePreview,
      moveRequest,
      moveRowFocus,
      navigateToAdjacentEdit,
      navigateToTableRoute,
      nextEditingNoteId,
      openCreateNote,
      openCreateNoteAfter,
      openCreateNoteOverSlideshow,
      openEditor,
      openMoveForNote,
      openMoveForSelection,
      openPreview,
      openSlideshow,
      ownershipError,
      ownershipOpen,
      ownershipSaving,
      pageTable,
      pendingSlideshowLandingRef,
      previousEditingNoteId,
      reorderAnnouncement,
      reorderLoading,
      reorderSaveInFlightRef,
      reorderUndo,
      reorderUndoAvailable,
      resetEditorOverlayScroll,
      setMoveRequest,
      setThumbPreviewState,
      showThumbPreview,
      slideshowFilterConditions,
      slideshowIndex,
      slideshowNotes,
      slideshowOpen,
      slideshowRoute,
      slideshowRouteActive,
      tagVocabulary,
      tagVocabularyError,
      tagVocabularyLoading,
      tagsError,
      tagsOpen,
      tagsSaving,
      thumbPreviewElementMapRef,
      thumbPreviewState,
      toggleOwnershipPanel,
      toggleTagsPanel,
      totalNotesInEditorList,
    };
  },
  useNotesTableRowState = function useNotesTableRowState({
    controller,
    data,
    interactions,
    ui,
  }: {
    readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
    readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
    readonly interactions: Readonly<
      ReturnType<typeof useNotesTableInteractions>
    >;
    readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
  }): {
    readonly rowActionsMenuMapRef: LockedReferenceObject<
      Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
    >;
    readonly rowHandlers: TableViewTypes.RowHandlers;
    readonly selectionReorderRun: NoteRun | undefined;
  } {
    // The bulk bar and Alt+Up/Down share one unit: the whole selection when it
    // Is contiguous, nothing when it has gaps. The run stays computed while an
    // Order save is in flight so the bar's arrows never unmount under focus.
    const selectionReorderRun = chooseLazy(
        ui.reorderRail,
        () => selectedRunFor(data.notes, ui.selectedIdSet),
        (): undefined => {},
      ),
      { rowActionsMenuMapRef, rowHandlers } = useTableRowHandlers({
        applyTagFilter: data.applyTagFilter,
        focusedRowIdRef: controller.focusedRowIdRef,
        handleCopyNoteDetails: (note) =>
          void interactions.handleCopyNoteDetails(note),
        handleDeleteNote: interactions.handleDeleteNote,
        handleRowReorder: interactions.handleRowReorder,
        hideThumbPreview: interactions.hideThumbPreview,
        lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
        mouseFocusSuppressRef: data.mouseFocusSuppressRef,
        openCreateNoteAfter: interactions.openCreateNoteAfter,
        openEditor: interactions.openEditor,
        openMoveForNote: interactions.openMoveForNote,
        openSlideshow: interactions.openSlideshow,
        registerRowElement: controller.cursor.registerRowElement,
        setActiveNoteId: controller.setActiveNoteId,
        showThumbPreview: interactions.showThumbPreview,
        thumbPreviewElementMapRef: interactions.thumbPreviewElementMapRef,
        toggleNote: ui.toggleNote,
      });

    return { rowActionsMenuMapRef, rowHandlers, selectionReorderRun };
  },
  resolveFrontThumb = function resolveFrontThumb(
    thumbPreviewState: Readonly<
      ReturnType<typeof useThumbPreview>
    >["thumbPreviewState"],
    rowModelsByNoteId: {
      readonly get: (
        noteId: number,
      ) => { readonly frontThumb: string | undefined } | undefined;
    },
  ): string | undefined {
    if (!thumbPreviewState) {
      return undefined;
    }
    return rowModelsByNoteId.get(thumbPreviewState.noteId)?.frontThumb;
  },
  resolveMoveRequest = function resolveMoveRequest({
    bumpCollectionNoteCount,
    collectionId,
    collections,
    handleMoveStayed,
    moveRequest,
    notes,
    onNoteCountChange,
    setMoveRequest,
  }: {
    readonly bumpCollectionNoteCount: (
      destinationCollectionId: number,
      delta: number,
    ) => void;
    readonly collectionId: number | undefined;
    readonly collections: readonly DomainTypes.Collection[];
    readonly handleMoveStayed: (
      message?: LockedReactNode,
      movedIds?: readonly number[],
    ) => void;
    readonly moveRequest: { readonly noteIds: readonly number[] } | undefined;
    readonly notes: readonly DomainTypes.Note[];
    readonly onNoteCountChange:
      | ((collectionId: number, count: number) => void)
      | undefined;
    readonly setMoveRequest: Dispatch<
      SetStateAction<{ readonly noteIds: readonly number[] } | undefined>
    >;
  }):
    | {
        readonly collections: readonly DomainTypes.Collection[];
        readonly currentCollectionId: number;
        readonly noteIds: readonly number[];
        readonly onClose: () => void;
        readonly onMoved: (destinationId: number, movedCount: number) => void;
        readonly onStayed: (
          message?: LockedReactNode,
          movedIds?: readonly number[],
        ) => void;
      }
    | undefined {
    if (!moveRequest || collectionId == undefined) {
      return undefined;
    }
    return {
      collections,
      currentCollectionId: collectionId,
      noteIds: moveRequest.noteIds,
      onClose: (): void => {
        setMoveRequest(undefined);
      },
      onMoved: (destinationId: number, movedCount: number): void => {
        // Both sides of the move: this table drops the rows and the
        // Destination gains them, whether the move stays here or
        // Opens the destination's table next.
        onNoteCountChange?.(
          collectionId,
          Math.max(0, notes.length - movedCount),
        );
        bumpCollectionNoteCount(destinationId, movedCount);
      },
      onStayed: handleMoveStayed,
    };
  },
  resolveFooterHint = function resolveFooterHint(
    reorderHint: string | undefined,
  ): ReactNode {
    if (reorderHint != undefined && reorderHint !== "") {
      return <span className="table-footer-segment">{reorderHint}</span>;
    }
    return undefined;
  },
  resolveFooterStatus = function resolveFooterStatus({
    handleUndoReorder,
    reorderLoading,
    reorderUndo,
    reorderUndoAvailable,
  }: {
    readonly handleUndoReorder: Readonly<
      ReturnType<typeof useTableReorder>
    >["handleUndoReorder"];
    readonly reorderLoading: boolean;
    readonly reorderUndo: Readonly<
      ReturnType<typeof useTableReorder>
    >["reorderUndo"];
    readonly reorderUndoAvailable: boolean;
  }): ReactNode {
    if (reorderLoading) {
      return (
        <span className="table-footer-status">Saving manual order...</span>
      );
    }
    if (reorderUndoAvailable && reorderUndo) {
      return (
        <span className="table-footer-status">
          Moved to position {reorderUndo.position}
          <span aria-hidden="true"> · </span>
          <button
            className="table-footer-undo"
            onClick={handleUndoReorder}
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
  resolveRailStart = function resolveRailStart({
    isCollectionEditing,
    isNewCollection,
    noCollections,
    openCreateNote,
    showingNewCollectionForm,
  }: {
    readonly isCollectionEditing: boolean;
    readonly isNewCollection: boolean;
    readonly noCollections: boolean;
    readonly openCreateNote: () => void;
    readonly showingNewCollectionForm: boolean;
  }): ReactNode {
    if (!isCollectionEditing && !showingNewCollectionForm) {
      return (
        <AddNoteButton
          disabled={noCollections || isNewCollection}
          onClick={openCreateNote}
          shortcut="a"
        />
      );
    }
    return undefined;
  },
  NotesTableScreen = function NotesTableScreen({
    collection,
    collectionId,
    collections,
    collectionsError,
    loadingCollections,
    onNoteCountChange,
    isNewCollection = false,
    draftCollectionName = "",
    onNewCollectionNameChange,
    onCancelNewCollection,
    savingNewCollection = false,
    draftCollectionError = "",
    onRenameCollection,
    onDeleteCollection,
    isCollectionEditing = false,
    collectionEditName = "",
    onCollectionEditNameChange,
    onCollectionEditNameBlur,
    onCollectionEditNameKeyDown,
    collectionEditFieldRef,
    collectionEditError = "",
    onSaveCollectionEdit,
    onCancelCollectionEdit,
    onDeleteCollectionEdit,
    savingCollectionEdit = false,
    deletingCollectionEdit = false,
    canSaveCollectionEdit = false,
    collectionEditDialog,
    controller,
    data,
    interactions,
    rowState,
    ui,
  }: NotesTableProperties & {
    readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
    readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
    readonly interactions: Readonly<
      ReturnType<typeof useNotesTableInteractions>
    >;
    readonly rowState: Readonly<ReturnType<typeof useNotesTableRowState>>;
    readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
  }): JSX.Element {
    const autoScrollTableShell = useTableDragScroll({
        dragStateRef: data.dragStateRef,
        tableScrollRef: controller.tableScrollRef,
        tableShellRef: data.tableShellRef,
      }),
      {
        actionError,
        bulkBarRef,
        bumpCollectionNoteCount,
        clearAllFilters,
        conditions,
        currentRoute,
        dragStateRef,
        editorOverlayRef,
        filterBarRef,
        handleConditionsChange,
        hasActiveFilters,
        loadError,
        loading,
        localToastRef,
        notes,
        retryNotesLoad,
        setActionError,
        shellToastRef,
        sortDirection,
        sortKey,
        tableFocusAnchorRef,
        tableScreenRef,
        tableShellRef,
        toggleColumnVisibility,
        toggleSort,
        visibleColumnKeys,
      } = data,
      {
        allVisibleSelected,
        canMoveNotes,
        cancelCollectionRename,
        clearSelection,
        collectionActionError,
        collectionNameFieldRef,
        collectionRenameDraft,
        collectionRenameErrorId,
        collectionRenameFieldRef,
        collectionTitleButtonRef,
        confirmDialog,
        confirmOpen,
        deferredOrderedNotes,
        handleCollectionRenameKeyDown,
        handleDeleteCollectionAction,
        handleNewCollectionNameKeyDown,
        handleNewCollectionSubmit,
        lastVisibleDataColumnKey,
        noCollections,
        orderedNotes,
        reorderHint,
        reorderRail,
        renamingCollection,
        resetTableState,
        rowsPending,
        savingCollectionRename,
        searchColumns,
        selectAllRef,
        selectedIdSet,
        selectedIds,
        selectedNotes,
        selectionTabArmedRef,
        setCollectionActionError,
        setCollectionRenameDraft,
        setShowShortcutsHelp,
        showShortcutsHelp,
        showingNewCollectionForm,
        startCollectionRename,
        submitCollectionRename,
        toggleAllVisible,
        visibleColumns,
      } = ui,
      { find, rowModelsByNoteId, table } = controller,
      {
        applyOwnership,
        applyTags,
        bulkBarExitNoteId,
        bulkOwnershipButtonRef,
        bulkTagsButtonRef,
        canReorder,
        changeSlideshowIndex,
        closeEditorRef,
        closeOwnershipPanel,
        closePreview,
        closeSlideshow,
        closeTagsPanel,
        createPositionMode,
        createPositionReferenceId,
        currentEditingNotePosition,
        editingNoteId,
        editorOverlayOpen,
        focusRowActionsButtonByNoteId,
        focusRowCheckboxByNoteId,
        guardEditorExit,
        handleAddBeforeEditingNote,
        handleBulkDelete,
        handleClearAllTags,
        handleDeleteEditingNote,
        handleEditorDirtyChange,
        handleEditorImagePreviewChange,
        handleMoveStayed,
        handleReorder,
        handleSaveEditedNote,
        handleSelectionReorder,
        handleUndoReorder,
        jumpEditorToPosition,
        jumpPreview,
        jumpToPreview,
        movePreview,
        moveRequest,
        navigateToAdjacentEdit,
        nextEditingNoteId,
        openCreateNote,
        openCreateNoteOverSlideshow,
        openEditor,
        openMoveForSelection,
        openPreview,
        ownershipError,
        ownershipOpen,
        ownershipSaving,
        previousEditingNoteId,
        reorderAnnouncement,
        reorderLoading,
        reorderUndo,
        reorderUndoAvailable,
        resetEditorOverlayScroll,
        setMoveRequest,
        setThumbPreviewState,
        slideshowFilterConditions,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        tagVocabulary,
        tagVocabularyError,
        tagVocabularyLoading,
        tagsError,
        tagsOpen,
        tagsSaving,
        thumbPreviewState,
        toggleOwnershipPanel,
        toggleTagsPanel,
        totalNotesInEditorList,
      } = interactions,
      { rowHandlers, selectionReorderRun } = rowState,
      resolvedFrontThumb = resolveFrontThumb(
        thumbPreviewState,
        rowModelsByNoteId,
      ),
      resolvedMove = resolveMoveRequest({
        bumpCollectionNoteCount,
        collectionId,
        collections,
        handleMoveStayed,
        moveRequest,
        notes,
        onNoteCountChange,
        setMoveRequest,
      }),
      footerHintValue = resolveFooterHint(reorderHint),
      footerStatusValue = resolveFooterStatus({
        handleUndoReorder,
        reorderLoading,
        reorderUndo,
        reorderUndoAvailable,
      }),
      railStartValue = resolveRailStart({
        isCollectionEditing,
        isNewCollection,
        noCollections,
        openCreateNote,
        showingNewCollectionForm,
      });

    return (
      <section
        className="screen-stack"
        ref={(element: LockedHTMLElement | null): void => {
          Reflect.set(tableScreenRef, "current", element);
        }}
      >
        <NotesTableLayers
          changeSlideshowIndex={changeSlideshowIndex}
          closePreview={closePreview}
          closeSlideshow={closeSlideshow}
          collection={collection}
          collectionId={collectionId}
          confirmDialog={confirmDialog}
          createPositionMode={createPositionMode}
          createPositionReferenceId={createPositionReferenceId}
          currentEditingNotePosition={currentEditingNotePosition}
          currentPreviewKind={currentRoute.previewKind}
          editorOverlayOpen={editorOverlayOpen}
          editorOverlayRef={editorOverlayRef}
          editingNoteId={editingNoteId}
          filterConditions={slideshowFilterConditions}
          frontThumb={resolvedFrontThumb}
          handleAddBeforeEditingNote={handleAddBeforeEditingNote}
          handleDeleteEditingNote={handleDeleteEditingNote}
          handleEditorDirtyChange={handleEditorDirtyChange}
          handleEditorImagePreviewChange={handleEditorImagePreviewChange}
          handleSaveEditedNote={handleSaveEditedNote}
          jumpPreview={jumpPreview}
          jumpToPreview={jumpToPreview}
          movePreview={movePreview}
          nextEditingNoteId={nextEditingNoteId}
          notes={slideshowNotes}
          onAdd={openCreateNoteOverSlideshow}
          onCancelEditor={() => {
            guardEditorExit(() => closeEditorRef.current?.());
          }}
          onCopyError={setActionError}
          onEdit={openEditor}
          onEditorReady={resetEditorOverlayScroll}
          onJumpEditor={jumpEditorToPosition}
          onNavigateNext={() => {
            guardEditorExit(() => {
              navigateToAdjacentEdit(nextEditingNoteId);
            });
          }}
          onNavigatePrevious={() => {
            guardEditorExit(() => {
              navigateToAdjacentEdit(previousEditingNoteId);
            });
          }}
          onOpenPreview={openPreview}
          onThumbPreviewError={() => {
            setThumbPreviewState(undefined);
          }}
          previousEditingNoteId={previousEditingNoteId}
          shortcutsDisabled={confirmOpen}
          slideshowIndex={slideshowIndex}
          slideshowOpen={slideshowOpen}
          thumbPreview={thumbPreviewState}
          totalNotesInEditorList={totalNotesInEditorList}
        />

        <NotesTableBody
          actionError={actionError}
          bulk={{
            barRef: bulkBarRef,
            canMove: canMoveNotes,
            canMoveSelectionDown: selectionReorderRun?.canMoveDown ?? false,
            canMoveSelectionUp: selectionReorderRun?.canMoveUp ?? false,
            canReorder: reorderRail,
            onClear: clearSelection,
            onDelete: handleBulkDelete,
            onLeaveBackward: () => {
              Reflect.set(selectionTabArmedRef, "current", false);
              focusRowActionsButtonByNoteId(bulkBarExitNoteId());
            },
            onLeaveForward: () => {
              Reflect.set(selectionTabArmedRef, "current", false);
              focusRowCheckboxByNoteId(bulkBarExitNoteId());
            },
            onMove: openMoveForSelection,
            onMoveSelectionDown: () => {
              handleSelectionReorder(1);
            },
            onMoveSelectionUp: () => {
              handleSelectionReorder(-1);
            },
            onOwnership: toggleOwnershipPanel,
            onTags: toggleTagsPanel,
            ownershipOpen,
            ownershipSaving,
            reorderLoading,
            selectedCount: selectedIds.length,
            selectionContiguous: selectionReorderRun != undefined,
            tagsOpen,
            tagsSaving,
          }}
          collectionsError={collectionsError}
          container={{
            hasActiveFilters,
            isCollectionEditing,
            isNewCollection,
            loadError,
            loading,
            loadingCollections,
            noCollections,
            notes,
            notesCount: notes.length,
            onClearFilters: clearAllFilters,
            onCreateNote: openCreateNote,
            onRetryLoad: retryNotesLoad,
          }}
          handlers={rowHandlers}
          heading={{
            canSaveCollectionEdit,
            cancelCollectionRename,
            collection,
            collectionActionError,
            collectionEditDialog,
            collectionEditError,
            collectionEditFieldRef,
            collectionEditName,
            collectionNameFieldRef,
            collectionRenameDraft,
            collectionRenameErrorId,
            collectionRenameFieldRef,
            collectionTitleButtonRef,
            deletingCollectionEdit,
            draftCollectionError,
            draftCollectionName,
            handleCollectionRenameKeyDown,
            handleDeleteCollectionAction,
            handleNewCollectionNameKeyDown,
            handleNewCollectionSubmit,
            isCollectionEditing,
            isNewCollection,
            loadingCollections,
            onCancelCollectionEdit,
            onCancelNewCollection,
            onCollectionEditNameBlur,
            onCollectionEditNameChange,
            onCollectionEditNameKeyDown,
            onDeleteCollection,
            onDeleteCollectionEdit,
            onNewCollectionNameChange,
            onRenameCollection,
            onSaveCollectionEdit,
            renamingCollection,
            savingCollectionEdit,
            savingCollectionRename,
            savingNewCollection,
            setCollectionActionError,
            setCollectionRenameDraft,
            showingNewCollectionForm,
            startCollectionRename,
            submitCollectionRename: (event) => {
              void submitCollectionRename(event);
            },
          }}
          inert={editorOverlayOpen || slideshowOpen}
          localToastRef={localToastRef}
          move={resolvedMove}
          panels={{
            bulkBarRef,
            onApplyOwnership: applyOwnership,
            onApplyTags: applyTags,
            onClearAllTags: handleClearAllTags,
            onCloseOwnership: closeOwnershipPanel,
            onCloseTags: closeTagsPanel,
            ownershipButtonRef: bulkOwnershipButtonRef,
            ownershipError,
            ownershipOpen,
            ownershipSaving,
            selectedNotes,
            tagVocabulary,
            tagVocabularyError,
            tagVocabularyLoading,
            tagsButtonRef: bulkTagsButtonRef,
            tagsError,
            tagsOpen,
            tagsSaving,
          }}
          showLocalToastHost={!shellToastRef}
          table={{
            allVisibleSelected,
            canMove: canMoveNotes,
            canReorder,
            columns: visibleColumns,
            conditions,
            dragStateRef,
            filterBarRef,
            findStatus: find.status,
            focusAnchorRef: tableFocusAnchorRef,
            footerHint: footerHintValue,
            footerStatus: footerStatusValue,
            hideableColumns,
            lastVisibleDataColumnKey,
            loading,
            onCloseShortcuts: () => {
              setShowShortcutsHelp(false);
            },
            onConditionsChange: handleConditionsChange,
            onDragOver: autoScrollTableShell,
            onReorder: handleReorder,
            onResetView: resetTableState,
            onToggleColumn: toggleColumnVisibility,
            railStart: railStartValue,
            reorderAnnouncement,
            reorderRail,
            rows: deferredOrderedNotes,
            rowsCount: orderedNotes.length,
            rowsPending,
            searchColumns,
            selectAllRef,
            selectedIdSet,
            shellRef: tableShellRef,
            showShortcutsHelp,
            sortDirection,
            sortKey,
            table,
            toggleAllVisible,
            toggleSort,
            visibleColumnKeys,
          }}
        />
      </section>
    );
  },
  NotesTable = function NotesTable(
    properties: NotesTableProperties,
  ): JSX.Element {
    const initialRoute = useMemo<TableRoute>(() => {
        if (typeof window === "undefined") {
          return emptyTableRoute();
        }
        return parseTableHash(globalThis.location.hash);
      }, []),
      location = useLocation(),
      currentRoute = parseTableHash(location.hash),
      data = useNotesTableData({
        ...properties,
        currentRoute,
        initialRoute,
        location,
      }),
      ui = useNotesTableUiState(properties, data),
      controller = useNotesTableController(properties, data, ui),
      interactions = useNotesTableInteractions({
        controller,
        data,
        props: properties,
        ui,
      }),
      rowState = useNotesTableRowState({
        controller,
        data,
        interactions,
        ui,
      });

    useTableFocusGlue({
      allVisibleSelected: ui.allVisibleSelected,
      clearRowCursor: interactions.clearRowCursor,
      collectionId: properties.collectionId,
      conditions: data.conditions,
      cursor: controller.cursor,
      deferredAnchorFocusRef: data.deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      editorCloseFocusRef: data.editorCloseFocusRef,
      editorOverlayOpen: interactions.editorOverlayOpen,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
      focusRowByNoteId: controller.focusRowByNoteId,
      focusTableAnchor: ui.focusTableAnchor,
      lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
      loading: data.loading,
      notesCollectionIdRef: data.notesCollectionIdRef,
      orderedNotes: ui.orderedNotes,
      pendingHighlightNoteIdsRef: data.pendingHighlightNoteIdsRef,
      pendingSlideshowLandingRef: interactions.pendingSlideshowLandingRef,
      resetColumnScroll: controller.resetColumnScroll,
      rowVirtualizer: controller.rowVirtualizer,
      rowsPending: ui.rowsPending,
      selectAllRef: ui.selectAllRef,
      selectionTabArmedRef: ui.selectionTabArmedRef,
      slideshowRouteActive: interactions.slideshowRouteActive,
      someVisibleSelected: ui.someVisibleSelected,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
      tableScrollRef: controller.tableScrollRef,
    });

    useTableShortcuts({
      activeNoteId: controller.activeNoteId,
      announceReorderBlock: interactions.announceReorderBlock,
      bulkBarRef: data.bulkBarRef,
      canRenameCollection: Boolean(properties.onRenameCollection),
      canReorder: interactions.canReorder,
      cancelCollectionRename: ui.cancelCollectionRename,
      clearRowCursor: interactions.clearRowCursor,
      clearSelection: ui.clearSelection,
      collection: properties.collection,
      collectionId: properties.collectionId,
      confirmOpenRef: ui.confirmOpenRef,
      editorOverlayOpen: interactions.editorOverlayOpen,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      findHandleShortcut: controller.find.handleShortcut,
      focusFilterBar: () => data.filterBarRef.current?.focus(),
      focusRowByNoteId: controller.focusRowByNoteId,
      focusTableAnchor: ui.focusTableAnchor,
      focusedRowIdRef: controller.focusedRowIdRef,
      handleCopyNoteDetails: (note) =>
        void interactions.handleCopyNoteDetails(note),
      handleDeleteNote: interactions.handleDeleteNote,
      handleKeyboardReorder: interactions.handleKeyboardReorder,
      hasActiveFilters: data.hasActiveFilters,
      isCollectionEditing: Boolean(properties.isCollectionEditing),
      isNewCollection: Boolean(properties.isNewCollection),
      moveRowFocus: interactions.moveRowFocus,
      noCollections: ui.noCollections,
      onCancelCollectionEdit: properties.onCancelCollectionEdit,
      openCreateNote: interactions.openCreateNote,
      openCreateNoteAfter: interactions.openCreateNoteAfter,
      openEditor: interactions.openEditor,
      openSlideshow: interactions.openSlideshow,
      orderedNotes: ui.orderedNotes,
      pageTable: interactions.pageTable,
      panColumnsBy: controller.panColumnsBy,
      panColumnsToEdge: controller.panColumnsToEdge,
      renamingCollection: ui.renamingCollection,
      reorderHint: ui.reorderHint,
      reorderRail: ui.reorderRail,
      reorderSaveInFlightRef: interactions.reorderSaveInFlightRef,
      rowActionsMenuMapRef: rowState.rowActionsMenuMapRef,
      rowElementMapRef: controller.rowElementMapRef,
      savingCollectionRename: ui.savingCollectionRename,
      selectAllRef: ui.selectAllRef,
      selectedIdsRef: ui.selectedIdsRef,
      selectionTabArmedRef: ui.selectionTabArmedRef,
      setConditions: data.setConditions,
      setShowShortcutsHelp: ui.setShowShortcutsHelp,
      showShortcutsHelp: ui.showShortcutsHelp,
      slideshowRouteActive: interactions.slideshowRouteActive,
      startCollectionRename: ui.startCollectionRename,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
      tableScreenRef: data.tableScreenRef,
      tableShellRef: data.tableShellRef,
    });

    return (
      <NotesTableScreen
        {...properties}
        controller={controller}
        data={data}
        interactions={interactions}
        rowState={rowState}
        ui={ui}
      />
    );
  };

export default NotesTable;
