import type {
  ComponentType,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  RefObject,
} from "react";
import type {
  FilterCondition,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";
import {
  useEffect,
  useEffectEvent,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AddNoteButton } from "./AddNoteButton";
import { COLUMN_SCROLL_STEP } from "../lib/tableColumnPan";
import { NotesTableView } from "./NotesTableView";
import { SelectField } from "./SelectField";
import { allNotesDefaultSortKey } from "../lib/allNotesColumns";
import { chooseLazy } from "../lib/chooseLazy";
import { getTableColumn } from "../lib/tableColumns";
import { isEditableElement } from "../lib/editableElement";
import { resolveListboxMove } from "../lib/listboxMove";
import { useNotesTable } from "../lib/useNotesTable";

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
  onOpenNote: (note: Note) => void;
  onRowClick: (note: Note, event: ReactMouseEvent<HTMLElement>) => void;
  onRowElement: (noteId: number, element: HTMLElement | null) => void;
  onRowFocus: (note: Note) => void;
  onRowKeyDown: (note: Note, event: ReactKeyboardEvent<HTMLElement>) => void;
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
  | FilterCondition[]
  | ((current: FilterCondition[]) => FilterCondition[]);

type NotesTable = ReturnType<typeof useNotesTable>;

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
  sortDirection: SortDirection;
  sortKey: string;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
}

interface NotesTableViewProps {
  ariaLabel: string;
  canResetView: boolean;
  columns: TableColumn[];
  emptyContent: ReactNode;
  emptyView: boolean;
  filterBar: {
    conditions: FilterCondition[];
    hasRows: boolean;
    onConditionsChange: (updater: ConditionsUpdater) => void;
    searchColumns: TableColumn[];
    tagNames: string[];
  };
  filterBarRef: RefObject<HTMLElement | null>;
  focusAnchorRef: RefObject<HTMLElement | null>;
  footerSummary: ReactNode;
  handlers: RowHandlers;
  hideableColumns: TableColumn[];
  lastVisibleDataColumnKey: string | undefined;
  onCloseShortcuts: () => void;
  onResetView: () => void;
  onToggleColumn: (key: string) => void;
  railStart: ReactNode;
  resetTitle: string;
  rows: Note[];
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

interface SelectFieldProps {
  ariaLabel: string;
  onChange: (value: string) => void;
  options: SelectFieldOption[];
  value: string | number;
  wrapperClassName?: string;
}

interface AddNoteButtonProps {
  disabled?: boolean;
  onClick: () => void;
  shortcut?: string;
}

// The shared table view, the select and the add button are still untyped JS
// Modules; give this file the prop contract it feeds them.
let TypedNotesTableView =
    NotesTableView as unknown as ComponentType<NotesTableViewProps>,
  TypedSelectField = SelectField as unknown as ComponentType<SelectFieldProps>,
  TypedAddNoteButton =
    AddNoteButton as unknown as ComponentType<AddNoteButtonProps>,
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
  };

export const AllNotesTable = function AllNotesTable({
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
  paintedConditions: paintedConditionsProp,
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
}: AllNotesTableProps) {
  // The filter bar keeps the urgent conditions; the rows and their marks land
  // One deferred step later. Without a deferred copy the two are the same.
  const paintedConditions = paintedConditionsProp ?? conditions,
    filterBarRef = useRef<HTMLElement | null>(null),
    tableFocusAnchorRef = useRef<HTMLElement | null>(null),
    previousSlideshowActiveRef = useRef(slideshowActive),
    dragStateRef = useRef<DragState>({
      draggedNoteId: undefined,
      dropTarget: undefined,
    }),
    rowHandlerImplRef = useRef<RowHandlersImpl | undefined>(undefined),
    [showShortcutsHelp, setShowShortcutsHelp] = useState(false),
    table = useNotesTable({
      allRows: allNotes,
      columns,
      conditions: paintedConditions,
      hasActiveFilters,
      onFocusAnchor: () =>
        tableFocusAnchorRef.current?.focus({ preventScroll: true }),
      onPanEnd: undefined,
      onSearchAll,
      resetKey: undefined,
      rows: notes,
      searchColumns,
    }),
    { cursor, find } = table,
    effectiveSortKey = sortKey ?? allNotesDefaultSortKey;
  let sortLabel, openNote;
  if (effectiveSortKey === allNotesDefaultSortKey) {
    sortLabel = "Collection";
  } else {
    sortLabel = getTableColumn(effectiveSortKey)?.label ?? "#";
  }

  openNote = function openNote(note: Note): void {
    cursor.markActiveNote(note.id);
    onOpenNote(note);
  };

  // Callback refs attach during layout, before any parent layout effect runs,
  // So mirror the handlers during mutation to be ready for the first rows.
  useInsertionEffect(() => {
    rowHandlerImplRef.current = {
      onApplyTagFilter,
      onOpenNote: openNote,
      onRowClick: (note: Note, event: ReactMouseEvent<HTMLElement>) => {
        if (isInteractiveTarget(event.target)) {
          return;
        }

        openNote(note);
      },
      onRowElement: cursor.registerRowElement,
      onRowFocus: (note: Note) => {
        cursor.markActiveNote(note.id);
      },
      onRowKeyDown: (note: Note, event: ReactKeyboardEvent<HTMLElement>) => {
        if (event.target !== event.currentTarget) {
          return;
        }

        if (event.key === "Enter") {
          event.preventDefault();
          openNote(note);
        }
      },
    };
  });

  // One stable handlers object keeps the memoized rows from re-rendering when
  // Only find or the cursor changed; every member reads the latest render
  // Through the ref above.
  {
    const rowHandlers = useMemo<RowHandlers>(() => {
        const noop = () => {};

        return {
          onActionsRef: noop,
          onApplyTagFilter: (tagName, options) =>
            rowHandlerImplRef.current?.onApplyTagFilter(tagName, options),
          onCopyNote: noop,
          onDeleteNote: noop,
          onEditNote: noop,
          onInsertNoteAfter: noop,
          onMoveNote: noop,
          onOpenNote: (note) => rowHandlerImplRef.current?.onOpenNote(note),
          onReorderNote: noop,
          onRowBlur: noop,
          onRowClick: (note, event) =>
            rowHandlerImplRef.current?.onRowClick(note, event),
          onRowElement: (noteId, element) =>
            rowHandlerImplRef.current?.onRowElement(noteId, element),
          onRowFocus: (note) => rowHandlerImplRef.current?.onRowFocus(note),
          onRowKeyDown: (note, event) =>
            rowHandlerImplRef.current?.onRowKeyDown(note, event),
          onRowMouseDown: noop,
          onRowMouseUp: noop,
          onThumbElement: noop,
          onThumbEnter: noop,
          onThumbLeave: noop,
          onToggleSelection: noop,
        };
      }, []),
      resetStaleCursor = useEffectEvent(() => {
        cursor.cancelPendingFocus();
        cursor.clearRowCursor();
      });

    useEffect(() => {
      // A filter, sort or column change produces a new row order: drop a
      // Not-yet-landed virtualized focus so the next arrow starts from the new
      // First row. The painted conditions land with the rows they mark.
      resetStaleCursor();
    }, [paintedConditions, sortDirection, sortKey, visibleColumnKeys]);

    {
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
    }

    {
      const restoreCursorAfterSlideshow = useEffectEvent(() => {
        const wasActive = previousSlideshowActiveRef.current;
        previousSlideshowActiveRef.current = slideshowActive;

        if (!wasActive || slideshowActive) {
          return;
        }

        {
          const noteId = cursor.lastActiveNoteIdRef.current;

          if (
            noteId == undefined ||
            !notes.some((note) => note.id === noteId)
          ) {
            return;
          }

          {
            const frameId = window.requestAnimationFrame(() => {
              cursor.focusRowByNoteId(noteId);
            });

            return () => window.cancelAnimationFrame(frameId);
          }
        }
      });

      useEffect(
        // Returning from the slideshow hands the cursor back to the row that
        // Opened it, so Esc lands on the All notes page exactly where it left.
        () => restoreCursorAfterSlideshow(),
        [notes, slideshowActive],
      );
    }

    useEffect(() => {
      const overlayOwnsKeys = function overlayOwnsKeys(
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
        handleKeyDown = function handleKeyDown(event: KeyboardEvent) {
          if (slideshowActive || showShortcutsHelp) {
            return;
          }

          if (overlayOwnsKeys(event.target ?? undefined)) {
            return;
          }

          if (find.handleShortcut(event)) {
            return;
          }

          if (
            event.target instanceof Element &&
            event.target.closest("#app-sidebar")
          ) {
            return;
          }

          const editable = isEditableElement(event.target);

          if (event.metaKey || event.ctrlKey || event.altKey) {
            return;
          }

          if (event.key === "?" && !editable) {
            event.preventDefault();
            setShowShortcutsHelp(true);
            return;
          }

          if (event.key === "/" && !editable) {
            event.preventDefault();
            filterBarRef.current?.focus();
            return;
          }

          if (editable) {
            return;
          }

          if (event.key === "Escape") {
            if (cursor.activeNoteId != undefined) {
              event.preventDefault();
              cursor.clearRowCursor();
              tableFocusAnchorRef.current?.focus({ preventScroll: true });
              return;
            }

            if (hasActiveFilters) {
              event.preventDefault();
              onClearFilters();
            }
            return;
          }

          {
            const move = resolveListboxMove(event, {
              page: true,
              shiftSteps: false,
            });

            if (move) {
              event.preventDefault();

              if (move.type === "step") {
                cursor.moveRowFocus(move.delta, {
                  onBeforeFirst: () => filterBarRef.current?.focus(),
                });
              } else if (move.type === "page") {
                cursor.pageRows(move.delta);
              } else if (move.edge === "start") {
                cursor.focusFirstRow();
              } else {
                cursor.focusLastRow();
              }

              return;
            }
          }

          if (
            event.getModifierState("Shift") ||
            event.getModifierState("Meta") ||
            event.getModifierState("Control") ||
            event.getModifierState("Alt")
          ) {
            return;
          }

          if (event.key === "ArrowRight" || event.key === "l") {
            if (table.columnPan.panColumnsBy(COLUMN_SCROLL_STEP)) {
              event.preventDefault();
            }
            return;
          }

          if (
            (event.key === "ArrowLeft" || event.key === "h") &&
            table.columnPan.panColumnsBy(-COLUMN_SCROLL_STEP)
          ) {
            event.preventDefault();
          }
        };

      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
      cursor,
      find,
      hasActiveFilters,
      onClearFilters,
      showShortcutsHelp,
      slideshowActive,
      table.columnPan,
    ]);

    {
      const sortStatus = chooseLazy(
          sortKey,
          () => {
            let text;
            if (sortDirection === "asc") {
              text = "ascending";
            } else {
              text = "descending";
            }
            return ` · sorted by ${sortLabel} ${text}`;
          },
          () => "",
        ),
        summary = `Showing ${notes.length} of ${noteCountLabel(totalCount)} across ${collectionCountLabel(collectionCount)}${sortStatus}${find.status}`,
        selectedIdSet = useMemo<Set<number>>(() => new Set(), []),
        collectionPicker = (
          <TypedSelectField
            ariaLabel="Collection"
            onChange={onCollectionChange}
            options={collectionOptions}
            value={selectedCollectionId ?? ""}
            wrapperClassName="all-notes-collection-picker"
          />
        );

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
          filterBarRef={filterBarRef}
          focusAnchorRef={tableFocusAnchorRef}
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
            dragStateRef,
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
    }
  }
};

interface AllNotesTableProps {
  allNotes: Note[];
  canResetView: boolean;
  collectionCount: number;
  collectionOptions: CollectionOption[];
  columns: TableColumn[];
  conditions: FilterCondition[];
  emptyContent: ReactNode;
  hasActiveFilters: boolean;
  hideableColumns: TableColumn[];
  lastVisibleDataColumnKey: string | undefined;
  notes: Note[];
  onAddNote: () => void;
  onApplyTagFilter: (tagName: string, options?: { replace?: boolean }) => void;
  onClearFilters: () => void;
  onCollectionChange: (value: string) => void;
  onConditionsChange: (updater: ConditionsUpdater) => void;
  onOpenNote: (note: Note) => void;
  onResetView: () => void;
  onSearchAll: () => void;
  onSort: (key: string) => void;
  onToggleColumn: (key: string) => void;
  paintedConditions?: FilterCondition[];
  rowsPending?: boolean;
  searchColumns: TableColumn[];
  selectedCollectionId: number | undefined;
  showToolbar?: boolean;
  slideshowActive: boolean;
  sortDirection: SortDirection;
  sortKey: string | undefined;
  tagNames: string[];
  totalCount: number;
  visibleColumnKeys: string[];
}
