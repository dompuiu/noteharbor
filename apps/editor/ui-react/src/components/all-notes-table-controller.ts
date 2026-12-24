import { useRef, useState } from "react";
import type AllNotesTableTypes from "./all-notes-table.types";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesTableEffectsModule from "./all-notes-table-effects";
import allNotesTableLabelsModule from "./all-notes-table-labels";
import useAllNotesKeydown from "./all-notes-table-keyboard";
import useAllNotesRowHandlers from "./all-notes-table-row-handlers";
import useNotesTable from "../lib/use-notes-table";

type AllNotesKeyContext = AllNotesTableTypes["AllNotesKeyContext"];
type AllNotesTableProperties = AllNotesTableTypes["AllNotesTableProperties"];
type FilterBarHandle = AllNotesTableTypes["FilterBarHandle"];
type NotesTableController = ReturnType<typeof useNotesTable>;

interface DragState {
  readonly draggedNoteId: number | undefined;
  readonly dropTarget:
    | {
        readonly noteId: number;
        readonly placement: TableViewTypes.DropPlacement;
      }
    | undefined;
}

interface AllNotesTableState {
  readonly dragStateReference: LockedReferenceObject<DragState>;
  readonly filterBarReference: LockedReferenceObject<FilterBarHandle | null>;
  readonly paintedConditions: readonly DomainTypes.FilterCondition[];
  readonly previousSlideshowActiveReference: LockedReferenceObject<boolean>;
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  readonly showShortcutsHelp: boolean;
  readonly tableFocusAnchorReference: LockedReferenceObject<LockedHTMLElement | null>;
}

interface AllNotesTableRows {
  readonly effectiveSortKey: string;
  readonly rowHandlers: ReturnType<typeof useAllNotesRowHandlers>;
  readonly selectedIdSet: { readonly has: (noteId: number) => boolean };
  readonly summary: string;
}

interface AllNotesTableController {
  readonly properties: AllNotesTableProperties;
  readonly rows: AllNotesTableRows;
  readonly state: AllNotesTableState;
  readonly table: NotesTableController;
}

const { allNotesDefaultSortKey } = allNotesColumnsModule,
  {
    useAllNotesDocumentFocus,
    useAllNotesSlideshowRestore,
    useAllNotesStaleCursor,
  } = allNotesTableEffectsModule,
  {
    allNotesSortLabel,
    allNotesSortStatus,
    collectionCountLabel,
    noteCountLabel,
  } = allNotesTableLabelsModule,
  initialDragState: DragState = {
    draggedNoteId: undefined,
    dropTarget: undefined,
  },
  useAllNotesTableState = function useAllNotesTableState(
    properties: AllNotesTableProperties,
  ): AllNotesTableState {
    const paintedConditions =
        properties.paintedConditions ?? properties.conditions,
      filterBarReference = useRef<FilterBarHandle | null>(null),
      tableFocusAnchorReference = useRef<HTMLElement | null>(null),
      previousSlideshowActiveReference = useRef(properties.slideshowActive),
      dragStateReference = useRef<DragState>(initialDragState),
      [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
    return {
      dragStateReference,
      filterBarReference,
      paintedConditions,
      previousSlideshowActiveReference,
      setShowShortcutsHelp,
      showShortcutsHelp,
      tableFocusAnchorReference,
    };
  },
  buildAllNotesTableQueryOptions = function buildAllNotesTableQueryOptions(
    properties: AllNotesTableProperties,
    state: AllNotesTableState,
  ): Parameters<typeof useNotesTable>[0] {
    return {
      allRows: properties.allNotes,
      columns: properties.columns,
      conditions: state.paintedConditions,
      hasActiveFilters: properties.hasActiveFilters,
      onFocusAnchor: (): void => {
        state.tableFocusAnchorReference.current?.focus({ preventScroll: true });
      },
      onPanEnd: undefined,
      onSearchAll: properties.onSearchAll,
      resetKey: undefined,
      rows: properties.notes,
      searchColumns: properties.searchColumns,
    };
  },
  useAllNotesTableQuery = function useAllNotesTableQuery(
    properties: AllNotesTableProperties,
    state: AllNotesTableState,
  ): NotesTableController {
    return useNotesTable(buildAllNotesTableQueryOptions(properties, state));
  },
  useAllNotesTableRows = function useAllNotesTableRows(
    properties: AllNotesTableProperties,
    table: NotesTableController,
  ): AllNotesTableRows {
    const effectiveSortKey = properties.sortKey ?? allNotesDefaultSortKey,
      sortLabel = allNotesSortLabel(effectiveSortKey),
      rowHandlers = useAllNotesRowHandlers({
        cursor: table.cursor,
        notes: properties.notes,
        onApplyTagFilter: properties.onApplyTagFilter,
        onOpenNote: properties.onOpenNote,
      }),
      summary = `Showing ${properties.notes.length} of ${noteCountLabel(properties.totalCount)} across ${collectionCountLabel(properties.collectionCount)}${allNotesSortStatus(properties.sortKey, properties.sortDirection, sortLabel)}${table.find.status}`;
    return {
      effectiveSortKey,
      rowHandlers,
      selectedIdSet: new Set<number>(),
      summary,
    };
  },
  useAllNotesTableCursorEffects = function useAllNotesTableCursorEffects(
    properties: AllNotesTableProperties,
    state: AllNotesTableState,
    table: NotesTableController,
  ): void {
    useAllNotesStaleCursor({
      cursor: table.cursor,
      paintedConditions: state.paintedConditions,
      sortDirection: properties.sortDirection,
      sortKey: properties.sortKey,
      visibleColumnKeys: properties.visibleColumnKeys,
    });
    useAllNotesDocumentFocus({ cursor: table.cursor });
    useAllNotesSlideshowRestore({
      cursor: table.cursor,
      notes: properties.notes,
      previousSlideshowActiveRef: state.previousSlideshowActiveReference,
      slideshowActive: properties.slideshowActive,
    });
  },
  buildAllNotesKeyContext = function buildAllNotesKeyContext(
    properties: AllNotesTableProperties,
    state: AllNotesTableState,
    table: NotesTableController,
  ): AllNotesKeyContext {
    return {
      columnPan: table.columnPan,
      cursor: table.cursor,
      filterBarRef: state.filterBarReference,
      find: table.find,
      hasActiveFilters: properties.hasActiveFilters,
      onClearFilters: properties.onClearFilters,
      setShowShortcutsHelp: state.setShowShortcutsHelp,
      showShortcutsHelp: state.showShortcutsHelp,
      slideshowActive: properties.slideshowActive,
      tableFocusAnchorRef: state.tableFocusAnchorReference,
    };
  },
  useAllNotesTableKeyboardEffects = function useAllNotesTableKeyboardEffects(
    properties: AllNotesTableProperties,
    state: AllNotesTableState,
    table: NotesTableController,
  ): void {
    useAllNotesKeydown(buildAllNotesKeyContext(properties, state, table));
  },
  useAllNotesTableEffects = function useAllNotesTableEffects(
    properties: AllNotesTableProperties,
    state: AllNotesTableState,
    table: NotesTableController,
  ): void {
    useAllNotesTableCursorEffects(properties, state, table);
    useAllNotesTableKeyboardEffects(properties, state, table);
  },
  useAllNotesTableController = function useAllNotesTableController(
    properties: AllNotesTableProperties,
  ): AllNotesTableController {
    const state = useAllNotesTableState(properties),
      table = useAllNotesTableQuery(properties, state),
      rows = useAllNotesTableRows(properties, table);
    useAllNotesTableEffects(properties, state, table);
    return { properties, rows, state, table };
  };

export default useAllNotesTableController;
