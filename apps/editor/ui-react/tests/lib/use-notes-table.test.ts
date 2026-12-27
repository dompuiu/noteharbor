import { type RenderHookResult, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import fixturesModule from "../support/fixtures";
import noteRowModelModule from "../../src/lib/note-row-model";
import runWithSetupModule from "../support/run-with-setup";
import tableColumnsModule from "../../src/lib/table-columns";
import useNotesTable from "../../src/lib/use-notes-table";

interface VirtualizerOptions {
  readonly count: number;
}

interface MockVirtualizer {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => never[];
  readonly measureElement: () => void;
  readonly scrollToIndex: () => void;
  readonly scrollToOffset: () => void;
}

const { makeNote } = fixturesModule,
  { dataColumns, tableColumns } = tableColumnsModule,
  { buildNoteRowModel } = noteRowModelModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  },
  ROW_HEIGHT = 45,
  LARGE_ROW_COUNT = 500,
  MISSING_NOTE_ID = 999,
  note = function note(id: number): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      images: [],
      tags: [],
    });
  },
  notes = function notes(count: number): readonly DomainTypes.Note[] {
    return Array.from({ length: count }, (_, index) => note(index + 1));
  },
  EMPTY_CONDITIONS: readonly DomainTypes.FilterCondition[] = [],
  renderTable = function renderTable(
    rows: readonly DomainTypes.Note[],
  ): RenderHookResult<ReturnType<typeof useNotesTable>, unknown> {
    return renderHook(() => {
      const returnValue = useNotesTable({
        allRows: rows,
        columns: tableColumns,
        conditions: EMPTY_CONDITIONS,
        hasActiveFilters: false,
        rows,
        searchColumns: dataColumns,
      });
      return returnValue;
    });
  },
  expectCachedFirstRowModel = function expectCachedFirstRowModel(result: {
    readonly current: {
      readonly rowModelsByNoteId: {
        readonly get: (noteId: number) => unknown;
      };
    };
  }): void {
    const first = result.current.rowModelsByNoteId.get(1);

    expect(first).toBeDefined();
    expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(1);

    // A row that stays in the window gets its model back by identity, so its
    // Memoized component does not re-render.
    expect(result.current.rowModelsByNoteId.get(1)).toBe(first);
  },
  exerciseCachedRowModels = function exerciseCachedRowModels(): void {
    const rows = notes(LARGE_ROW_COUNT),
      { result } = renderTable(rows);

    // Nothing has painted a row yet, so nothing has been built.
    expect(vi.mocked(buildNoteRowModel)).not.toHaveBeenCalled();

    expectCachedFirstRowModel(result);

    expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(1);

    result.current.rowModelsByNoteId.get(2);

    expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(2);
    expect(vi.mocked(buildNoteRowModel).mock.calls.length).toBeLessThan(
      rows.length,
    );
  },
  registerCachedRowModelTest = function registerCachedRowModelTest(): void {
    test("builds a model only when a row asks for it, then reuses it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseCachedRowModels);
    });
  },
  registerMissingRowTest = function registerMissingRowTest(): void {
    test("returns no model for a note outside the painted list", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const rows = notes(2),
          { result } = renderTable(rows);

        expect(
          result.current.rowModelsByNoteId.get(MISSING_NOTE_ID),
        ).toBeUndefined();
        expect(vi.mocked(buildNoteRowModel)).not.toHaveBeenCalled();
      });
    });
  },
  registerStableLookupTest = function registerStableLookupTest(): void {
    test("same data keeps the row-model lookup stable across rerenders", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const rows = notes(LARGE_ROW_COUNT),
          { rerender, result } = renderTable(rows),
          firstLookup = result.current.rowModelsByNoteId;

        result.current.rowModelsByNoteId.get(1);
        rerender();
        rerender();

        expect(result.current.rowModelsByNoteId).toBe(firstLookup);
        expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(1);
      });
    });
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): { default: (options: VirtualizerOptions) => MockVirtualizer } => {
    const returnValue = {
      default: ({ count }: VirtualizerOptions): MockVirtualizer => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): never[] => [],
          measureElement: (): void => undefined,
          scrollToIndex: (): void => undefined,
          scrollToOffset: (): void => undefined,
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

vi.mock("../../src/lib/note-row-model", async (importOriginal) => {
  const actual = await importOriginal<{
    default: typeof noteRowModelModule;
  }>();
  return {
    default: {
      ...actual.default,
      buildNoteRowModel: vi.fn(actual.default.buildNoteRowModel),
    },
  };
});

describe("useNotesTable row models", () => {
  registerCachedRowModelTest();
  registerMissingRowTest();
  registerStableLookupTest();
});
