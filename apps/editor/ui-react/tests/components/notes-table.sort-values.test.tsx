import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { makeCollection, makeNote } = fixturesModule,
  { getNotes, getTags } = apiModule,
  setupTest = function setupTest(): void {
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
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  note = function note(
    id: number,
    fields: Readonly<Partial<DomainTypes.Note>>,
  ): DomainTypes.Note {
    return makeNote({
      denomination: `Note ${id}`,
      display_order: id,
      id,
      ...fields,
    });
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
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
  columnValues = function columnValues(
    container: LockedHTMLElement,
    columnKey: string,
  ): readonly string[] {
    return [
      ...container.querySelectorAll<HTMLTableCellElement>(
        `tbody td.table-col-${columnKey}`,
      ),
    ].map((cell: LockedHTMLTableCellElement) => cell.textContent.trim());
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => {
        collections: { id: number; is_default: number; name: string }[];
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; is_default: number; name: string }[];
        } => {
          const returnValue = {
            collections: [{ id: 1, is_default: 1, name: "Test" }],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: () => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: () => void;
        scrollToOffset: () => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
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
          measureElement: (): void => {},
          scrollToIndex: (): void => {},
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("notes table orders a column by its value, not by its text", () => {
  test("date sorts chronologically across mixed date formats", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, { denomination: "Year only", issue_date: "1917" }),
          note(2, { denomination: "Oldest", issue_date: "07/12/1877" }),
          note(THIRD_NOTE_ID, {
            denomination: "Latest",
            issue_date: "12/21/1938",
          }),
          note(FOURTH_NOTE_ID, { denomination: "No date", issue_date: "" }),
        ],
      });

      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("Oldest");

      await user.click(await screen.findByRole("button", { name: "Date" }));

      await waitFor(() => {
        // `07/12/1877` sorts as text after `1917` and `12/21/1938`, which is
        // How the column used to read.
        expect(columnValues(container, "denomination")).toStrictEqual([
          "Oldest",
          "Year only",
          "Latest",
          "No date",
        ]);
      });
    });
  });

  test("an unreadable date stays at the end in both directions", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, { denomination: "Year only", issue_date: "1917" }),
          note(2, { denomination: "Oldest", issue_date: "07/12/1877" }),
          note(THIRD_NOTE_ID, {
            denomination: "Latest",
            issue_date: "12/21/1938",
          }),
          note(FOURTH_NOTE_ID, { denomination: "No date", issue_date: "" }),
        ],
      });

      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("Oldest");

      {
        const dateButton = await screen.findByRole("button", { name: "Date" });
        await user.click(dateButton);
        await user.click(dateButton);
      }

      await waitFor(() => {
        expect(columnValues(container, "denomination")).toStrictEqual([
          "Latest",
          "Year only",
          "Oldest",
          "No date",
        ]);
      });
    });
  });

  test("denomination sorts by value across Bani and Lei", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, { denomination: "1,000 Lei" }),
          note(2, { denomination: "25 Bani" }),
          note(THIRD_NOTE_ID, { denomination: "100 Lei" }),
          note(FOURTH_NOTE_ID, { denomination: "1 Leu" }),
        ],
      });

      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("1,000 Lei");

      await user.click(
        await screen.findByRole("button", { name: "Denomination" }),
      );

      await waitFor(() => {
        expect(columnValues(container, "denomination")).toStrictEqual([
          "25 Bani",
          "1 Leu",
          "100 Lei",
          "1,000 Lei",
        ]);
      });
    });
  });

  test("grade sorts numerically and reads as a graded value", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, { denomination: "A", grade: "66 EPQ" }),
          note(2, { denomination: "B", grade: "30" }),
          note(THIRD_NOTE_ID, { denomination: "C", grade: "70" }),
          note(FOURTH_NOTE_ID, { denomination: "D", grade: "55" }),
        ],
      });

      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("A");

      await user.click(await screen.findByRole("button", { name: "Grade" }));

      await waitFor(() => {
        expect(columnValues(container, "grade")).toStrictEqual([
          "30",
          "55",
          "66 EPQ",
          "70",
        ]);
      });

      // The bands are visible while scanning: uncirculated 65+, choice 50–64,
      // Circulated below.
      {
        const badges = [...container.querySelectorAll(".table-grade")];

        expect(
          badges.map((badge: LockedElement) => badge.className),
        ).toStrictEqual([
          expect.stringContaining("table-grade--circulated"),
          expect.stringContaining("table-grade--choice"),
          expect.stringContaining("table-grade--unc"),
          expect.stringContaining("table-grade--unc"),
        ]);
      }
    });
  });
});
