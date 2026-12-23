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

const {
    ensureRowVisibleInScroller,
    resolveAfterFocus,
    resolveClampedIndex,
    resolveCurrentRowElement,
    resolveMoveBaseIndex,
    resolvePageBaseIndex,
  } = tableCursorHelpersModule,
  useTableCursorNavigation = function useTableCursorNavigation(
    context: TableCursorNavigationContext,
  ): TableCursorNavigationActions {
    const {
        focusedRowIdReference,
        focusRowByNoteId,
        handOffToFilters,
        navigationRows,
        rowElementMapReference,
        rowHeight,
        rows,
        rowVirtualizer,
        scrollReference,
      } = context,
      moveRowFocus = function moveRowFocus(
        offset: number,
        { onAfterFocus, onBeforeFirst }: MoveRowFocusOptions = {},
      ): number | undefined {
        if (navigationRows.length === 0) {
          return undefined;
        }

        const focusedRowId = focusedRowIdReference.current,
          currentIndex = navigationRows.findIndex(
            (note) => note.id === focusedRowId,
          ),
          currentElement = resolveCurrentRowElement(
            rowElementMapReference.current,
            focusedRowId,
            currentIndex,
          );

        if (
          shouldHandOffToFilters({
            activeElement: document.activeElement ?? undefined,
            currentIndex,
            offset,
            rowElement: currentElement,
          })
        ) {
          handOffToFilters(onBeforeFirst);
          return undefined;
        }

        {
          const baseIndex = resolveMoveBaseIndex(currentIndex, offset),
            nextIndex = resolveClampedIndex(
              baseIndex,
              offset,
              navigationRows.length,
            ),
            targetId = navigationRows[nextIndex].id;

          focusRowByNoteId(targetId, {
            after: resolveAfterFocus(targetId, onAfterFocus),
          });
          return targetId;
        }
      },
      pageRows = function pageRows(
        direction: number,
        { onAfterFocus }: PageRowsOptions = {},
      ): number | undefined {
        const scroller = scrollReference.current;

        if (!scroller || navigationRows.length === 0) {
          return undefined;
        }

        {
          const headerHeight =
              scroller.querySelector("thead")?.offsetHeight ?? 0,
            pageSize = Math.max(
              1,
              Math.floor((scroller.clientHeight - headerHeight) / rowHeight),
            ),
            currentIndex = navigationRows.findIndex(
              (note) => note.id === focusedRowIdReference.current,
            ),
            // No focus yet (fresh load, Esc to the anchor): anchor on the current
            // First visible row so the first press already jumps a full page.
            firstVisibleIndex = rowVirtualizer.getVirtualItems()[0]?.index ?? 0,
            baseIndex = resolvePageBaseIndex(
              currentIndex,
              firstVisibleIndex,
              navigationRows.length,
            ),
            targetIndex = resolveClampedIndex(
              baseIndex,
              direction * pageSize,
              navigationRows.length,
            ),
            target = navigationRows.at(targetIndex);

          // Focus drives the scrolling (scrollToIndex for virtualized rows, top-pin
          // For mounted ones) so the target lands as the first row below the sticky
          // Header.
          if (target) {
            focusRowByNoteId(target.id, {
              after: resolveAfterFocus(target.id, onAfterFocus),
              pinToTop: true,
            });
          }

          return target?.id ?? undefined;
        }
      },
      revealRow = function revealRow(noteId: number): void {
        const index = rows.findIndex((note) => note.id === noteId);

        if (index === -1) {
          return;
        }

        {
          const element = rowElementMapReference.current.get(noteId);

          if (element) {
            ensureRowVisibleInScroller(scrollReference.current, element);
            return;
          }
        }

        rowVirtualizer.scrollToIndex(index, { align: "center" });
      };

    return { moveRowFocus, pageRows, revealRow };
  };

export default useTableCursorNavigation;
