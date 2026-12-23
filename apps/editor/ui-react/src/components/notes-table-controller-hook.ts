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

const { clearCursorSelection } = notesTableHandoffModule,
  useNotesTableController = function useNotesTableController(
    { collectionId }: Readonly<Pick<NotesTableProperties, "collectionId">>,
    data: Readonly<ReturnType<typeof useNotesTableData>>,
    ui: Readonly<ReturnType<typeof useNotesTableUiState>>,
  ): NotesTableControllerResult {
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
      { columnPan } = table,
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
  };

export default useNotesTableController;
