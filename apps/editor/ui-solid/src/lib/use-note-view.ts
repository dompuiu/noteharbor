/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Note view derives columns, ordered and filtered rows, and reorder availability from reactive inputs. */
import { type Accessor, createMemo } from "solid-js";
import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

interface UseNoteViewOptions {
  readonly conditions: Accessor<readonly DomainTypes.FilterCondition[]>;
  readonly notes: Accessor<readonly DomainTypes.Note[]>;
  readonly sortDirection: Accessor<DomainTypes.SortDirection>;
  readonly sortKey: Accessor<string | undefined>;
  readonly visibleColumnKeys: Accessor<readonly string[]>;
}

interface NoteViewResult {
  readonly deferredConditions: Accessor<readonly DomainTypes.FilterCondition[]>;
  readonly deferredOrderedNotes: Accessor<readonly DomainTypes.Note[]>;
  readonly lastVisibleDataColumnKey: Accessor<string | undefined>;
  readonly orderedNotes: Accessor<readonly DomainTypes.Note[]>;
  readonly reorderHint: Accessor<string | undefined>;
  readonly reorderRail: Accessor<boolean>;
  readonly rowsPending: Accessor<boolean>;
  readonly searchColumns: Accessor<readonly DomainTypes.TableColumn[]>;
  readonly visibleColumns: Accessor<readonly DomainTypes.TableColumn[]>;
}

const {
    columnsVisibleIn,
    defaultSortKey,
    getTableColumn,
    hideableDataColumns,
    searchColumnsFor,
    tableColumns,
  } = tableColumnsModule,
  { applyNoteView } = noteViewModule,
  resolveLastVisibleDataColumnKey = function resolveLastVisibleDataColumnKey(
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    const visibleDataKeys = hideableDataColumns
      .filter((column) => visibleColumnKeys.includes(column.key))
      .map((column) => column.key);
    if (visibleDataKeys.length === 1) {
      return visibleDataKeys[0];
    }
    return undefined;
  },
  reorderHintFor = function reorderHintFor(
    noteCount: number,
    conditionCount: number,
    isReorderRail: boolean,
  ): string | undefined {
    if (noteCount === 0) {
      return undefined;
    }
    if (isReorderRail) {
      return "Drag the handle or press Alt+Up/Down to reorder";
    }
    if (conditionCount > 0) {
      return "Clear filters to reorder";
    }
    const sortLabel = getTableColumn(defaultSortKey)?.label ?? "#";
    return `Sort by ${sortLabel} ascending to reorder`;
  },
  useNoteView = function useNoteView(
    options: Readonly<UseNoteViewOptions>,
  ): NoteViewResult {
    const visibleColumns = createMemo(() =>
        columnsVisibleIn(tableColumns, options.visibleColumnKeys()),
      ),
      searchColumns = createMemo(() =>
        searchColumnsFor(options.visibleColumnKeys()),
      ),
      lastVisibleDataColumnKey = createMemo(() =>
        resolveLastVisibleDataColumnKey(options.visibleColumnKeys()),
      ),
      conditions = createMemo(() => options.conditions()),
      orderedNotes = createMemo(() => {
        const notes = applyNoteView(options.notes(), {
          conditions: options.conditions(),
          searchColumns: searchColumns(),
          sortDirection: options.sortDirection(),
          sortKey: options.sortKey(),
        });
        return notes;
      }),
      reorderRail = createMemo(() => {
        const isReorderRail =
          conditions().length === 0 &&
          options.sortKey() === defaultSortKey &&
          options.sortDirection() === "asc";
        return isReorderRail;
      }),
      reorderHint = createMemo(() => {
        const hint = reorderHintFor(
          orderedNotes().length,
          conditions().length,
          reorderRail(),
        );
        return hint;
      });

    return {
      deferredConditions: conditions,
      deferredOrderedNotes: orderedNotes,
      lastVisibleDataColumnKey,
      orderedNotes,
      reorderHint,
      reorderRail,
      rowsPending: () => false,
      searchColumns,
      visibleColumns,
    };
  };

export default useNoteView;
