import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import columnsAssertionsSupport from "./notes-table.columns.assertions.support";
import columnsSupport from "./notes-table.columns.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { filterTableBy } = columnsAssertionsSupport,
  { hideColumnsFromPicker, renderTable, setupTest } = columnsSupport;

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
    const ROW_HEIGHT = 43,
      returnValue = {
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

describe("notes table columns filter and sort", () => {
  test("hiding a filtered column clears its filter and chip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await filterTableBy(user, "Company", "PMG");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(
        screen.getByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeInTheDocument();

      await hideColumnsFromPicker(user, ["Company"]);

      expect(
        screen.queryByRole("button", { name: /^Edit Company filter/ }),
      ).not.toBeInTheDocument();

      await screen.findByText("BBBB");
    });
  });

  test("hiding the sorted column returns the table to # ascending", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Company" }));

      expect(screen.getByRole("button", { name: "#" })).toBeInTheDocument();

      await hideColumnsFromPicker(user, ["Company"]);

      {
        const idHeader = screen.getByRole("columnheader", { name: /^#/ });

        expect(idHeader).toHaveAttribute("aria-sort", "ascending");
        expect(idHeader.querySelector(".sort-chevron")).not.toBeNull();
      }
    });
  });

  test("hiding the # column moves the sort to a rendered sortable column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await hideColumnsFromPicker(user, ["#"]);

      expect(
        screen.queryByRole("columnheader", { name: /^#/ }),
      ).not.toBeInTheDocument();

      // The old sort key is no longer rendered, so the table falls back to the
      // First visible sortable column instead of sorting by a hidden one.
      {
        const catalogHeader = screen.getByRole("columnheader", {
          name: "Catalog #",
        });

        expect(catalogHeader).toHaveAttribute("aria-sort", "ascending");
        expect(catalogHeader.querySelector(".sort-chevron")).not.toBeNull();
      }
    });
  });
});
