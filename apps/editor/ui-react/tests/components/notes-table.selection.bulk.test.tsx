import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";
import selectionSupportModule from "./notes-table.selection.support";
import userEvent from "@testing-library/user-event";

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

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.selection.virtualizer");

  return virtualizerModule;
});

const { deleteNote } = apiModule,
  {
    THIRD_NOTE_ID,
    clearSelection,
    confirmDeleteDialog,
    exerciseSelectAll,
    expectBulkDeleteAndClearControls,
    expectGappedBulkBar,
    focusBulkDeleteButton,
    hasSelectedRow,
    renderTable,
    rowFor,
    selectAndOpenDeleteDialog,
    selectRows,
    setupSelectionTable,
    setupTest,
  } = selectionSupportModule,
  absentUntilSelected = async function absentUntilSelected(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");

    expect(
      screen.queryByRole("region", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
  },
  savedSelectionNotRestored =
    async function savedSelectionNotRestored(): Promise<void> {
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
    },
  gappedBulkBar = async function gappedBulkBar(): Promise<void> {
    renderTable();
    const user = userEvent.setup();
    await screen.findByText("AAAA");

    await selectRows(user, ["AAAA", "CCCC"]);
    expectGappedBulkBar();
    expectBulkDeleteAndClearControls();
  },
  footerSummary = async function footerSummary(): Promise<void> {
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
  },
  deleteSelected = async function deleteSelected(): Promise<void> {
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
  },
  clearSelected = async function clearSelected(): Promise<void> {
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
  },
  pressingKeepsSelection =
    async function pressingKeepsSelection(): Promise<void> {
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
    },
  barLeavesLastRow = async function barLeavesLastRow(): Promise<void> {
    const { container } = renderTable(),
      user = userEvent.setup();
    await screen.findByText("AAAA");

    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));

    expect(
      screen.getByRole("region", { name: "Selection actions" }),
    ).toBeInTheDocument();
    expect(rowFor(container, "CCCC")).toBeInTheDocument();
    expect(rowFor(container, "CCCC")).toHaveTextContent("CCCC");
  },
  registerBulkBarCoreTests = function registerBulkBarCoreTests(): void {
    test("is absent until a row is selected", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, absentUntilSelected);
    });

    test("a saved selection is not restored on a reload", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, savedSelectionNotRestored);
    });

    test("shows the count, keeps gapped moves disabled, and puts Delete before the clear icon", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, gappedBulkBar);
    });
  },
  registerBulkBarActionTests = function registerBulkBarActionTests(): void {
    test("reports the selected count in the footer summary, not above the table", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, footerSummary);
    });

    test("delete asks for confirmation and deletes every selected note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, deleteSelected);
    });

    test("clear empties the selection and removes the bar", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, clearSelected);
    });
  },
  registerBulkBarDocumentTests = function registerBulkBarDocumentTests(): void {
    test("pressing `b` keeps the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pressingKeepsSelection);
    });

    test("the bar leaves the last row in the document", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, barLeavesLastRow);
    });
  };

describe("notes table bulk bar", () => {
  registerBulkBarCoreTests();
  registerBulkBarActionTests();
  registerBulkBarDocumentTests();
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
