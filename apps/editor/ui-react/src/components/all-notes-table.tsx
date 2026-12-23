import { type JSX, useRef, useState } from "react";
import AddNoteButton from "./add-note-button";
import type AllNotesTableTypes from "./all-notes-table.types";
import NotesTableView from "./notes-table-view";
import SelectField from "./select-field";
import type TableViewTypes from "../types/table-view";
import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesTableEffectsModule from "./all-notes-table-effects";
import allNotesTableLabelsModule from "./all-notes-table-labels";
import useAllNotesKeydown from "./all-notes-table-keyboard";
import useAllNotesRowHandlers from "./all-notes-table-row-handlers";
import useNotesTable from "../lib/use-notes-table";

interface DragState {
  readonly draggedNoteId: number | undefined;
  readonly dropTarget:
    | {
        readonly noteId: number;
        readonly placement: TableViewTypes.DropPlacement;
      }
    | undefined;
}

// The shared table view, the select and the add button are still untyped JS
// Modules; give this file the prop contract it feeds them.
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
  TypedNotesTableView = NotesTableView,
  TypedSelectField = SelectField,
  TypedAddNoteButton = AddNoteButton,
  AllNotesTable = function AllNotesTable({
    allNotes,
    canResetView,
    collectionCount,
    collectionOptions,
    columns,
    conditions,
    emptyContent,
    hasActiveFilters,
    hideableColumns,
    lastVisibleDataColumnKey,
    notes,
    onAddNote,
    onApplyTagFilter,
    onClearFilters,
    onCollectionChange,
    onConditionsChange,
    onOpenNote,
    onResetView,
    onSearchAll,
    onSort,
    onToggleColumn,
    paintedConditions: paintedConditionsProperty,
    rowsPending = false,
    searchColumns,
    selectedCollectionId,
    showToolbar = true,
    slideshowActive,
    sortDirection,
    sortKey,
    tagNames,
    totalCount,
    visibleColumnKeys,
  }: AllNotesTableTypes["AllNotesTableProperties"]): JSX.Element {
    // The filter bar keeps the urgent conditions; the rows and their marks land
    // One deferred step later. Without a deferred copy the two are the same.
    const paintedConditions = paintedConditionsProperty ?? conditions,
      filterBarReference = useRef<AllNotesTableTypes["FilterBarHandle"] | null>(
        null,
      ),
      tableFocusAnchorReference = useRef<HTMLElement | null>(null),
      previousSlideshowActiveReference = useRef(slideshowActive),
      dragStateReference = useRef<DragState>({
        draggedNoteId: undefined,
        dropTarget: undefined,
      }),
      [showShortcutsHelp, setShowShortcutsHelp] = useState(false),
      table = useNotesTable({
        allRows: allNotes,
        columns,
        conditions: paintedConditions,
        hasActiveFilters,
        onFocusAnchor: () =>
          tableFocusAnchorReference.current?.focus({ preventScroll: true }),
        onPanEnd: undefined,
        onSearchAll,
        resetKey: undefined,
        rows: notes,
        searchColumns,
      }),
      { cursor, find } = table,
      effectiveSortKey = sortKey ?? allNotesDefaultSortKey,
      sortLabel = allNotesSortLabel(effectiveSortKey),
      rowHandlers = useAllNotesRowHandlers({
        cursor,
        notes,
        onApplyTagFilter,
        onOpenNote,
      }),
      summary = `Showing ${notes.length} of ${noteCountLabel(totalCount)} across ${collectionCountLabel(collectionCount)}${allNotesSortStatus(sortKey, sortDirection, sortLabel)}${find.status}`,
      selectedIdSet = new Set<number>(),
      collectionPicker = (
        <TypedSelectField
          ariaLabel="Collection"
          onChange={(value) => {
            onCollectionChange(String(value));
          }}
          options={collectionOptions}
          value={selectedCollectionId ?? ""}
          wrapperClassName="all-notes-collection-picker"
        />
      );

    useAllNotesStaleCursor({
      cursor,
      paintedConditions,
      sortDirection,
      sortKey,
      visibleColumnKeys,
    });

    useAllNotesDocumentFocus({ cursor });

    useAllNotesSlideshowRestore({
      cursor,
      notes,
      previousSlideshowActiveRef: previousSlideshowActiveReference,
      slideshowActive,
    });

    useAllNotesKeydown({
      columnPan: table.columnPan,
      cursor,
      filterBarRef: filterBarReference,
      find,
      hasActiveFilters,
      onClearFilters,
      setShowShortcutsHelp,
      showShortcutsHelp,
      slideshowActive,
      tableFocusAnchorRef: tableFocusAnchorReference,
    });

    return (
      <TypedNotesTableView
        ariaLabel="All notes table"
        canResetView={canResetView}
        columns={columns}
        emptyContent={emptyContent}
        emptyView={notes.length === 0 && !rowsPending}
        filterBar={{
          conditions,
          hasRows: notes.length > 0,
          onConditionsChange,
          searchColumns,
          tagNames,
        }}
        filterBarRef={filterBarReference}
        focusAnchorRef={tableFocusAnchorReference}
        footerSummary={summary}
        handlers={rowHandlers}
        hideableColumns={hideableColumns}
        lastVisibleDataColumnKey={lastVisibleDataColumnKey}
        onCloseShortcuts={() => {
          setShowShortcutsHelp(false);
        }}
        onResetView={onResetView}
        onToggleColumn={onToggleColumn}
        railStart={
          <>
            <TypedAddNoteButton
              disabled={collectionCount === 0}
              onClick={onAddNote}
            />
            {collectionPicker}
          </>
        }
        resetTitle="Clears the collection scope, filters and sort — keeps your columns"
        rows={notes}
        showShortcutsHelp={showShortcutsHelp}
        showToolbar={showToolbar}
        surface={{
          allVisibleSelected: false,
          ariaBusy: rowsPending,
          canMove: false,
          canReorder: false,
          dragStateRef: dragStateReference,
          loading: false,
          onReorder: () => {},
          reorderRail: false,
          selectedIdSet,
          sortDirection,
          sortKey: effectiveSortKey,
          toggleAllVisible: () => {},
          toggleSort: onSort,
        }}
        table={table}
        visibleColumnKeys={visibleColumnKeys}
      />
    );
  };

export default AllNotesTable;
