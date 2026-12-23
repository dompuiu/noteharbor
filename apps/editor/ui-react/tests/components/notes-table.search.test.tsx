import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import notesTableSearchSupport from "./notes-table.search.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { getNotes } = apiModule,
  ROW_HEIGHT = 43,
  {
    editAllFieldsFilter,
    filterInput,
    note,
    renderTable,
    renderTableAndFind,
    requireElement,
    searchAllFields,
    setupTest,
  } = notesTableSearchSupport;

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

describe("notes table search", () => {
  test("all fields finds the same rows for 2300 and Fr. 2300", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();

      await searchAllFields(user, "2300");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();

      await editAllFieldsFilter(user, "Fr. 2300");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();
    });
  });

  test("all fields ANDs the words of one query", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      await screen.findByText("AAAA");
      await searchAllFields(user, "2300 CCCC");

      await waitFor(() => {
        expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
      });

      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();
    });
  });

  test("all fields normalises denominations: 1000 finds $1,000", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, { catalog_number: "Fr. 1", denomination: "$1,000" }),
          note(2, { catalog_number: "Fr. 2", denomination: "$5" }),
        ],
      });
      const user = userEvent.setup();
      renderTable();

      await screen.findByText("$1,000");
      await searchAllFields(user, "1000");

      await waitFor(() => {
        expect(screen.queryByText("$5")).not.toBeInTheDocument();
      });

      expect(screen.getByText("$1,000")).toBeInTheDocument();
    });
  });

  test("catalog scope matches a catalog prefix, not a substring", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();

      // "2300" is inside "Fr. 2300" but the catalog prefix is "fr. 2300".
      await user.type(filterInput(), "2300{Enter}");

      await waitFor(() => {
        expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Clear all" }));
      await user.type(filterInput(), "Fr. 2300{Enter}");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(screen.getByText("AAAA")).toBeInTheDocument();
      expect(screen.getByText("CCCC")).toBeInTheDocument();
    });
  });

  test("matched text is marked in the cells", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      await screen.findByText("AAAA");
      await searchAllFields(user, "2300");

      {
        const marks = await screen.findAllByText("2300", {
          selector: "mark",
        });

        expect(marks.length).toBeGreaterThan(0);
      }
    });
  });

  test("the / key focuses the filter field and the dialog says so", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();

      await user.keyboard("?");
      {
        const dialog = await screen.findByRole("dialog", {
            name: "Keyboard shortcuts",
          }),
          row = requireElement(
            within(dialog).getByText("Focus the filter field").closest("li"),
          );

        expect(
          Array.from(
            row.querySelectorAll("kbd"),
            (key: LockedElement) => key.textContent,
          ),
        ).toStrictEqual(["/"]);
      }

      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(
          screen.queryByRole("dialog", { name: "Keyboard shortcuts" }),
        ).not.toBeInTheDocument();
      });

      await user.keyboard("/");

      expect(filterInput()).toHaveFocus();
    });
  });

  test("escape inside the field lands on the first row without clearing the draft", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderTableAndFind();
      {
        const input = filterInput();
        await user.type(input, "2300");

        expect(input).toHaveFocus();

        await user.keyboard("{Escape}");

        expect(input).not.toHaveFocus();
        expect(input).toHaveValue("2300");
      }

      expect(document.querySelector("tbody tr.table-row-link")).toHaveFocus();
    });
  });
});
