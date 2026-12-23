import {
  type JSX,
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
import type TableViewTypes from "../types/table-view";
import allNotesColumnsModule from "../lib/all-notes-columns";
import editableElementModule from "../lib/editable-element";
import resolveListboxMove from "../lib/listbox-move";
import tableColumnPanModule from "../lib/table-column-pan";
import tableColumnsModule from "../lib/table-columns";
import useNotesTable from "../lib/use-notes-table";

interface CollectionOption {
  readonly label: string;
  readonly value: string;
}

interface DragState {
  readonly draggedNoteId: number | undefined;
  readonly dropTarget:
    | {
        readonly noteId: number;
        readonly placement: TableViewTypes.DropPlacement;
      }
    | undefined;
}

interface RowHandlersImpl {
  readonly onApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly onOpenNote: (noteId: number) => void;
  readonly onRowClick: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLElement>,
  ) => void;
  readonly onRowElement: (
    noteId: number,
    element: LockedHTMLElement | null,
  ) => void;
  readonly onRowFocus: (note: DomainTypes.Note) => void;
  readonly onRowKeyDown: (
    note: DomainTypes.Note,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ) => void;
}

interface RowHandlers {
  readonly onActionsRef: () => void;
  readonly onApplyTagFilter: RowHandlersImpl["onApplyTagFilter"];
  readonly onCopyNote: () => void;
  readonly onDeleteNote: () => void;
  readonly onEditNote: () => void;
  readonly onInsertNoteAfter: () => void;
  readonly onMoveNote: () => void;
  readonly onOpenNote: RowHandlersImpl["onOpenNote"];
  readonly onReorderNote: () => void;
  readonly onRowBlur: () => void;
  readonly onRowClick: RowHandlersImpl["onRowClick"];
  readonly onRowElement: RowHandlersImpl["onRowElement"];
  readonly onRowFocus: RowHandlersImpl["onRowFocus"];
  readonly onRowKeyDown: RowHandlersImpl["onRowKeyDown"];
  readonly onRowMouseDown: () => void;
  readonly onRowMouseUp: () => void;
  readonly onThumbElement: () => void;
  readonly onThumbEnter: () => void;
  readonly onThumbLeave: () => void;
  readonly onToggleSelection: () => void;
}

type ConditionsUpdater =
  | readonly DomainTypes.FilterCondition[]
  | ((
      current: readonly DomainTypes.FilterCondition[],
    ) => readonly DomainTypes.FilterCondition[]);

interface TableCursor {
  readonly activeNoteId: number | undefined;
  readonly cancelPendingFocus: () => void;
  readonly clearRowCursor: () => void;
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
  readonly lastActiveNoteIdRef: { readonly current: number | undefined };
  readonly markActiveNote: (noteId: number) => void;
  readonly moveRowFocus: (
    offset: number,
    options?: {
      readonly onAfterFocus?: (noteId: number) => void;
      readonly onBeforeFirst?: () => void;
    },
  ) => number | undefined;
  readonly pageRows: (
    direction: number,
    options?: { readonly onAfterFocus?: (noteId: number) => void },
  ) => number | undefined;
  readonly registerRowElement: (
    noteId: number,
    element: LockedHTMLElement | null | undefined,
  ) => void;
}

interface TableColumnPan {
  readonly panColumnsBy: (delta: number) => boolean;
}

interface FilterBarHandle {
  readonly focus: () => void;
  readonly reset: () => void;
}

interface TableFind {
  readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
  readonly status: string;
}

interface AllNotesKeyContext {
  readonly columnPan: TableColumnPan;
  readonly cursor: TableCursor;
  readonly filterBarRef: LockedReferenceObject<FilterBarHandle | null>;
  readonly find: TableFind;
  readonly hasActiveFilters: boolean;
  readonly onClearFilters: () => void;
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  readonly showShortcutsHelp: boolean;
  readonly slideshowActive: boolean;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

// The shared table view, the select and the add button are still untyped JS
// Modules; give this file the prop contract it feeds them.
const { COLUMN_SCROLL_STEP } = tableColumnPanModule,
  { allNotesDefaultSortKey } = allNotesColumnsModule,
  { getTableColumn } = tableColumnsModule,
  { isEditableElement } = editableElementModule,
  TypedNotesTableView = NotesTableView,
  TypedSelectField = SelectField,
  TypedAddNoteButton = AddNoteButton,
  noop = (): void => {},
  noteCountLabel = function noteCountLabel(count: number): string {
    let text = "notes";
    if (count === 1) {
      text = "note";
    }
    return `${count} ${text}`;
  },
  collectionCountLabel = function collectionCountLabel(count: number): string {
    let text = "collections";
    if (count === 1) {
      text = "collection";
    }
    return `${count} ${text}`;
  },
  isInteractiveTarget = function isInteractiveTarget(
    target: LockedEventTarget | undefined,
  ): boolean {
    return Boolean(
      target instanceof Element &&
      target.closest("a, button, select, input, label, textarea"),
    );
  },
  useAllNotesRowHandlers = function useAllNotesRowHandlers({
    cursor,
    notes,
    onApplyTagFilter,
    onOpenNote,
  }: {
    readonly cursor: TableCursor;
    readonly notes: readonly DomainTypes.Note[];
    readonly onApplyTagFilter: AllNotesTableProperties["onApplyTagFilter"];
    readonly onOpenNote: (note: DomainTypes.Note) => void;
  }): RowHandlers {
    const rowHandlerImplReference = useRef<RowHandlersImpl | undefined>(
        undefined,
      ),
      openNote = function openNote(note: DomainTypes.Note): void {
        cursor.markActiveNote(note.id);
        onOpenNote(note);
      },
      openNoteById = function openNoteById(noteId: number): void {
        const note = notes.find((entry) => entry.id === noteId);
        if (note) {
          openNote(note);
        }
      };

    // Callback refs attach during layout, before any parent layout effect runs,
    // So mirror the handlers during mutation to be ready for the first rows.
    useInsertionEffect((): void => {
      rowHandlerImplReference.current = {
        onApplyTagFilter,
        onOpenNote: openNoteById,
        onRowClick: (
          note: DomainTypes.Note,
          event: LockedReactMouseEvent<LockedHTMLElement>,
        ): void => {
          if (isInteractiveTarget(event.target)) {
            return;
          }

          openNote(note);
        },
        onRowElement: cursor.registerRowElement,
        onRowFocus: (note: DomainTypes.Note): void => {
          cursor.markActiveNote(note.id);
        },
        onRowKeyDown: (
          note: DomainTypes.Note,
          event: LockedReactKeyboardEvent<LockedHTMLElement>,
        ): void => {
          if (event.target !== event.currentTarget || event.key !== "Enter") {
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
        onOpenNote: (noteId) =>
          rowHandlerImplReference.current?.onOpenNote(noteId),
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
    readonly cursor: TableCursor;
    readonly paintedConditions: readonly DomainTypes.FilterCondition[];
    readonly sortDirection: DomainTypes.SortDirection;
    readonly sortKey: string | undefined;
    readonly visibleColumnKeys: readonly string[];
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
    readonly cursor: TableCursor;
  }): void {
    const handleDocumentFocusIn = useEffectEvent(
      (event: LockedDOMFocusEvent) => {
        if (
          !(event.target instanceof Element) ||
          event.target.closest("tr.table-row-link") ||
          event.target.closest(".table-find-bar") ||
          event.target.closest("#app-sidebar") ||
          event.target.closest(".table-rail") ||
          event.target === document.body
        ) {
          return;
        }

        cursor.clearRowCursor();
      },
    );

    useEffect(() => {
      // Focus moving out of a row and the table's own chrome drops the painted
      // Cursor. The sidebar keeps it lit while the rail is open, matching the
      // Collection table.
      document.addEventListener("focusin", handleDocumentFocusIn);
      return (): void => {
        document.removeEventListener("focusin", handleDocumentFocusIn);
      };
    }, []);
  },
  restoreSlideshowRowFocus = function restoreSlideshowRowFocus(
    cursor: TableCursor,
    noteId: number,
  ): () => void {
    const frameId = requestAnimationFrame(() => {
      cursor.focusRowByNoteId(noteId);
    });
    return () => {
      cancelAnimationFrame(frameId);
    };
  },
  useAllNotesSlideshowRestore = function useAllNotesSlideshowRestore({
    cursor,
    notes,
    previousSlideshowActiveRef,
    slideshowActive,
  }: {
    readonly cursor: TableCursor;
    readonly notes: readonly DomainTypes.Note[];
    readonly previousSlideshowActiveRef: LockedReferenceObject<boolean>;
    readonly slideshowActive: boolean;
  }): void {
    const restoreCursorAfterSlideshow = useEffectEvent(() => {
      const wasActive = previousSlideshowActiveRef.current;
      Reflect.set(previousSlideshowActiveRef, "current", slideshowActive);

      if (!wasActive || slideshowActive) {
        return (): void => {};
      }

      {
        const noteId = cursor.lastActiveNoteIdRef.current;

        if (noteId === undefined || notes.every((note) => note.id !== noteId)) {
          return (): void => {};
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
    target: LockedEventTarget | undefined,
  ): boolean {
    return Boolean(target instanceof Element && target.closest("#app-sidebar"));
  },
  doesOverlayOwnKeys = function doesOverlayOwnKeys(
    target: LockedEventTarget | undefined,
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
    readonly event: LockedDOMKeyboardEvent;
    readonly find: TableFind;
    readonly showShortcutsHelp: boolean;
    readonly slideshowActive: boolean;
  }): boolean {
    if (
      slideshowActive ||
      showShortcutsHelp ||
      doesOverlayOwnKeys(event.target ?? undefined) ||
      find.handleShortcut(event)
    ) {
      return true;
    }

    return isSidebarTarget(event.target ?? undefined);
  },
  doesHandleAllNotesHelpShortcut = function doesHandleAllNotesHelpShortcut(
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
    isEditable: boolean,
    filterBarReference: LockedReferenceObject<FilterBarHandle | null>,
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
    readonly editable: boolean;
    readonly event: LockedDOMKeyboardEvent;
    readonly filterBarRef: LockedReferenceObject<FilterBarHandle | null>;
    readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  }): boolean {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      doesHandleAllNotesHelpShortcut(event, editable, setShowShortcutsHelp) ||
      doesHandleAllNotesFocusShortcut(event, editable, filterBarRef)
    ) {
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
    readonly cursor: TableCursor;
    readonly event: LockedDOMKeyboardEvent;
    readonly hasActiveFilters: boolean;
    readonly onClearFilters: () => void;
    readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  }): void {
    if (cursor.activeNoteId !== undefined) {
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
    filterBarReference: LockedReferenceObject<FilterBarHandle | null>,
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
    event: LockedDOMKeyboardEvent,
    cursor: TableCursor,
    filterBarReference: LockedReferenceObject<FilterBarHandle | null>,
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
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      event.getModifierState("Shift") ||
      event.getModifierState("Meta") ||
      event.getModifierState("Control") ||
      event.getModifierState("Alt")
    );
  },
  handleAllNotesPanKey = function handleAllNotesPanKey(
    event: LockedDOMKeyboardEvent,
    columnPan: TableColumnPan,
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
    readonly columnPan: TableColumnPan;
    readonly cursor: TableCursor;
    readonly event: LockedDOMKeyboardEvent;
    readonly filterBarRef: LockedReferenceObject<FilterBarHandle | null>;
    readonly hasActiveFilters: boolean;
    readonly onClearFilters: () => void;
    readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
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
    event: LockedDOMKeyboardEvent,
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
      const handleKeyDown = (event: LockedDOMKeyboardEvent): void => {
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
      };

      addEventListener("keydown", handleKeyDown);
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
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
    if (sortKey === undefined || sortKey.length === 0) {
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
  }: AllNotesTableProperties): JSX.Element {
    // The filter bar keeps the urgent conditions; the rows and their marks land
    // One deferred step later. Without a deferred copy the two are the same.
    const paintedConditions = paintedConditionsProperty ?? conditions,
      filterBarReference = useRef<FilterBarHandle | null>(null),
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

interface AllNotesTableProperties {
  readonly allNotes: readonly DomainTypes.Note[];
  readonly canResetView: boolean;
  readonly collectionCount: number;
  readonly collectionOptions: readonly CollectionOption[];
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly emptyContent: LockedReactNode;
  readonly hasActiveFilters: boolean;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAddNote: () => void;
  readonly onApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly onClearFilters: () => void;
  readonly onCollectionChange: (value: string) => void;
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly onOpenNote: (note: DomainTypes.Note) => void;
  readonly onResetView: () => void;
  readonly onSearchAll: () => void;
  readonly onSort: (key: string) => void;
  readonly onToggleColumn: (key: string) => void;
  readonly paintedConditions?: readonly DomainTypes.FilterCondition[];
  readonly rowsPending?: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectedCollectionId: number | undefined;
  readonly showToolbar?: boolean;
  readonly slideshowActive: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tagNames: readonly string[];
  readonly totalCount: number;
  readonly visibleColumnKeys: readonly string[];
}

export default AllNotesTable;
