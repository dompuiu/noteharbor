import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import noteCountSupport from "./notes-table.note-count.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

// Kept in sync with the virtualizer mock's row height.
const ROW_HEIGHT = 43,
  { openRowMenu, renderTable, setupTest } = noteCountSupport;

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
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => {
        collections: {
          id: number;
          is_default: number;
          name: string;
          note_count: number;
        }[];
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: {
            id: number;
            is_default: number;
            name: string;
            note_count: number;
          }[];
        } => {
          const returnValue = {
            collections: [
              { id: 1, is_default: 1, name: "Default", note_count: 3 },
              { id: 2, is_default: 0, name: "Archive", note_count: 0 },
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
            const returnValue = Array.from(
              { length: count },
              (
                _,
                index,
              ): {
                end: number;
                index: number;
                key: number;
                size: number;
                start: number;
              } => {
                const returnValue = {
                  end: (index + 1) * ROW_HEIGHT,
                  index,
                  key: index,
                  size: ROW_HEIGHT,
                  start: index * ROW_HEIGHT,
                };
                return returnValue;
              },
            );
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

describe("the collection badge follows the table's notes", () => {
  test("a move raises the destination and lowers this collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { onNoteCountChange } = renderTable();
      await screen.findByText("AAAA");

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      await user.click(screen.getByRole("button", { name: "Move to…" }));
      {
        const dialog = await screen.findByRole("dialog", { name: "Move note" });
        // Staying on this table is the path where the destination's badge has no
        // Table load of its own to learn the note from.
        await user.click(
          within(dialog).getByRole("checkbox", {
            name: "Show Archive after moving",
          }),
        );
        await user.click(within(dialog).getByRole("button", { name: "Move" }));
      }

      await waitFor(() => {
        expect(onNoteCountChange).toHaveBeenCalledWith(2, 1);
        expect(onNoteCountChange).toHaveBeenLastCalledWith(1, 2);
      });
    });
  });

  test("a deleted note lowers the reported count", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { onNoteCountChange } = renderTable(),
        menu = await openRowMenu(user, "CCCC");

      await user.click(within(menu).getByRole("menuitem", { name: "Delete" }));
      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(onNoteCountChange).toHaveBeenLastCalledWith(1, 2);
      });
    });
  });
});
