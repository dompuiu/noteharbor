import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";
import sortValuesSupport from "./notes-table.sort-values.support";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  { getNotes } = apiModule,
  {
    FOURTH_NOTE_ID,
    THIRD_NOTE_ID,
    columnValues,
    note,
    renderTable,
    setupTest,
  } = sortValuesSupport;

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

describe("notes table orders text values by their value", () => {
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
