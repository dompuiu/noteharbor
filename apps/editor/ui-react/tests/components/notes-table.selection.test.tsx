import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { makeCollection, makeNote } = fixturesModule,
  { deleteNote, getNotes } = apiModule;

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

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

const ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  rowsInOrder = function rowsInOrder(
    container: LockedHTMLElement,
  ): readonly HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        ":scope tbody tr.table-row-link",
      ),
    ];
  },
  rowFor = function rowFor(
    container: LockedHTMLElement,
    denomination: string,
  ): HTMLTableRowElement {
    for (const row of rowsInOrder(container)) {
      if (row.textContent.includes(denomination)) {
        return row;
      }
    }
    throw new Error(`Missing row for ${denomination}`);
  },
  hasSelectedRow = function hasSelectedRow(
    container: LockedHTMLElement,
  ): boolean {
    for (const row of rowsInOrder(container)) {
      if (row.classList.contains("table-row-link--selected")) {
        return true;
      }
    }
    return false;
  },
  setupTest = function setupTest(): void {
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
    vi.mocked(getNotes).mockResolvedValue({
      notes: [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")],
    });
    vi.mocked(deleteNote).mockResolvedValue({ note: makeNote() });
  },
  selectRows = async function selectRows(
    user: ReturnType<typeof userEvent.setup>,
    labels: readonly string[],
  ): Promise<void> {
    for (const label of labels) {
      await user.click(
        screen.getByRole("checkbox", { name: `Select ${label}` }),
      );
    }
  },
  focusRow = function focusRow(row: LockedHTMLElement): void {
    act(() => {
      row.focus();
    });
  },
  setupSelectionTable = async function setupSelectionTable(
    labels: readonly string[],
  ): Promise<{ container: HTMLElement; user: UserEvent }> {
    const { container } = renderTable(),
      user = userEvent.setup();
    await screen.findByText("AAAA");
    await selectRows(user, labels);
    return { container, user };
  },
  expectGappedBulkBar = function expectGappedBulkBar(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" });

    expect(within(bar).getByText("2 selected")).toBeInTheDocument();

    // AAAA and CCCC are gapped, so the bulk bar refuses both moves.
    expect(
      within(bar).getByRole("button", { name: "Move 2 selected notes up" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      within(bar).getByRole("button", { name: "Move 2 selected notes down" }),
    ).toHaveAttribute("aria-disabled", "true");
  },
  expectBulkDeleteAndClearControls =
    function expectBulkDeleteAndClearControls(): void {
      const bar = screen.getByRole("region", { name: "Selection actions" }),
        deleteButton = within(bar).getByRole("button", { name: "Delete" }),
        clearButton = within(bar).getByRole("button", {
          name: "Clear selection",
        });

      expect(deleteButton).toHaveTextContent("Delete");
      expect(deleteButton).not.toHaveAttribute("aria-label");
      expect(deleteButton).toBeEnabled();
      expect(clearButton).toHaveAccessibleName("Clear selection");
      expect(clearButton).toBeEnabled();
    },
  selectAndOpenDeleteDialog = async function selectAndOpenDeleteDialog(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");
    await selectRows(user, ["AAAA", "CCCC"]);
    const bar = screen.getByRole("region", { name: "Selection actions" });
    await user.click(within(bar).getByRole("button", { name: "Delete" }));
  },
  confirmDeleteDialog = async function confirmDeleteDialog(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByText("Delete 2 selected notes?"),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  clearSelection = async function clearSelection(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const bar = screen.getByRole("region", { name: "Selection actions" });
    await user.click(
      within(bar).getByRole("button", { name: "Clear selection" }),
    );
  },
  focusBulkDeleteButton = function focusBulkDeleteButton(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" });
    within(bar).getByRole("button", { name: "Delete" }).focus();
  },
  exerciseSelectAll = async function exerciseSelectAll(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const selectAll = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Select all visible rows",
    });

    expect(selectAll).not.toBeChecked();
    expect(selectAll.indeterminate).toBe(false);

    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));

    expect(selectAll).not.toBeChecked();
    expect(selectAll.indeterminate).toBe(true);

    await user.click(selectAll);

    await waitFor(() => {
      expect(selectAll).toBeChecked();
    });

    expect(selectAll.indeterminate).toBe(false);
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

describe("notes table selection tint", () => {
  test("ticking a row tints it and unticking clears the tint", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("AAAA");

      expect(rowFor(container, "AAAA")).not.toHaveClass(
        "table-row-link--selected",
      );

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      await waitFor(() => {
        expect(rowFor(container, "AAAA")).toHaveClass(
          "table-row-link--selected",
        );
      });

      expect(rowFor(container, "BBBB")).not.toHaveClass(
        "table-row-link--selected",
      );

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      await waitFor(() => {
        expect(rowFor(container, "AAAA")).not.toHaveClass(
          "table-row-link--selected",
        );
      });
    });
  });

  test("the keyboard cursor keeps its own highlight on a row that is not selected", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("AAAA");

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      focusRow(rowFor(container, "BBBB"));

      expect(rowFor(container, "BBBB")).toHaveClass("table-row-link--active");
      expect(rowFor(container, "BBBB")).not.toHaveClass(
        "table-row-link--selected",
      );
      expect(rowFor(container, "AAAA")).toHaveClass("table-row-link--selected");
      expect(rowFor(container, "AAAA")).not.toHaveClass(
        "table-row-link--active",
      );
    });
  });
});

describe("notes table bulk bar", () => {
  test("is absent until a row is selected", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("AAAA");

      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).not.toBeInTheDocument();
    });
  });

  test("a saved selection is not restored on a reload", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(
        "noteharbor.notesTableState.1",
        JSON.stringify({
          selectedIds: [1],
          sortDirection: "asc",
          sortKey: "id",
          visibleColumnKeys: ["id", "denomination", "issue_date", "serial"],
        }),
      );

      renderTable();
      await screen.findByText("AAAA");

      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("checkbox", { name: "Select AAAA" }),
      ).not.toBeChecked();
    });
  });

  test("shows the count, keeps gapped moves disabled, and puts Delete before the clear icon", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup();
      await screen.findByText("AAAA");

      await selectRows(user, ["AAAA", "CCCC"]);
      expectGappedBulkBar();
      expectBulkDeleteAndClearControls();
    });
  });

  test("reports the selected count in the footer summary, not above the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup();
      await screen.findByText("AAAA");

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      await user.click(screen.getByRole("checkbox", { name: "Select CCCC" }));

      expect(
        screen.getByText(
          "Showing 3 of 3 notes · sorted by # ascending · 2 selected",
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/notes in the current view/),
      ).not.toBeInTheDocument();
    });
  });

  test("delete asks for confirmation and deletes every selected note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      await selectAndOpenDeleteDialog(user);
      await confirmDeleteDialog(user);

      await waitFor(() => {
        expect(deleteNote).toHaveBeenCalledWith(1, 1);
        expect(deleteNote).toHaveBeenCalledWith(THIRD_NOTE_ID, 1);
      });
      await waitFor(() => {
        expect(
          screen.queryByRole("region", { name: "Selection actions" }),
        ).not.toBeInTheDocument();
      });
    });
  });

  test("clear empties the selection and removes the bar", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container, user } = await setupSelectionTable(["AAAA", "BBBB"]);

      await clearSelection(user);

      await waitFor(() => {
        expect(
          screen.queryByRole("region", { name: "Selection actions" }),
        ).not.toBeInTheDocument();
      });

      expect(
        screen.getByRole("checkbox", { name: "Select AAAA" }),
      ).not.toBeChecked();
      expect(
        screen.getByRole("checkbox", { name: "Select BBBB" }),
      ).not.toBeChecked();
      expect(hasSelectedRow(container)).toBe(false);
    });
  });

  test("pressing `b` keeps the selection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user } = await setupSelectionTable(["AAAA", "BBBB"]);

      focusBulkDeleteButton();
      await user.keyboard("{b}");

      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("checkbox", { name: "Select AAAA" }),
      ).toBeChecked();
      expect(
        screen.getByRole("checkbox", { name: "Select BBBB" }),
      ).toBeChecked();
    });
  });

  test("the bar leaves the last row in the document", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("AAAA");

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));

      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toBeInTheDocument();
      expect(rowFor(container, "CCCC")).toBeInTheDocument();
      expect(rowFor(container, "CCCC")).toHaveTextContent("CCCC");
    });
  });
});

describe("notes table select-all", () => {
  test("reports indeterminate when only some visible rows are selected", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup();
      await screen.findByText("AAAA");
      await exerciseSelectAll(user);
    });
  });
});
