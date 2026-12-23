import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import columnsAssertionsSupport from "./notes-table.columns.assertions.support";
import columnsPersistenceSupport from "./notes-table.columns.persistence-support";
import columnsSupport from "./notes-table.columns.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { assertResetKeepsColumnChoice } = columnsAssertionsSupport,
  {
    assertSavedColumnPayloadShape,
    hideSerialInPickerAndWait,
    verifySortPerCollection,
    waitForCollectionColumnState,
  } = columnsPersistenceSupport,
  {
    hideColumnsFromPicker,
    hideSerialAndClosePicker,
    hideSerialInFirstCollection,
    openPicker,
    openPickerFromButton,
    readSavedTableState,
    renderTable,
    setupTest,
    tableScreen,
  } = columnsSupport;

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

describe("notes table columns persistence", () => {
  test("the choice is saved per collection and survives a reload", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { unmount } = renderTable();

      await screen.findByText("AAAA");

      await hideSerialInPickerAndWait(1);

      assertSavedColumnPayloadShape();

      unmount();
      renderTable();

      await screen.findByText("AAAA");

      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
    });
  });

  test("each collection keeps its own column choice", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender, user } = await hideSerialInFirstCollection();

      rerender(tableScreen(2));

      await expect(
        screen.findByRole("columnheader", { name: "Serial" }),
      ).resolves.toBeInTheDocument();

      await hideColumnsFromPicker(user, ["Date"]);
      await waitForCollectionColumnState(2, {
        excluded: ["issue_date"],
        included: ["serial"],
      });

      expect(readSavedTableState(1).visibleColumnKeys).not.toContain("serial");

      rerender(tableScreen());

      await waitFor(() => {
        expect(
          screen.queryByRole("columnheader", { name: "Serial" }),
        ).not.toBeInTheDocument();
      });

      expect(
        screen.getByRole("columnheader", { name: "Date" }),
      ).toBeInTheDocument();
    });
  });

  test("sort is saved per collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = renderTable();

      await screen.findByText("AAAA");
      {
        const user = userEvent.setup();

        await verifySortPerCollection(rerender, user);
      }
    });
  });

  test("clicking outside or scrolling closes the picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      expect(
        screen.getByRole("dialog", { name: "Visible columns" }),
      ).toBeInTheDocument();

      await user.click(document.body);

      expect(
        screen.queryByRole("dialog", { name: "Visible columns" }),
      ).not.toBeInTheDocument();

      await openPicker();
      dispatchEvent(new Event("scroll"));
      await waitFor(() => {
        expect(
          screen.queryByRole("dialog", { name: "Visible columns" }),
        ).not.toBeInTheDocument();
      });
    });
  });

  test("escape closes the picker and returns focus to Columns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup(),
        { button, dialog } = await openPickerFromButton(user);

      expect(within(dialog).getAllByRole("checkbox")[0]).toHaveFocus();

      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("dialog", { name: "Visible columns" }),
      ).not.toBeInTheDocument();
      expect(button).toHaveFocus();
      expect(button).toHaveAttribute("aria-expanded", "false");
    });
  });

  test("reset view leaves the column choice alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      await hideSerialAndClosePicker(user);

      // Columns are structure, so hiding one is not a view reset on its own.
      expect(
        screen.queryByRole("button", { name: "Reset view" }),
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Company" }));
      await user.click(
        await screen.findByRole("button", { name: "Reset view" }),
      );

      assertResetKeepsColumnChoice();
    });
  });
});
