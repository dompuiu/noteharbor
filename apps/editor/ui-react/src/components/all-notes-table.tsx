import {
  type ComponentType,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useInsertionEffect,
  useRef,
  useState,
} from "react";
import AddNoteButton from "./add-note-button";
import type DomainTypes from "../types/domain";
import NotesTableView from "./notes-table-view";
import SelectField from "./select-field";
import allNotesColumnsModule from "../lib/all-notes-columns";
import editableElementModule from "../lib/editable-element";
import resolveListboxMove from "../lib/listbox-move";
import tableColumnPanModule from "../lib/table-column-pan";
import tableColumnsModule from "../lib/table-columns";
import useNotesTable from "../lib/use-notes-table";

interface CollectionOption {
  label: string;
  value: string;
}

interface DragState {
  draggedNoteId: number | undefined;
  dropTarget: string | undefined;
}

interface RowHandlersImpl {
  onApplyTagFilter: (tagName: string, options?: { replace?: boolean }) => void;
  onOpenNote: (note: DomainTypes.Note) => void;
  onRowClick: (
    note: DomainTypes.Note,
    event: ReactMouseEvent<HTMLElement>,
  ) => void;
  onRowElement: (noteId: number, element: HTMLElement | null) => void;
  onRowFocus: (note: DomainTypes.Note) => void;
  onRowKeyDown: (
    note: DomainTypes.Note,
    event: ReactKeyboardEvent<HTMLElement>,
  ) => void;
}

interface RowHandlers {
  onActionsRef: () => void;
  onApplyTagFilter: RowHandlersImpl["onApplyTagFilter"];
  onCopyNote: () => void;
  onDeleteNote: () => void;
  onEditNote: () => void;
  onInsertNoteAfter: () => void;
  onMoveNote: () => void;
  onOpenNote: RowHandlersImpl["onOpenNote"];
  onReorderNote: () => void;
  onRowBlur: () => void;
  onRowClick: RowHandlersImpl["onRowClick"];
  onRowElement: RowHandlersImpl["onRowElement"];
  onRowFocus: RowHandlersImpl["onRowFocus"];
  onRowKeyDown: RowHandlersImpl["onRowKeyDown"];
  onRowMouseDown: () => void;
  onRowMouseUp: () => void;
  onThumbElement: () => void;
  onThumbEnter: () => void;
  onThumbLeave: () => void;
  onToggleSelection: () => void;
}

type ConditionsUpdater =
  | DomainTypes.FilterCondition[]
  | ((current: DomainTypes.FilterCondition[]) => DomainTypes.FilterCondition[]);

type NotesTable = ReturnType<typeof useNotesTable>;

type TableCursor = NotesTable["cursor"];

interface AllNotesKeyContext {
  columnPan: NotesTable["columnPan"];
  cursor: TableCursor;
  filterBarRef: RefObject<HTMLElement | null>;
  find: NotesTable["find"];
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  setShowShortcutsHelp: (isOpen: boolean) => void;
  showShortcutsHelp: boolean;
  slideshowActive: boolean;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
}

interface NotesTableViewSurface {
  allVisibleSelected: boolean;
  ariaBusy: boolean;
  canMove: boolean;
  canReorder: boolean;
  dragStateRef: RefObject<DragState>;
  loading: boolean;
  onReorder: () => void;
  reorderRail: boolean;
  selectedIdSet: Set<number>;
  sortDirection: DomainTypes.SortDirection;
  sortKey: string;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
}

interface NotesTableViewProperties {
  ariaLabel: string;
  canResetView: boolean;
  columns: DomainTypes.TableColumn[];
  emptyContent: ReactNode;
  emptyView: boolean;
  filterBar: {
    conditions: DomainTypes.FilterCondition[];
    hasRows: boolean;
    onConditionsChange: (updater: ConditionsUpdater) => void;
    searchColumns: DomainTypes.TableColumn[];
    tagNames: string[];
  };
  filterBarRef: RefObject<HTMLElement | null>;
  focusAnchorRef: RefObject<HTMLElement | null>;
  footerSummary: ReactNode;
  handlers: RowHandlers;
  hideableColumns: DomainTypes.TableColumn[];
  lastVisibleDataColumnKey: string | undefined;
  onCloseShortcuts: () => void;
  onResetView: () => void;
  onToggleColumn: (key: string) => void;
  railStart: ReactNode;
  resetTitle: string;
  rows: DomainTypes.Note[];
  showShortcutsHelp: boolean;
  showToolbar: boolean;
  surface: NotesTableViewSurface;
  table: NotesTable;
  visibleColumnKeys: string[];
}

interface SelectFieldOption {
  label: string;
  value: string;
}

interface SelectFieldProperties {
  ariaLabel: string;
  onChange: (value: string) => void;
  options: SelectFieldOption[];
  value: string | number;
  wrapperClassName?: string;
}

interface AddNoteButtonProperties {
  disabled?: boolean;
  onClick: () => void;
  shortcut?: string;
}

// The shared table view, the select and the add button are still untyped JS
// Modules; give this file the prop contract it feeds them.
const { COLUMN_SCROLL_STEP } = tableColumnPanModule,
  { allNotesDefaultSortKey } = allNotesColumnsModule,
  { getTableColumn } = tableColumnsModule,
  { isEditableElement } = editableElementModule,
  TypedNotesTableView =
    NotesTableView as unknown as ComponentType<NotesTableViewProperties>,
  TypedSelectField =
    SelectField as unknown as ComponentType<SelectFieldProperties>,
  TypedAddNoteButton =
    AddNoteButton as unknown as ComponentType<AddNoteButtonProperties>,
  noteCountLabel = function noteCountLabel(count: number): string {
    let text;
    if (count === 1) {
      text = "note";
    } else {
      text = "notes";
    }
    return `${count} ${text}`;
  },
  collectionCountLabel = function collectionCountLabel(count: number): string {
    let text;
    if (count === 1) {
      text = "collection";
    } else {
      text = "collections";
    }
    return `${count} ${text}`;
  },
  isInteractiveTarget = function isInteractiveTarget(
    target: EventTarget | undefined,
  ): boolean {
    return Boolean(
      target instanceof Element &&
      target.closest("a, button, select, input, label, textarea"),
    );
  },
  useAllNotesRowHandlers = function useAllNotesRowHandlers({
    cursor,
    onApplyTagFilter,
    onOpenNote,
  }: {
    cursor: TableCursor;
    onApplyTagFilter: AllNotesTableProperties["onApplyTagFilter"];
    onOpenNote: (note: DomainTypes.Note) => void;
  }): RowHandlers {
    const rowHandlerImplReference = useRef<RowHandlersImpl | undefined>(
        undefined,
      ),
      openNote = function openNote(note: DomainTypes.Note): void {
        cursor.markActiveNote(note.id);
        onOpenNote(note);
      };

    // Callback refs attach during layout, before any parent layout effect runs,
    // So mirror the handlers during mutation to be ready for the first rows.
    useInsertionEffect(() => {
      rowHandlerImplReference.current = {
        onApplyTagFilter,
        onOpenNote: openNote,
        onRowClick: (
          note: DomainTypes.Note,
          event: ReactMouseEvent<HTMLElement>,
        ) => {
          if (isInteractiveTarget(event.target)) {
            return;
          }

          openNote(note);
        },
        onRowElement: cursor.registerRowElement,
        onRowFocus: (note: DomainTypes.Note) => {
          cursor.markActiveNote(note.id);
        },
        onRowKeyDown: (
          note: DomainTypes.Note,
          event: ReactKeyboardEvent<HTMLElement>,
        ) => {
          if (event.target !== event.currentTarget) {
            return;
          }

          if (event.key !== "Enter") {
            return;
          }

          event.preventDefault();
          openNote(note);
        },
      };
    });

    // One stable handlers object keeps the memoized rows from re-rendering when
    // Only find or the cursor changed; every member reads the latest render
    // Through the ref above.
    {
      const rowHandlers: RowHandlers = {
        onActionsRef: noop,
        onApplyTagFilter: (tagName, options) =>
          rowHandlerImplReference.current?.onApplyTagFilter(tagName, options),
        onCopyNote: noop,
        onDeleteNote: noop,
        onEditNote: noop,
        onInsertNoteAfter: noop,
        onMoveNote: noop,
        onOpenNote: (note) => rowHandlerImplReference.current?.onOpenNote(note),
        onReorderNote: noop,
        onRowBlur: noop,
        onRowClick: (note, event) =>
          rowHandlerImplReference.current?.onRowClick(note, event),
        onRowElement: (noteId, element) =>
          rowHandlerImplReference.current?.onRowElement(noteId, element),
        onRowFocus: (note) => rowHandlerImplReference.current?.onRowFocus(note),
        onRowKeyDown: (note, event) =>
          rowHandlerImplReference.current?.onRowKeyDown(note, event),
        onRowMouseDown: noop,
        onRowMouseUp: noop,
        onThumbElement: noop,
        onThumbEnter: noop,
        onThumbLeave: noop,
        onToggleSelection: noop,
      };

      return rowHandlers;
    }
  },
  useAllNotesStaleCursor = function useAllNotesStaleCursor({
    cursor,
    paintedConditions,
    sortDirection,
    sortKey,
    visibleColumnKeys,
  }: {
    cursor: TableCursor;
    paintedConditions: DomainTypes.FilterCondition[];
    sortDirection: DomainTypes.SortDirection;
    sortKey: string | undefined;
    visibleColumnKeys: string[];
  }): void {
    const resetStaleCursor = useEffectEvent(() => {
      cursor.cancelPendingFocus();
      cursor.clearRowCursor();
    });

    useEffect(() => {
      // A filter, sort or column change produces a new row order: drop a
      // Not-yet-landed virtualized focus so the next arrow starts from the new
      // First row. The painted conditions land with the rows they mark.
      resetStaleCursor();
    }, [paintedConditions, sortDirection, sortKey, visibleColumnKeys]);
  },
  useAllNotesDocumentFocus = function useAllNotesDocumentFocus({
    cursor,
  }: {
    cursor: TableCursor;
  }): void {
    const handleDocumentFocusIn = useEffectEvent((event: FocusEvent) => {
      if (!(event.target instanceof Element)) {
        return;
      }

      if (
        event.target.closest("tr.table-row-link") ||
        event.target.closest(".table-find-bar") ||
        event.target.closest("#app-sidebar") ||
        event.target.closest(".table-rail")
      ) {
        return;
      }

      if (event.target === document.body) {
        return;
      }

      cursor.clearRowCursor();
    });

    useEffect(() => {
      // Focus moving out of a row and the table's own chrome drops the painted
      // Cursor. The sidebar keeps it lit while the rail is open, matching the
      // Collection table.
      document.addEventListener("focusin", handleDocumentFocusIn);
      return () =>
        document.removeEventListener("focusin", handleDocumentFocusIn);
    }, []);
  },
  restoreSlideshowRowFocus = function restoreSlideshowRowFocus(
    cursor: TableCursor,
    noteId: number,
  ): () => void {
    const frameId = requestAnimationFrame(() => {
      cursor.focusRowByNoteId(noteId);
    });
    return () => cancelAnimationFrame(frameId);
  },
  useAllNotesSlideshowRestore = function useAllNotesSlideshowRestore({
    cursor,
    notes,
    previousSlideshowActiveRef,
    slideshowActive,
  }: {
    cursor: TableCursor;
    notes: DomainTypes.Note[];
    previousSlideshowActiveRef: RefObject<boolean>;
    slideshowActive: boolean;
  }): void {
    const restoreCursorAfterSlideshow = useEffectEvent(() => {
      const wasActive = previousSlideshowActiveRef.current;
      previousSlideshowActiveRef.current = slideshowActive;

      if (!wasActive || slideshowActive) {
        return;
      }

      {
        const noteId = cursor.lastActiveNoteIdRef.current;

        if (noteId == undefined || notes.every((note) => note.id !== noteId)) {
          return;
        }

        return restoreSlideshowRowFocus(cursor, noteId);
      }
    });

    useEffect(
      // Returning from the slideshow hands the cursor back to the row that
      // Opened it, so Esc lands on the All notes page exactly where it left.
      () => restoreCursorAfterSlideshow(),
      [notes, slideshowActive],
    );
  },
  isSidebarTarget = function isSidebarTarget(
    target: EventTarget | undefined,
  ): boolean {
    return Boolean(target instanceof Element && target.closest("#app-sidebar"));
  },
  doesOverlayOwnKeys = function doesOverlayOwnKeys(
    target: EventTarget | undefined,
  ): boolean {
    return (
      (target instanceof Element &&
        Boolean(
          target.closest(
            "[role='dialog'], [role='menu'], [role='listbox'], .shortcuts-panel",
          ),
        )) ||
      Boolean(document.querySelector("[role='menu'], [role='listbox']"))
    );
  },
  shouldIgnoreAllNotesKey = function shouldIgnoreAllNotesKey({
    event,
    find,
    showShortcutsHelp,
    slideshowActive,
  }: {
    event: KeyboardEvent;
    find: NotesTable["find"];
    showShortcutsHelp: boolean;
    slideshowActive: boolean;
  }): boolean {
    if (slideshowActive || showShortcutsHelp) {
      return true;
    }

    if (doesOverlayOwnKeys(event.target ?? undefined)) {
      return true;
    }

    if (find.handleShortcut(event)) {
      return true;
    }

    return isSidebarTarget(event.target ?? undefined);
  },
  doesHandleAllNotesHelpShortcut = function doesHandleAllNotesHelpShortcut(
    event: KeyboardEvent,
    isEditable: boolean,
    setShowShortcutsHelp: (isOpen: boolean) => void,
  ): boolean {
    if (event.key === "?" && !isEditable) {
      event.preventDefault();
      setShowShortcutsHelp(true);
      return true;
    }
    return false;
  },
  doesHandleAllNotesFocusShortcut = function doesHandleAllNotesFocusShortcut(
    event: KeyboardEvent,
    isEditable: boolean,
    filterBarReference: RefObject<HTMLElement | null>,
  ): boolean {
    if (event.key === "/" && !isEditable) {
      event.preventDefault();
      filterBarReference.current?.focus();
      return true;
    }
    return false;
  },
  doesHandleAllNotesShortcuts = function doesHandleAllNotesShortcuts({
    editable,
    event,
    filterBarRef,
    setShowShortcutsHelp,
  }: {
    editable: boolean;
    event: KeyboardEvent;
    filterBarRef: RefObject<HTMLElement | null>;
    setShowShortcutsHelp: (isOpen: boolean) => void;
  }): boolean {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return true;
    }

    if (doesHandleAllNotesHelpShortcut(event, editable, setShowShortcutsHelp)) {
      return true;
    }

    if (doesHandleAllNotesFocusShortcut(event, editable, filterBarRef)) {
      return true;
    }

    return editable;
  },
  handleAllNotesEscapeKey = function handleAllNotesEscapeKey({
    cursor,
    event,
    hasActiveFilters,
    onClearFilters,
    tableFocusAnchorRef,
  }: {
    cursor: TableCursor;
    event: KeyboardEvent;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    tableFocusAnchorRef: RefObject<HTMLElement | null>;
  }): void {
    if (cursor.activeNoteId != undefined) {
      event.preventDefault();
      cursor.clearRowCursor();
      tableFocusAnchorRef.current?.focus({ preventScroll: true });
      return;
    }

    if (!hasActiveFilters) {
      return;
    }

    event.preventDefault();
    onClearFilters();
  },
  applyAllNotesListboxMove = function applyAllNotesListboxMove(
    move: NonNullable<ReturnType<typeof resolveListboxMove>>,
    cursor: TableCursor,
    filterBarReference: RefObject<HTMLElement | null>,
  ): void {
    if (move.type === "step") {
      cursor.moveRowFocus(move.delta, {
        onBeforeFirst: () => filterBarReference.current?.focus(),
      });
      return;
    }

    if (move.type === "page") {
      cursor.pageRows(move.delta);
      return;
    }

    if (move.edge === "start") {
      cursor.focusFirstRow();
      return;
    }

    cursor.focusLastRow();
  },
  doesHandleAllNotesListboxMove = function doesHandleAllNotesListboxMove(
    event: KeyboardEvent,
    cursor: TableCursor,
    filterBarReference: RefObject<HTMLElement | null>,
  ): boolean {
    const move = resolveListboxMove(event, {
      page: true,
      shiftSteps: false,
    });

    if (!move) {
      return false;
    }

    event.preventDefault();
    applyAllNotesListboxMove(move, cursor, filterBarReference);
    return true;
  },
  hasAllNotesModifierState = function hasAllNotesModifierState(
    event: KeyboardEvent,
  ): boolean {
    return (
      event.getModifierState("Shift") ||
      event.getModifierState("Meta") ||
      event.getModifierState("Control") ||
      event.getModifierState("Alt")
    );
  },
  handleAllNotesPanKey = function handleAllNotesPanKey(
    event: KeyboardEvent,
    columnPan: NotesTable["columnPan"],
  ): void {
    if (hasAllNotesModifierState(event)) {
      return;
    }

    if (event.key === "ArrowRight" || event.key === "l") {
      if (columnPan.panColumnsBy(COLUMN_SCROLL_STEP)) {
        event.preventDefault();
      }
      return;
    }

    if (
      (event.key === "ArrowLeft" || event.key === "h") &&
      columnPan.panColumnsBy(-COLUMN_SCROLL_STEP)
    ) {
      event.preventDefault();
    }
  },
  handleAllNotesNavigationKey = function handleAllNotesNavigationKey({
    columnPan,
    cursor,
    event,
    filterBarRef,
    hasActiveFilters,
    onClearFilters,
    tableFocusAnchorRef,
  }: {
    columnPan: NotesTable["columnPan"];
    cursor: TableCursor;
    event: KeyboardEvent;
    filterBarRef: RefObject<HTMLElement | null>;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    tableFocusAnchorRef: RefObject<HTMLElement | null>;
  }): void {
    if (event.key === "Escape") {
      handleAllNotesEscapeKey({
        cursor,
        event,
        hasActiveFilters,
        onClearFilters,
        tableFocusAnchorRef,
      });
      return;
    }

    if (doesHandleAllNotesListboxMove(event, cursor, filterBarRef)) {
      return;
    }

    handleAllNotesPanKey(event, columnPan);
  },
  handleAllNotesKeyDown = function handleAllNotesKeyDown(
    event: KeyboardEvent,
    context: AllNotesKeyContext,
  ): void {
    const {
      columnPan,
      cursor,
      filterBarRef,
      find,
      hasActiveFilters,
      onClearFilters,
      setShowShortcutsHelp,
      showShortcutsHelp,
      slideshowActive,
      tableFocusAnchorRef,
    } = context;

    if (
      shouldIgnoreAllNotesKey({
        event,
        find,
        showShortcutsHelp,
        slideshowActive,
      })
    ) {
      return;
    }

    {
      const editable = isEditableElement(event.target);

      if (
        doesHandleAllNotesShortcuts({
          editable,
          event,
          filterBarRef,
          setShowShortcutsHelp,
        })
      ) {
        return;
      }

      handleAllNotesNavigationKey({
        columnPan,
        cursor,
        event,
        filterBarRef,
        hasActiveFilters,
        onClearFilters,
        tableFocusAnchorRef,
      });
    }
  },
  useAllNotesKeydown = function useAllNotesKeydown(
    context: AllNotesKeyContext,
  ): void {
    const {
      columnPan,
      cursor,
      filterBarRef,
      find,
      hasActiveFilters,
      onClearFilters,
      setShowShortcutsHelp,
      showShortcutsHelp,
      slideshowActive,
      tableFocusAnchorRef,
    } = context;

    useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) =>
        handleAllNotesKeyDown(event, {
          columnPan,
          cursor,
          filterBarRef,
          find,
          hasActiveFilters,
          onClearFilters,
          setShowShortcutsHelp,
          showShortcutsHelp,
          slideshowActive,
          tableFocusAnchorRef,
        });

      addEventListener("keydown", handleKeyDown);
      return () => removeEventListener("keydown", handleKeyDown);
    }, [
      columnPan,
      cursor,
      filterBarRef,
      find,
      hasActiveFilters,
      onClearFilters,
      setShowShortcutsHelp,
      showShortcutsHelp,
      slideshowActive,
      tableFocusAnchorRef,
    ]);
  },
  allNotesSortLabel = function allNotesSortLabel(sortKey: string): string {
    if (sortKey === allNotesDefaultSortKey) {
      return "Collection";
    }
    return getTableColumn(sortKey)?.label ?? "#";
  },
  allNotesSortWord = function allNotesSortWord(
    sortDirection: DomainTypes.SortDirection,
  ): string {
    if (sortDirection === "asc") {
      return "ascending";
    }
    return "descending";
  },
  allNotesSortStatus = function allNotesSortStatus(
    sortKey: string | undefined,
    sortDirection: DomainTypes.SortDirection,
    sortLabel: string,
  ): string {
    if (!sortKey) {
      return "";
    }
    return ` · sorted by ${sortLabel} ${allNotesSortWord(sortDirection)}`;
  },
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
  }: AllNotesTableProperties) {
    // The filter bar keeps the urgent conditions; the rows and their marks land
    // One deferred step later. Without a deferred copy the two are the same.
    const paintedConditions = paintedConditionsProperty ?? conditions,
      filterBarReference = useRef<HTMLElement | null>(null),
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
        onApplyTagFilter,
        onOpenNote,
      }),
      summary = `Showing ${notes.length} of ${noteCountLabel(totalCount)} across ${collectionCountLabel(collectionCount)}${allNotesSortStatus(sortKey, sortDirection, sortLabel)}${find.status}`,
      selectedIdSet = new Set<number>(),
      collectionPicker = (
        <TypedSelectField
          ariaLabel="Collection"
          onChange={onCollectionChange}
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
        onCloseShortcuts={() => setShowShortcutsHelp(false)}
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
  },
  noop = () => {};

interface AllNotesTableProperties {
  allNotes: DomainTypes.Note[];
  canResetView: boolean;
  collectionCount: number;
  collectionOptions: CollectionOption[];
  columns: DomainTypes.TableColumn[];
  conditions: DomainTypes.FilterCondition[];
  emptyContent: ReactNode;
  hasActiveFilters: boolean;
  hideableColumns: DomainTypes.TableColumn[];
  lastVisibleDataColumnKey: string | undefined;
  notes: DomainTypes.Note[];
  onAddNote: () => void;
  onApplyTagFilter: (tagName: string, options?: { replace?: boolean }) => void;
  onClearFilters: () => void;
  onCollectionChange: (value: string) => void;
  onConditionsChange: (updater: ConditionsUpdater) => void;
  onOpenNote: (note: DomainTypes.Note) => void;
  onResetView: () => void;
  onSearchAll: () => void;
  onSort: (key: string) => void;
  onToggleColumn: (key: string) => void;
  paintedConditions?: DomainTypes.FilterCondition[];
  rowsPending?: boolean;
  searchColumns: DomainTypes.TableColumn[];
  selectedCollectionId: number | undefined;
  showToolbar?: boolean;
  slideshowActive: boolean;
  sortDirection: DomainTypes.SortDirection;
  sortKey: string | undefined;
  tagNames: string[];
  totalCount: number;
  visibleColumnKeys: string[];
}

export default AllNotesTable;
