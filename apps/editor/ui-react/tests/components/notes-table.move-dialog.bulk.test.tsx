import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import moveDialogHarness from "./notes-table.move-dialog.harness";
import moveDialogSupport from "./notes-table.move-dialog.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const ROW_HEIGHT = 43,
  { defaultTableState, moveNotes, renderTable, setupTest } = moveDialogHarness,
  {
    THIRD_NOTE_ID,
    currentRoute,
    expectBulkMoveDefaults,
    openBulkMove,
    selectNotesForMove,
    storedState,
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
  test("a bulk move keeps the table's order and redirects by default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      // Tick the later row first: the dialog must follow the table, not the
      // Order the checkboxes were clicked.
      await selectNotesForMove(user, ["CCCC", "AAAA"]);

      {
        const dialog = await screen.findByRole("dialog", {
          name: "Move 2 notes",
        });

        expectBulkMoveDefaults(dialog);
        await user.click(within(dialog).getByRole("button", { name: "Move" }));
      }

      await waitFor(() => {
        expect(moveNotes).toHaveBeenCalledWith({
          ids: [1, THIRD_NOTE_ID],
          position: {
            mode: "end",
            referenceId: undefined,
          },
          sourceCollectionId: 1,
          targetCollectionId: 2,
        });
        expect(currentRoute()).toBe("/catalog/collections/2/view");
      });

      await expect(screen.findByRole("status")).resolves.toHaveTextContent(
        "Moved 2 notes to Other.",
      );
    });
  });

  test("a redirect reopens the table with the default sort", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      // This harness keeps the same NotesTable props across the redirect, so the
      // Reset lands on the collection it is showing.
      localStorage.setItem(
        "noteharbor.notesTableState.1",
        JSON.stringify({
          sortDirection: "desc",
          sortKey: "denomination",
          visibleColumnKeys: [],
        }),
      );
      renderTable();

      {
        const dialog = await openBulkMove(user);
        await user.click(within(dialog).getByRole("button", { name: "Move" }));
      }

      await waitFor(() => {
        expect(
          JSON.parse(storedState("noteharbor.notesTableState.1")),
        ).toMatchObject({
          sortDirection: defaultTableState().sortDirection,
          sortKey: defaultTableState().sortKey,
        });
      });
    });
  });
});
