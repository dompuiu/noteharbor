import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import noteRowModelModule from "../../src/lib/note-row-model";
import { renderHook } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import tableColumnsModule from "../../src/lib/table-columns";
import useNotesTable from "../../src/lib/use-notes-table";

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
  notes = function notes(count: number): DomainTypes.Note[] {
    return Array.from({ length: count }, (_, index) => note(index + 1));
  },
  renderTable = function renderTable(rows: DomainTypes.Note[]) {
    return renderHook(() => {
      const returnValue = useNotesTable({
        allRows: rows,
        columns: tableColumns,
        conditions: [],
        hasActiveFilters: false,
        rows,
        searchColumns: dataColumns,
      });
      return returnValue;
    });
  },
  expectCachedFirstRowModel = function expectCachedFirstRowModel(
    result: ReturnType<typeof renderTable>["result"],
  ): void {
    const first = result.current.rowModelsByNoteId.get(1);

    expect(first).toBeDefined();
    expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(1);

    // A row that stays in the window gets its model back by identity, so its
    // Memoized component does not re-render.
    expect(result.current.rowModelsByNoteId.get(1)).toBe(first);
  };

vi.mock("../../src/lib/use-virtualizer", () => {
  const returnValue = {
    default: ({ count }: { count: number }) => {
      const returnValue = {
        getTotalSize: () => count * ROW_HEIGHT,
        getVirtualItems: () => [],
        measureElement: () => {},
        scrollToIndex: () => {},
        scrollToOffset: () => {},
      };
      return returnValue;
    },
  };
  return returnValue;
});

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

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("useNotesTable row models", () => {
  test("builds a model only when a row asks for it, then reuses it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("returns no model for a note outside the painted list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const rows = notes(2),
        { result } = renderTable(rows);

      expect(
        result.current.rowModelsByNoteId.get(MISSING_NOTE_ID),
      ).toBeUndefined();
      expect(vi.mocked(buildNoteRowModel)).not.toHaveBeenCalled();
    });
  });
});
