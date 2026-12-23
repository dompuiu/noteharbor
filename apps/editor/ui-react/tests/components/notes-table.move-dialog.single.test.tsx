import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import moveDialogHarness from "./notes-table.move-dialog.harness";
import moveDialogSupport from "./notes-table.move-dialog.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  {
    chooseBeforePosition,
    chooseSelectOption,
    expectStayedOnTableWithSelectionCleared,
    moveNotes,
    pickReferenceNote,
    renderTable,
    setupTest,
  } = moveDialogHarness,
  {
    currentRoute,
    expectMoveDisabledWithoutReference,
    moveWithoutRedirect,
    openBulkMove,
    openRowMenu,
  } = moveDialogSupport;
vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      moveNotes: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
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

describe("moving notes from the table", () => {
  test("a row menu move of one note sends a list of one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      {
        const menu = await openRowMenu(user, "BBBB");
        await user.click(
          within(menu).getByRole("menuitem", { name: "Move to…" }),
        );
      }

      {
        const dialog = await screen.findByRole("dialog", {
          name: "Move note",
        });
        await user.click(within(dialog).getByRole("button", { name: "Move" }));
      }

      await waitFor(() => {
        expect(moveNotes).toHaveBeenCalledWith({
          ids: [2],
          position: {
            mode: "end",
            referenceId: undefined,
          },
          sourceCollectionId: 1,
          targetCollectionId: 2,
        });
      });
    });
  });

  test("before a note picks that note from the destination", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      {
        const dialog = await openBulkMove(user);
        await chooseBeforePosition(user);
        await pickReferenceNote(user, dialog);
        await user.click(within(dialog).getByRole("button", { name: "Move" }));
      }

      await waitFor(() => {
        expect(moveNotes).toHaveBeenCalledWith({
          ids: [1],
          position: {
            mode: "before",
            referenceId: 10,
          },
          sourceCollectionId: 1,
          targetCollectionId: 2,
        });
      });
    });
  });

  test("the Before/After choice cannot be confirmed without a reference note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      {
        const dialog = await openBulkMove(user);
        await chooseBeforePosition(user);
        expectMoveDisabledWithoutReference(dialog);
        await pickReferenceNote(user, dialog);

        expect(
          within(dialog).getByRole("button", { name: "Move" }),
        ).toBeEnabled();
      }
    });
  });

  test("choosing the same collection does nothing and clears the selection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      {
        const dialog = await openBulkMove(user);
        await chooseSelectOption(user, "Collection", "Test");
        await user.click(within(dialog).getByRole("button", { name: "Move" }));
      }

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expectStayedOnTableWithSelectionCleared();
    });
  });

  test("turning the redirect off stays on this table with a toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      {
        const dialog = await openBulkMove(user);
        await moveWithoutRedirect(user, dialog);
      }

      await expect(screen.findByRole("status")).resolves.toHaveTextContent(
        "Moved to Other.",
      );
      expect(currentRoute()).toBe("/catalog/collections/1/view");
      expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).not.toBeInTheDocument();
    });
  });
});
