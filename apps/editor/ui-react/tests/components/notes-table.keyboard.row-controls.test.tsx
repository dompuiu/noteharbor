import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import coreSupportModule from "./notes-table.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import selectionSupportModule from "./notes-table.keyboard.selection.support";
import tableSupportModule from "./notes-table.keyboard.table.support";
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
    await import("./notes-table.keyboard.virtualizer");
  return virtualizerModule;
});

const { actionsButtonFor, focusRowCheckbox, rowCheckbox } = coreSupportModule,
  {
    currentHash,
    findRow,
    renderTable,
    setupTableView,
    setupTest,
    setupThreeNotes,
  } = tableSupportModule,
  { openRowActionsMenu } = selectionSupportModule,
  expectEscapeReturnsFocusToAnchor =
    async function expectEscapeReturnsFocusToAnchor(
      user: ReturnType<typeof setupTableView>["user"],
      container: LockedHTMLElement,
      row: LockedHTMLElement,
    ): Promise<void> {
      await user.keyboard("{Escape}");

      expect(container.querySelector(".table-focus-anchor")).toHaveFocus();

      await waitFor(() => {
        expect(row).not.toHaveClass("table-row-link--active");
      });
    },
  escapeRowCheckboxDrops =
    async function escapeRowCheckboxDrops(): Promise<void> {
      const { user, view } = setupTableView(),
        row = await findRow(),
        checkbox = rowCheckbox();

      checkbox.focus();

      expect(checkbox).toHaveFocus();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await expectEscapeReturnsFocusToAnchor(user, view.container, row);
    },
  escapeDenominationLinkDrops =
    async function escapeDenominationLinkDrops(): Promise<void> {
      const { user, view } = setupTableView(),
        row = await findRow(),
        link = screen.getByRole("link", { name: "ZZTEST" });

      link.focus();

      expect(link).toHaveFocus();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await expectEscapeReturnsFocusToAnchor(user, view.container, row);
    },
  escapeActionsButtonDrops =
    async function escapeActionsButtonDrops(): Promise<void> {
      const { user, view } = setupTableView(),
        row = await findRow(),
        actionsButton = actionsButtonFor("ZZTEST");

      actionsButton.focus();

      expect(actionsButton).toHaveFocus();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await expectEscapeReturnsFocusToAnchor(user, view.container, row);

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    },
  escapeClosesOpenActions =
    async function escapeClosesOpenActions(): Promise<void> {
      const { user, view } = setupTableView(),
        row = await findRow(),
        actionsButton = actionsButtonFor("ZZTEST");

      await openRowActionsMenu(user, actionsButton, "Actions for ZZTEST");
      await user.keyboard("{Escape}");

      expect(actionsButton).toHaveFocus();
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await expectEscapeReturnsFocusToAnchor(user, view.container, row);
    },
  focusesSearchFieldBody =
    async function focusesSearchFieldBody(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await focusRowCheckbox();

      await user.keyboard("/");

      expect(
        screen.getByRole("searchbox", { name: "Filter Catalog" }),
      ).toHaveFocus();
    },
  focusesSearchField = async function focusesSearchField(): Promise<void> {
    await runWithSetupModule(setupThreeNotes, focusesSearchFieldBody);
  },
  oOpensFocusedRowBody = async function oOpensFocusedRowBody(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await focusRowCheckbox();

    await user.keyboard("o");

    await expect(
      screen.findByRole("menu", { name: "Actions for BBBB" }),
    ).resolves.toBeInTheDocument();
  },
  oOpensFocusedRow = async function oOpensFocusedRow(): Promise<void> {
    await runWithSetupModule(setupThreeNotes, oOpensFocusedRowBody);
  },
  opensKeyboardShortcutHelpBody =
    async function opensKeyboardShortcutHelpBody(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await focusRowCheckbox();

      await user.keyboard("?");

      await expect(
        screen.findByRole("dialog", { name: "Keyboard shortcuts" }),
      ).resolves.toBeInTheDocument();
    },
  opensKeyboardShortcutHelp =
    async function opensKeyboardShortcutHelp(): Promise<void> {
      await runWithSetupModule(setupThreeNotes, opensKeyboardShortcutHelpBody);
    },
  enterOpensFocusedNoteBody =
    async function enterOpensFocusedNoteBody(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await focusRowCheckbox();

      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });
    },
  enterOpensFocusedNote =
    async function enterOpensFocusedNote(): Promise<void> {
      await runWithSetupModule(setupThreeNotes, enterOpensFocusedNoteBody);
    },
  registerTableShortcutsWhileA = function registerTableShortcutsWhileA(): void {
    test("/ focuses the search field", async () => {
      expect.hasAssertions();

      await focusesSearchField();
    });

    test("o opens the focused row's actions menu", async () => {
      expect.hasAssertions();

      await oOpensFocusedRow();
    });

    test("? opens the keyboard shortcut help", async () => {
      expect.hasAssertions();

      await opensKeyboardShortcutHelp();
    });
  },
  registerTableShortcutsWhileB = function registerTableShortcutsWhileB(): void {
    test("enter opens the focused note", async () => {
      expect.hasAssertions();

      await enterOpensFocusedNote();
    });
  };

describe("notes table keyboard focus inside a row", () => {
  test("escape on the row checkbox drops the row cursor to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, escapeRowCheckboxDrops);
  });

  test("escape on the denomination link drops the row cursor to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, escapeDenominationLinkDrops);
  });

  test("escape on the actions button drops the row cursor to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, escapeActionsButtonDrops);
  });
});

describe("notes table keyboard actions menu escape", () => {
  test("escape closes an open actions menu before dropping the row cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, escapeClosesOpenActions);
  });
});

describe("table shortcuts while a row checkbox has focus", () => {
  registerTableShortcutsWhileA();
  registerTableShortcutsWhileB();
});
