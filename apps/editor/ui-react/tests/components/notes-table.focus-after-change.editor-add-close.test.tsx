import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import notesTableFocusSupport from "./notes-table.focus-after-change.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
  expectFocusedActiveRow,
  focusTableRow,
  notesState,
  openTable,
  railAddButton,
  renderTable,
  rowFor,
  saveNewNote,
  setupTest,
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

describe("the note editor hands the cursor back", () => {
  test("saving a new note focuses its row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await openTable();

      await saveNewNote(user);
      await expectFocusedActiveRow("NEW");
    });
  });

  test("closing the add form returns focus to the remembered row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await openTable(),
        row = await focusTableRow("BBBB");

      expect(row).toHaveFocus();

      await user.click(railAddButton());
      await user.click(await screen.findByRole("button", { name: "Close" }));

      await waitFor(() => {
        expect(row).toHaveFocus();
      });

      expect(row).toHaveClass("table-row-link--active");
    });
  });

  test("closing the add form with no remembered row focuses the first row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.click(railAddButton());
      await user.click(await screen.findByRole("button", { name: "Close" }));

      {
        const firstRow = await rowFor("AAAA");
        await waitFor(() => {
          expect(firstRow).toHaveFocus();
        });
      }
    });
  });

  test("closing the add form on an empty table focuses the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesState.database = [];
      const user = userEvent.setup(),
        { container } = renderTable();

      await waitFor(() => {
        expect(container.querySelectorAll("tr.table-row-link")).toHaveLength(0);
      });

      await user.click(railAddButton());
      await user.click(await screen.findByRole("button", { name: "Close" }));

      {
        const anchor = container.querySelector(".table-focus-anchor");
        await waitFor(() => {
          expect(anchor).toHaveFocus();
        });
      }
    });
  });
});
