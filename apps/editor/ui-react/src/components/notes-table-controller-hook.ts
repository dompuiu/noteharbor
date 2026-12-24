import { useCallback, useLayoutEffect } from "react";
import type { NotesTableController } from "./notes-table-view";
import type NotesTableProperties from "./notes-table.types";
import type TableViewTypes from "../types/table-view";
import notesTableHandoffModule from "./notes-table-handoff";
import useNotesTable from "../lib/use-notes-table";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";

interface NotesTableControllerResult {
  readonly activeNoteId: TableViewTypes.TableCursor["activeNoteId"];
  readonly clearRowCursor: () => void;
  readonly columnPan: TableViewTypes.ColumnPan;
  readonly cursor: TableViewTypes.TableCursor;
  readonly find: TableViewTypes.TableFindController;
  readonly focusRowByNoteId: TableViewTypes.TableCursor["focusRowByNoteId"];
  readonly focusedRowIdRef: TableViewTypes.TableCursor["focusedRowIdRef"];
  readonly moveCursorFocus: TableViewTypes.TableCursor["moveRowFocus"];
  readonly pageCursor: TableViewTypes.TableCursor["pageRows"];
  readonly panColumnsBy: TableViewTypes.ColumnPan["panColumnsBy"];
  readonly panColumnsToEdge: TableViewTypes.ColumnPan["panColumnsToEdge"];
  readonly resetColumnScroll: TableViewTypes.ColumnPan["resetColumnScroll"];
  readonly rowElementMapRef: TableViewTypes.TableCursor["rowElementMapRef"];
  readonly rowModelsByNoteId: NotesTableController["rowModelsByNoteId"];
  readonly rowVirtualizer: TableViewTypes.TableCursor["rowVirtualizer"];
  readonly setActiveNoteId: TableViewTypes.TableCursor["setActiveNoteId"];
  readonly table: NotesTableController;
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

type DataState = Readonly<ReturnType<typeof useNotesTableData>>;
type UiState = Readonly<ReturnType<typeof useNotesTableUiState>>;
type NotesTableOptions = Parameters<typeof useNotesTable>[0];

type ControllerDataSourceProperties = Pick<
  NotesTableOptions,
  | "allRows"
  | "columns"
  | "conditions"
  | "hasActiveFilters"
  | "indexRows"
  | "measureDeps"
  | "onSearchAll"
  | "resetKey"
  | "rows"
  | "searchColumns"
>;

type ControllerCursorProperties = Pick<
  NotesTableControllerResult,
  | "activeNoteId"
  | "clearRowCursor"
  | "columnPan"
  | "cursor"
  | "find"
  | "focusRowByNoteId"
  | "focusedRowIdRef"
  | "moveCursorFocus"
  | "pageCursor"
>;
type ControllerTableProperties = Pick<
  NotesTableControllerResult,
  | "panColumnsBy"
  | "panColumnsToEdge"
  | "resetColumnScroll"
  | "rowElementMapRef"
  | "rowModelsByNoteId"
  | "rowVirtualizer"
  | "setActiveNoteId"
  | "table"
  | "tableScrollRef"
>;

const { clearCursorSelection } = notesTableHandoffModule,
  createPanEndHandler = function createPanEndHandler(
    data: DataState,
  ): () => void {
    return function handlePanEnd(): void {
      // A pan captures the pointer to the scroller, so the row's mouseup may
      // Never run. Reset here so a stale press flag cannot suppress a later
      // Keyboard paint.
      Reflect.set(data.mouseFocusSuppressRef, "current", false);
    };
  },
  buildNotesDataSourceOptions = function buildNotesDataSourceOptions(
    collectionId: number | undefined,
    data: DataState,
    ui: UiState,
  ): ControllerDataSourceProperties {
    return {
      allRows: data.notes,
      columns: ui.visibleColumns,
      conditions: ui.deferredConditions,
      hasActiveFilters: data.hasActiveFilters,
      indexRows: ui.orderedNotes,
      measureDeps: [data.loading, data.loadError],
      onSearchAll: data.clearFiltersAndResetDraft,
      resetKey: collectionId,
      rows: ui.deferredOrderedNotes,
      searchColumns: ui.searchColumns,
    };
  },
  buildNotesTableCallbackOptions = function buildNotesTableCallbackOptions(
    data: DataState,
    ui: UiState,
  ): Pick<NotesTableOptions, "onFocusAnchor" | "onPanEnd"> {
    return {
      onFocusAnchor: ui.focusTableAnchor,
      onPanEnd: createPanEndHandler(data),
    };
  },
  buildNotesTableOptions = function buildNotesTableOptions(
    collectionId: number | undefined,
    data: DataState,
    ui: UiState,
  ): NotesTableOptions {
    return {
      ...buildNotesDataSourceOptions(collectionId, data, ui),
      ...buildNotesTableCallbackOptions(data, ui),
    };
  },
  useClearRowCursor = function useClearRowCursor(
    cursor: Readonly<TableViewTypes.TableCursor>,
  ): () => void {
    const { focusedRowIdRef, setActiveNoteId } = cursor;
    return useCallback(() => {
      // The keyboard cursor is focus memory plus paint: both must drop
      // Together so the highlight can never outlive its focus target or
      // Vice versa. The last-focused-row memory is deliberately left alone —
      // It is what lets the editor overlay hand the cursor back on close.
      clearCursorSelection(focusedRowIdRef, setActiveNoteId);
    }, [focusedRowIdRef, setActiveNoteId]);
  },
  useStoreResetColumnScroll = function useStoreResetColumnScroll(
    resetColumnScroll: TableViewTypes.ColumnPan["resetColumnScroll"],
    resetColumnScrollReference: LockedReferenceObject<(() => void) | undefined>,
  ): void {
    // The filter reset effects run in the passive phase.
    useLayoutEffect(() => {
      Reflect.set(resetColumnScrollReference, "current", resetColumnScroll);
    }, [resetColumnScroll, resetColumnScrollReference]);
  },
  buildControllerCursorResult = function buildControllerCursorResult(
    table: NotesTableController,
    clearRowCursor: () => void,
  ): ControllerCursorProperties {
    return {
      activeNoteId: table.cursor.activeNoteId,
      clearRowCursor,
      columnPan: table.columnPan,
      cursor: table.cursor,
      find: table.find,
      focusRowByNoteId: table.cursor.focusRowByNoteId,
      focusedRowIdRef: table.cursor.focusedRowIdRef,
      moveCursorFocus: table.cursor.moveRowFocus,
      pageCursor: table.cursor.pageRows,
    };
  },
  buildControllerTableResult = function buildControllerTableResult(
    table: NotesTableController,
  ): ControllerTableProperties {
    const { rowElementMapRef, rowVirtualizer, setActiveNoteId } = table.cursor;
    return {
      panColumnsBy: table.columnPan.panColumnsBy,
      panColumnsToEdge: table.columnPan.panColumnsToEdge,
      resetColumnScroll: table.columnPan.resetColumnScroll,
      rowElementMapRef,
      rowModelsByNoteId: table.rowModelsByNoteId,
      rowVirtualizer,
      setActiveNoteId,
      table,
      tableScrollRef: table.cursor.scrollRef,
    };
  },
  buildControllerResult = function buildControllerResult(
    table: NotesTableController,
    clearRowCursor: () => void,
  ): NotesTableControllerResult {
    return {
      ...buildControllerCursorResult(table, clearRowCursor),
      ...buildControllerTableResult(table),
    };
  },
  useNotesTableController = function useNotesTableController(
    { collectionId }: Readonly<Pick<NotesTableProperties, "collectionId">>,
    data: DataState,
    ui: UiState,
  ): NotesTableControllerResult {
    const table = useNotesTable(buildNotesTableOptions(collectionId, data, ui)),
      clearRowCursor = useClearRowCursor(table.cursor);
    useStoreResetColumnScroll(
      table.columnPan.resetColumnScroll,
      data.resetColumnScrollRef,
    );
    return buildControllerResult(table, clearRowCursor);
  };

export default useNotesTableController;
