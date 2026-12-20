import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NotesTable } from "./NotesTable";
import { makeCollection, makeNote } from "../test/fixtures";
import type { Note } from "../types/domain";

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  reorderNotes: vi.fn(),
}));

vi.mock("../lib/useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
        end: (index + 1) * ROW_HEIGHT,
      })),
    getTotalSize: () => count * ROW_HEIGHT,
    measureElement: () => {},
    scrollToIndex: () => {},
    scrollToOffset: () => {},
  }),
}));

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 })),
  THIRD_NOTE_ID = 3,
  NOTE_ROW_COUNT = 3,
  note = function note(id: number, denomination: string): Note {
    return makeNote({ id, display_order: id, denomination });
  },
  renderTable = function renderTable() {
    return render(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  rowsInOrder = function rowsInOrder(
    container: HTMLElement,
  ): HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        "tbody tr.table-row-link",
      ),
    ];
  };

import { getNotes } from "../lib/api";

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 1000,
    height: 600,
    top: 0,
    left: 0,
    right: 1000,
    bottom: 600,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  vi.mocked(getNotes).mockResolvedValue({
    notes: [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")],
  });
});

describe("NotesTable zebra striping", () => {
  test("odd visual positions carry the zebra class, even positions do not", async () => {
    expect.hasAssertions();

    const { container } = renderTable();

    await screen.findByLabelText("Reorder AAAA");

    {
      const rows = rowsInOrder(container);

      expect(rows).toHaveLength(NOTE_ROW_COUNT);
      expect(rows[0].classList.contains("table-row-link--zebra")).toBe(false);
      expect(rows[1].classList.contains("table-row-link--zebra")).toBe(true);
      expect(rows[2].classList.contains("table-row-link--zebra")).toBe(false);
    }
  });

  test("re-sorting re-stripes by visual position, not note identity", async () => {
    expect.hasAssertions();

    const { container } = renderTable(),
      user = userEvent.setup();

    await screen.findByLabelText("Reorder AAAA");

    // Two clicks on Denomination: first selects the column (asc), second
    // Flips to desc, reversing the visual order to CCCC, BBBB, AAAA.
    await user.click(screen.getByRole("button", { name: /Denomination/ }));
    await user.click(screen.getByRole("button", { name: /Denomination/ }));

    await waitFor(() => {
      const first = rowsInOrder(container)[0];

      expect(first.textContent).toContain("CCCC");
    });

    {
      const rows = rowsInOrder(container);

      expect(rows.map((row) => row.textContent)).toEqual([
        expect.stringContaining("CCCC"),
        expect.stringContaining("BBBB"),
        expect.stringContaining("AAAA"),
      ]);
      // The CCCC row is now first (even position): no zebra despite having
      // Been odd before the sort.
      expect(rows[0].classList.contains("table-row-link--zebra")).toBe(false);
      expect(rows[1].classList.contains("table-row-link--zebra")).toBe(true);
      expect(rows[2].classList.contains("table-row-link--zebra")).toBe(false);
    }
  });

  test("spacer, empty, and drop-placeholder rows are never striped", async () => {
    expect.hasAssertions();

    const { container } = renderTable();

    await screen.findByLabelText("Reorder AAAA");

    {
      const nonDataRows = [
        ...container.querySelectorAll(
          "tbody tr.table-spacer-row, tbody tr.table-empty-row, tbody tr.table-drop-placeholder-row",
        ),
      ];

      expect(
        nonDataRows.every(
          (row) => !row.classList.contains("table-row-link--zebra"),
        ),
      ).toBe(true);
    }
  });
});
