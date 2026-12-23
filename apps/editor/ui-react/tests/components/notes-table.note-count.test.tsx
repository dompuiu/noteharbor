import { type Mock, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { makeCollection, makeNote } = fixturesModule,
  {
    createNote,
    deleteNote,
    getNote,
    getNotes,
    getTags,
    moveNotes,
    reorderNotes,
  } = apiModule;

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const ROW_HEIGHT = 43,
  notesDatabase: { notes: DomainTypes.Note[] } = { notes: [] },
  THIRD_NOTE_ID = 3,
  INITIAL_NOTE_COUNT = 3,
  CREATED_NOTE_ID = 99,
  NOTE_COUNT_AFTER_ADD = 4,
  collections = [
    makeCollection({ id: 1, name: "Default", note_count: 3 }),
    makeCollection({ id: 2, name: "Archive", note_count: 0 }),
  ],
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  requireNotesNote = function requireNotesNote(id: number): DomainTypes.Note {
    const found = notesDatabase.notes.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  renderTable = function renderTable(): ReturnType<typeof render> & {
    readonly onNoteCountChange: Mock;
  } {
    const onNoteCountChange =
        vi.fn<(collectionId: number, count: number) => void>(),
      view = render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NotesTable
            collection={collections[0]}
            collectionId={1}
            collections={collections}
            collectionsError=""
            loadingCollections={false}
            onNoteCountChange={onNoteCountChange}
          />
        </MemoryRouter>,
      );

    return { ...view, onNoteCountChange };
  },
  openRowMenu = async function openRowMenu(
    user: ReturnType<typeof userEvent.setup>,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    return screen.findByRole("menu", { name: `Actions for ${denomination}` });
  },
  resetNotesTableTest = function resetNotesTableTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
    notesDatabase.notes = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
  },
  stubNotesApi = function stubNotesApi(): void {
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesDatabase.notes.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...requireNotesNote(id) },
      };
      return returnValue;
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(createNote).mockImplementation(async (payload) => {
      await Promise.resolve();
      const created = note(CREATED_NOTE_ID, payload.denomination || "NEW");
      notesDatabase.notes = [...notesDatabase.notes, created];
      return { note: created };
    });
    vi.mocked(deleteNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const removed = requireNotesNote(id);
      notesDatabase.notes = notesDatabase.notes.filter(
        (entry) => entry.id !== id,
      );
      return { note: removed };
    });
    vi.mocked(moveNotes).mockImplementation(async ({ ids }) => {
      await Promise.resolve();
      const moved = notesDatabase.notes.filter((entry) =>
        ids.includes(entry.id),
      );
      notesDatabase.notes = notesDatabase.notes.filter(
        (entry) => !ids.includes(entry.id),
      );
      return { notes: moved };
    });
    vi.mocked(reorderNotes).mockImplementation(async (order) => {
      await Promise.resolve();
      notesDatabase.notes = order.map((id) => requireNotesNote(id));
      return { notes: notesDatabase.notes.map((entry) => ({ ...entry })) };
    });
  },
  setupTest = function setupTest(): void {
    resetNotesTableTest();
    stubNotesApi();
  };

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
