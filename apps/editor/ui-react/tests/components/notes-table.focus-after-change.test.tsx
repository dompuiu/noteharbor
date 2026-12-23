import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import notesTableFocusSupport from "./notes-table.focus-after-change.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
  chooseRowAction,
  confirmDelete,
  deleteRowAndWaitGone,
  expectFocusedActiveRow,
  expectFocusedRow,
  note,
  notesState,
  openTable,
  renderTable,
  rowFor,
  selectTwoRowsForBulkDelete,
  setupTest,
  waitForTextRemoved,
} = notesTableFocusSupport;

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 }));

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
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
            collections: [
              { id: 1, is_default: 1, name: "Test" },
              { id: 2, is_default: 0, name: "Archive" },
            ],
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

describe("delete keeps the cursor on the table", () => {
  test("deleting a row moves focus to the row that replaces it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await openTable();

      await deleteRowAndWaitGone(user, "BBBB");
      await expectFocusedActiveRow("CCCC");
    });
  });

  test("deleting the last row moves focus to the new last row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await chooseRowAction(user, "CCCC", "Delete");
      await confirmDelete(user);

      await waitFor(() => {
        expect(screen.queryByText("CCCC")).not.toBeInTheDocument();
      });

      {
        const replacement = await rowFor("BBBB");
        await waitFor(() => {
          expect(replacement).toHaveFocus();
        });
      }
    });
  });

  test("bulk delete moves focus to the row in the first deleted slot", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await openTable();

      await selectTwoRowsForBulkDelete(user);
      await waitForTextRemoved("AAAA");
      await waitForTextRemoved("BBBB");
      await expectFocusedRow("CCCC");
    });
  });

  test("deleting the only row keeps focus on the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesState.database = [note(1, "AAAA")];
      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("AAAA");

      await chooseRowAction(user, "AAAA", "Delete");
      await confirmDelete(user);

      await waitFor(() => {
        expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
      });
      {
        const anchor = container.querySelector(".table-focus-anchor");
        await waitFor(() => {
          expect(anchor).toHaveFocus();
        });
      }
    });
  });
});
