import type DomainTypes from "../types/domain";
import shouldHandOffToFilters from "./filter-focus-memory";
import tableCursorHelpersModule from "./table-cursor-helpers";

interface FocusRequestOptions {
  readonly after?: () => void;
  readonly pinToTop?: boolean;
  readonly selector?: string;
}

interface MoveRowFocusOptions {
  readonly onAfterFocus?: (noteId: number) => void;
  readonly onBeforeFirst?: () => void;
}

interface PageRowsOptions {
  readonly onAfterFocus?: (noteId: number) => void;
}

interface TableCursorNavigationContext {
  readonly focusedRowIdReference: LockedReferenceObject<number | undefined>;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    options?: FocusRequestOptions,
  ) => void;
  readonly handOffToFilters: (onBeforeFirst: (() => void) | undefined) => void;
  readonly navigationRows: readonly DomainTypes.Note[];
  readonly rowElementMapReference: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly rowHeight: number;
  readonly rows: readonly DomainTypes.Note[];
  readonly rowVirtualizer: {
    readonly getVirtualItems: () => readonly { readonly index: number }[];
    readonly scrollToIndex: (
      index: number,
      options?: Readonly<{ readonly align: "center" }>,
    ) => void;
  };
  readonly scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface TableCursorNavigationActions {
  readonly moveRowFocus: (
    offset: number,
    options?: MoveRowFocusOptions,
  ) => number | undefined;
  readonly pageRows: (
    direction: number,
    options?: PageRowsOptions,
  ) => number | undefined;
  readonly revealRow: (noteId: number) => void;
}

interface RowMoveState {
  readonly currentElement: LockedHTMLElement | undefined;
  readonly currentIndex: number;
}

interface PageState {
  readonly baseIndex: number;
  readonly pageSize: number;
}

const {
    ensureRowVisibleInScroller,
    resolveAfterFocus,
    resolveClampedIndex,
    resolveCurrentRowElement,
    resolveMoveBaseIndex,
    resolvePageBaseIndex,
  } = tableCursorHelpersModule,
  resolveRowMoveState = function resolveRowMoveState(
    context: Readonly<TableCursorNavigationContext>,
  ): RowMoveState {
    const focusedRowId = context.focusedRowIdReference.current,
      currentIndex = context.navigationRows.findIndex(
        (note) => note.id === focusedRowId,
      ),
      currentElement = resolveCurrentRowElement(
        context.rowElementMapReference.current,
        focusedRowId,
        currentIndex,
      );
    return { currentElement, currentIndex };
  },
  isRowMoveHandedOff = function isRowMoveHandedOff(
    offset: number,
    state: Readonly<RowMoveState>,
  ): boolean {
    return shouldHandOffToFilters({
      activeElement: document.activeElement ?? undefined,
      currentIndex: state.currentIndex,
      offset,
      rowElement: state.currentElement,
    });
  },
  resolveNextRowId = function resolveNextRowId(
    context: Readonly<TableCursorNavigationContext>,
    currentIndex: number,
    offset: number,
  ): number {
    const baseIndex = resolveMoveBaseIndex(currentIndex, offset),
      nextIndex = resolveClampedIndex(
        baseIndex,
        offset,
        context.navigationRows.length,
      );
    return context.navigationRows[nextIndex].id;
  },
  moveRowFocus = function moveRowFocus(
    context: Readonly<TableCursorNavigationContext>,
    offset: number,
    { onAfterFocus, onBeforeFirst }: MoveRowFocusOptions = {},
  ): number | undefined {
    if (context.navigationRows.length === 0) {
      return undefined;
    }
    const state = resolveRowMoveState(context),
      targetId = resolveNextRowId(context, state.currentIndex, offset);
    if (isRowMoveHandedOff(offset, state)) {
      context.handOffToFilters(onBeforeFirst);
      return undefined;
    }
    context.focusRowByNoteId(targetId, {
      after: resolveAfterFocus(targetId, onAfterFocus),
    });
    return targetId;
  },
  resolvePageSize = function resolvePageSize(
    context: Readonly<TableCursorNavigationContext>,
    scroller: Readonly<LockedHTMLDivElement>,
  ): number {
    const headerHeight = scroller.querySelector("thead")?.offsetHeight ?? 0;
    return Math.max(
      1,
      Math.floor((scroller.clientHeight - headerHeight) / context.rowHeight),
    );
  },
  // No focus yet (fresh load, Esc to the anchor): anchor on the current first
  // Visible row so the first press already jumps a full page.
  resolvePageState = function resolvePageState(
    context: Readonly<TableCursorNavigationContext>,
    scroller: Readonly<LockedHTMLDivElement>,
  ): PageState {
    const currentIndex = context.navigationRows.findIndex(
        (note) => note.id === context.focusedRowIdReference.current,
      ),
      firstVisibleIndex =
        context.rowVirtualizer.getVirtualItems()[0]?.index ?? 0,
      baseIndex = resolvePageBaseIndex(
        currentIndex,
        firstVisibleIndex,
        context.navigationRows.length,
      );
    return { baseIndex, pageSize: resolvePageSize(context, scroller) };
  },
  focusPageTarget = function focusPageTarget(
    context: Readonly<TableCursorNavigationContext>,
    targetIndex: number,
    onAfterFocus: ((noteId: number) => void) | undefined,
  ): number | undefined {
    const target = context.navigationRows.at(targetIndex);
    // Focus drives the scrolling (scrollToIndex for virtualized rows, top-pin
    // For mounted ones) so the target lands as the first row below the sticky
    // Header.
    if (target) {
      context.focusRowByNoteId(target.id, {
        after: resolveAfterFocus(target.id, onAfterFocus),
        pinToTop: true,
      });
    }
    return target?.id ?? undefined;
  },
  pageRows = function pageRows(
    context: Readonly<TableCursorNavigationContext>,
    direction: number,
    { onAfterFocus }: PageRowsOptions = {},
  ): number | undefined {
    const scroller = context.scrollReference.current;
    if (!scroller || context.navigationRows.length === 0) {
      return undefined;
    }
    {
      const state = resolvePageState(context, scroller),
        targetIndex = resolveClampedIndex(
          state.baseIndex,
          direction * state.pageSize,
          context.navigationRows.length,
        );
      return focusPageTarget(context, targetIndex, onAfterFocus);
    }
  },
  revealRow = function revealRow(
    context: Readonly<TableCursorNavigationContext>,
    noteId: number,
  ): void {
    const index = context.rows.findIndex((note) => note.id === noteId);
    if (index === -1) {
      return;
    }
    {
      const element = context.rowElementMapReference.current.get(noteId);
      if (element) {
        ensureRowVisibleInScroller(context.scrollReference.current, element);
        return;
      }
    }
    context.rowVirtualizer.scrollToIndex(index, { align: "center" });
  },
  useTableCursorNavigation = function useTableCursorNavigation(
    context: Readonly<TableCursorNavigationContext>,
  ): TableCursorNavigationActions {
    return {
      moveRowFocus: (offset, options): number | undefined =>
        moveRowFocus(context, offset, options),
      pageRows: (direction, options): number | undefined =>
        pageRows(context, direction, options),
      revealRow: (noteId): void => {
        revealRow(context, noteId);
      },
    };
  };

export default useTableCursorNavigation;
