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
});
