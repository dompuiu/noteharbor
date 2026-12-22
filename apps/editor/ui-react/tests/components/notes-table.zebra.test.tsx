import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", () => {
  const returnValue = {
    default: ({ count }: { count: number }) => {
      const returnValue = {
        getTotalSize: () => count * ROW_HEIGHT,
        getVirtualItems: () => {
          const returnValue = Array.from({ length: count }, (_, index) => {
            const returnValue = {
              end: (index + 1) * ROW_HEIGHT,
              index,
              key: index,
              size: ROW_HEIGHT,
              start: index * ROW_HEIGHT,
            };
            return returnValue;
          });
          return returnValue;
        },
        measureElement: () => {},
        scrollToIndex: () => {},
        scrollToOffset: () => {},
      };
      return returnValue;
    },
  };
  return returnValue;
});

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 })),
  rowsInOrder = function rowsInOrder(
    container: HTMLElement,
  ): HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        ":scope tbody tr.table-row-link",
      ),
    ];
  },
  zebraFlags = function zebraFlags(rows: HTMLTableRowElement[]): boolean[] {
    return rows.map((row) => row.classList.contains("table-row-link--zebra"));
  };

{
  const { makeCollection, makeNote } = fixturesModule,
    { getNotes } = apiModule,
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      localStorage.clear();
      vi.stubGlobal("ResizeObserver", FakeResizeObserver);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
        bottom: 600,
        height: 600,
        left: 0,
        right: 1000,
        toJSON: () => ({}),
        top: 0,
        width: 1000,
        x: 0,
        y: 0,
      });
      vi.mocked(getNotes).mockResolvedValue({
        notes: [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")],
      });
    },
    THIRD_NOTE_ID = 3,
    NOTE_ROW_COUNT = 3,
    note = function note(id: number, denomination: string): DomainTypes.Note {
      return makeNote({ denomination, display_order: id, id });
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
    };

  class FakeResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  describe("notes table zebra striping", () => {
    test("odd visual positions carry the zebra class, even positions do not", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable();

        await screen.findByLabelText("Reorder AAAA");

        {
          const rows = rowsInOrder(container);

          expect(rows).toHaveLength(NOTE_ROW_COUNT);
          expect(rows[0].classList.contains("table-row-link--zebra")).toBe(
            false,
          );
          expect(rows[1].classList.contains("table-row-link--zebra")).toBe(
            true,
          );
          expect(rows[2].classList.contains("table-row-link--zebra")).toBe(
            false,
          );
        }
      });
    });

    test("re-sorting re-stripes by visual position, not note identity", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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

          expect(rows.map((row) => row.textContent)).toStrictEqual([
            expect.stringContaining("CCCC"),
            expect.stringContaining("BBBB"),
            expect.stringContaining("AAAA"),
          ]);
          // The CCCC row is now first (even position): no zebra despite having
          // Been odd before the sort.
          expect(zebraFlags(rows)).toStrictEqual([false, true, false]);
        }
      });
    });

    test("spacer, empty, and drop-placeholder rows are never striped", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable();

        await screen.findByLabelText("Reorder AAAA");

        {
          const nonDataRows = [
            ...container.querySelectorAll(
              ":scope tbody tr.table-spacer-row, :scope tbody tr.table-empty-row, :scope tbody tr.table-drop-placeholder-row",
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
  });
}
