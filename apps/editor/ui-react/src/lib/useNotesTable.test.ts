import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { buildNoteRowModel as BuildNoteRowModelType } from "./noteRowModel";
import type { Note } from "../types/domain";
import { makeNote } from "../test/fixtures";

vi.mock("./useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => [],
    getTotalSize: () => count * 45,
    measureElement: () => {},
    scrollToIndex: () => {},
    scrollToOffset: () => {},
  }),
}));

vi.mock("./noteRowModel", async (importOriginal) => {
  const actual = await importOriginal<{
    buildNoteRowModel: typeof BuildNoteRowModelType;
  }>();
  return { ...actual, buildNoteRowModel: vi.fn(actual.buildNoteRowModel) };
});

import { buildNoteRowModel } from "./noteRowModel";
import { dataColumns, tableColumns } from "./tableColumns";
import { useNotesTable } from "./useNotesTable";

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function note(id: number): Note {
  return makeNote({
    id,
    display_order: id,
    denomination: `NOTE-${id}`,
    images: [],
    tags: [],
  });
}

function notes(count: number): Note[] {
  return Array.from({ length: count }, (_, index) => note(index + 1));
}

function renderTable(rows: Note[]) {
  return renderHook(() =>
    useNotesTable({
      allRows: rows,
      columns: tableColumns,
      conditions: [],
      hasActiveFilters: false,
      rows,
      searchColumns: dataColumns,
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

describe("useNotesTable row models", () => {
  test("builds a model only when a row asks for it, then reuses it", () => {
    const rows = notes(500);
    const { result } = renderTable(rows);

    // Nothing has painted a row yet, so nothing has been built.
    expect(vi.mocked(buildNoteRowModel)).not.toHaveBeenCalled();

    const first = result.current.rowModelsByNoteId.get(1);

    expect(first).toBeDefined();
    expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(1);

    // A row that stays in the window gets its model back by identity, so its
    // memoized component does not re-render.
    expect(result.current.rowModelsByNoteId.get(1)).toBe(first);
    expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(1);

    result.current.rowModelsByNoteId.get(2);
    expect(vi.mocked(buildNoteRowModel)).toHaveBeenCalledTimes(2);
    expect(vi.mocked(buildNoteRowModel).mock.calls.length).toBeLessThan(
      rows.length,
    );
  });

  test("returns no model for a note outside the painted list", () => {
    const rows = notes(2);
    const { result } = renderTable(rows);

    expect(result.current.rowModelsByNoteId.get(999)).toBeUndefined();
    expect(vi.mocked(buildNoteRowModel)).not.toHaveBeenCalled();
  });
});
