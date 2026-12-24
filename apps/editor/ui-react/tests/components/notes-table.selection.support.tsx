import { act, render, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

const { makeCollection, makeNote } = fixturesModule,
  { deleteNote, getNotes } = apiModule,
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
      // eslint-disable-next-line eslint/no-await-in-loop -- One user-event instance clicks rows in order.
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
  expectSelectAllState = function expectSelectAllState(
    selectAll: Readonly<Pick<HTMLInputElement, "checked" | "indeterminate">>,
    isChecked: boolean,
    isIndeterminate: boolean,
  ): void {
    if (isChecked) {
      expect(selectAll).toBeChecked();
    } else {
      expect(selectAll).not.toBeChecked();
    }

    expect(selectAll.indeterminate).toBe(isIndeterminate);
  },
  exerciseSelectAll = async function exerciseSelectAll(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const selectAll = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Select all visible rows",
    });

    expectSelectAllState(selectAll, false, false);
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
    expectSelectAllState(selectAll, false, true);
    await user.click(selectAll);
    await waitFor(() => {
      expect(selectAll).toBeChecked();
    });
    expectSelectAllState(selectAll, true, false);
  },
  selectionSupport = {
    THIRD_NOTE_ID,
    clearSelection,
    confirmDeleteDialog,
    exerciseSelectAll,
    expectBulkDeleteAndClearControls,
    expectGappedBulkBar,
    focusBulkDeleteButton,
    focusRow,
    hasSelectedRow,
    renderTable,
    rowFor,
    selectAndOpenDeleteDialog,
    selectRows,
    setupSelectionTable,
    setupTest,
  };

export default selectionSupport;
