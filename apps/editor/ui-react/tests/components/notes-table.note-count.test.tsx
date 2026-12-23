import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import noteCountSupport from "./notes-table.note-count.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

// Kept in sync with the virtualizer mock's row height.
const ROW_HEIGHT = 43,
  { INITIAL_NOTE_COUNT, NOTE_COUNT_AFTER_ADD, renderTable, setupTest } =
    noteCountSupport;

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
  test("a loaded list reports its size", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { onNoteCountChange } = renderTable();

      await screen.findByText("AAAA");

      expect(onNoteCountChange).toHaveBeenCalledWith(1, INITIAL_NOTE_COUNT);
    });
  });

  test("a new note raises the reported count", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { onNoteCountChange } = renderTable();
      await screen.findByText("AAAA");

      await user.click(screen.getByRole("button", { name: "Add note" }));
      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add & close" }));

      await waitFor(() => {
        expect(onNoteCountChange).toHaveBeenLastCalledWith(
          1,
          NOTE_COUNT_AFTER_ADD,
        );
      });
    });
  });
});
