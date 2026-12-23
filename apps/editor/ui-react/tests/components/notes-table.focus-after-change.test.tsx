import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import selectFieldModule from "../support/select-field";

var { makeCollection, makeNote, makeTag } = fixturesModule,
  { chooseSelectOption } = selectFieldModule,
  {
    createNote,
    deleteNote,
    getNote,
    getNotes,
    getTags,
    moveNote,
    reorderNotes,
    updateNote,
  } = apiModule;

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

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 })),
  notesState: { database: DomainTypes.Note[] } = { database: [] },
  THIRD_NOTE_ID = 3,
  CREATED_NOTE_ID = 99,
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
    });
  },
  noteById = function noteById(id: number): DomainTypes.Note {
    const found = notesState.database.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`missing note ${id}`);
    }

    return found;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <LocationProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[
            makeCollection({ id: 1, name: "Test" }),
            makeCollection({ id: 2, name: "Archive" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  rowFor = async function rowFor(
    denomination: string,
  ): Promise<HTMLTableRowElement> {
    const cell = await screen.findByText(denomination),
      row = cell.closest("tr");
    if (!(row instanceof HTMLTableRowElement)) {
      throw new TypeError(`missing row for ${denomination}`);
    }

    return row;
  },
  railAddButton = function railAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add note" });
  },
  editorSubmitButton = function editorSubmitButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add" });
  },
  confirmDelete = async function confirmDelete(user: UserEvent): Promise<void> {
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  // The four row actions live behind one button now; open its menu and pick the
  // Item by its accessible name.
  chooseRowAction = async function chooseRowAction(
    user: UserEvent,
    noteLabel: string,
    action: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${noteLabel}` }),
    );
    await user.click(screen.getByRole("menuitem", { name: action }));
  },
  resetNotesTableMocks = function resetNotesTableMocks(): void {
    // The collection the table reads from. The CRUD mocks below mutate it so a
    // Post-save refetch (the create flow reorders the note into place) sees the
    // Same collection the table is about to show.
    notesState.database = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];

    vi.mocked(getNotes).mockImplementation(async (collectionId) => {
      await Promise.resolve();
      let notesValue: DomainTypes.Note[] = [];
      if (collectionId === 2) {
        notesValue = [];
      } else {
        notesValue = notesState.database.map((entry) => ({ ...entry }));
      }
      return {
        // The destination collection (2) is empty, so the move form does not
        // Demand a reference note to position against.
        notes: notesValue,
      };
    });
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...noteById(id) },
      };
      return returnValue;
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(deleteNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const deleted = noteById(id);
      notesState.database = notesState.database.filter(
        (entry) => entry.id !== id,
      );
      return { note: deleted };
    });
    vi.mocked(createNote).mockImplementation(async (payload) => {
      await Promise.resolve();
      const created = note(CREATED_NOTE_ID, payload.denomination || "NEW");
      notesState.database = [...notesState.database, created];
      return { note: created };
    });
    vi.mocked(updateNote).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const updated: DomainTypes.Note = {
        ...noteById(id),
        ...payload,
        tags: payload.tags.map((name) => makeTag({ name })),
      };
      notesState.database = notesState.database.map((entry) => {
        if (entry.id === id) {
          return updated;
        }
        return entry;
      });
      return { note: updated };
    });
    vi.mocked(reorderNotes).mockImplementation(async (order) => {
      await Promise.resolve();
      notesState.database = order.map((id) => noteById(id));
      return { notes: notesState.database.map((entry) => ({ ...entry })) };
    });
    vi.mocked(moveNote).mockImplementation(async ({ id }) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...noteById(id) },
      };
      return returnValue;
    });
  },
  openTable = async function openTable(): Promise<UserEvent> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");
    return user;
  },
  openTableWithContainer = async function openTableWithContainer(): Promise<{
    container: HTMLElement;
    user: UserEvent;
  }> {
    const user = userEvent.setup(),
      { container } = renderTable();
    await screen.findByText("AAAA");
    return { container, user };
  },
  waitForTextRemoved = async function waitForTextRemoved(
    text: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(screen.queryByText(text)).not.toBeInTheDocument();
    });
  },
  deleteRowAndWaitGone = async function deleteRowAndWaitGone(
    user: UserEvent,
    noteLabel: string,
  ): Promise<void> {
    await chooseRowAction(user, noteLabel, "Delete");
    await confirmDelete(user);
    await waitForTextRemoved(noteLabel);
  },
  expectFocusedRow = async function expectFocusedRow(
    denomination: string,
  ): Promise<void> {
    const row = await rowFor(denomination);
    await waitFor(() => {
      expect(row).toHaveFocus();
    });
  },
  expectFocusedActiveRow = async function expectFocusedActiveRow(
    denomination: string,
  ): Promise<void> {
    const row = await rowFor(denomination);
    await waitFor(() => {
      expect(row).toHaveFocus();
    });

    expect(row).toHaveClass("table-row-link--active");
  },
  selectTwoRowsForBulkDelete = async function selectTwoRowsForBulkDelete(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
    await user.click(screen.getByRole("checkbox", { name: "Select BBBB" }));
    const bar = screen.getByRole("region", { name: "Selection actions" });
    await user.click(within(bar).getByRole("button", { name: "Delete" }));
    await confirmDelete(user);
  },
  saveNewNote = async function saveNewNote(user: UserEvent): Promise<void> {
    await user.click(railAddButton());
    await waitFor(() => {
      expect(editorSubmitButton()).not.toBeNull();
    });
    await user.click(screen.getByRole("button", { name: "Add & close" }));
  },
  focusTableRow = async function focusTableRow(
    denomination: string,
  ): Promise<HTMLTableRowElement> {
    const row = await rowFor(denomination);
    act(() => {
      row.focus();
    });
    return row;
  },
  moveNoteToArchiveAndSave = async function moveNoteToArchiveAndSave(
    user: UserEvent,
  ): Promise<void> {
    // Move the edited note away while other rows remain: the target is gone
    // But the view is not empty, so the cursor must not jump to another row.
    await chooseSelectOption(user, "Collection", "Archive");
    // Redirecting to the destination is the default now; staying is the
    // Deliberate opt-out these tests are about.
    await user.click(
      screen.getByRole("checkbox", { name: "Show Archive after saving" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Save & close" }),
    );
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    resetNotesTableMocks();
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
  },
  openEditorOn = async function openEditorOn(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    await screen.findByText("AAAA");
    await chooseRowAction(user, "AAAA", "Edit");

    const field = await screen.findByLabelText("Denomination");
    await waitFor(() => {
      expect(field).toHaveFocus();
    });
    return field;
  };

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

  test("a save that leaves the note out of view is a no-op", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesState.database = [note(1, "AAAA"), note(2, "BBBB")];
      const user = await openTable();

      await chooseRowAction(user, "AAAA", "Edit");
      await moveNoteToArchiveAndSave(user);
      await waitForTextRemoved("AAAA");

      {
        const remaining = await rowFor("BBBB");

        expect(remaining).not.toHaveFocus();
        expect(remaining).not.toHaveClass("table-row-link--active");
      }
    });
  });

  test("a save that empties the view focuses the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesState.database = [note(1, "AAAA")];
      const { container, user } = await openTableWithContainer();

      await chooseRowAction(user, "AAAA", "Edit");
      await moveNoteToArchiveAndSave(user);
      await waitForTextRemoved("AAAA");

      {
        const anchor = container.querySelector(".table-focus-anchor");
        await waitFor(() => {
          expect(anchor).toHaveFocus();
        });
      }
    });
  });

  test("closing the edit form focuses the note being edited", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await openTable();

      await focusTableRow("BBBB");
      await user.keyboard("e");

      await user.click(await screen.findByRole("button", { name: "Close" }));

      await expectFocusedRow("BBBB");
    });
  });

  test("closing after stepping to the next note focuses that note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await openTable();

      await focusTableRow("AAAA");
      await user.keyboard("e");

      await user.click(
        await screen.findByRole("button", { name: "Edit next note" }),
      );
      await user.click(await screen.findByRole("button", { name: "Close" }));

      await expectFocusedRow("BBBB");
    });
  });

  test("saving an edit focuses the edited note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await openTable();

      await focusTableRow("BBBB");
      await user.keyboard("e");

      await user.click(
        await screen.findByRole("button", { name: "Save & close" }),
      );

      await expectFocusedRow("BBBB");
    });
  });
});

describe("note editor escape handling", () => {
  test("escape blurs a focused field before it closes the editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        field = await openEditorOn(user);

      await user.keyboard("{Escape}");

      expect(field).not.toHaveFocus();
      expect(screen.getByLabelText("Denomination")).toBeInTheDocument();

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
      });
    });
  });

  test("escape closes the editor in one press when no field is focused", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        field = await openEditorOn(user);

      act(() => {
        field.blur();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
      });
    });
  });
});
