import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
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

const { actionsButtonFor, rowCheckbox } = coreSupportModule,
  {
    currentHash,
    findRow,
    notePayload,
    renderTable,
    rowWithText,
    setupTable,
    setupTest,
  } = tableSupportModule,
  { deleteDialogFromActions } = selectionSupportModule,
  enterFocusedRowOpens = async function enterFocusedRowOpens(): Promise<void> {
    renderTable();
    const user = userEvent.setup();
    {
      const row = await findRow();

      row.focus();

      expect(row).toHaveFocus();
    }

    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });
  },
  spaceFocusedRowToggles =
    async function spaceFocusedRowToggles(): Promise<void> {
      const user = setupTable(),
        row = await findRow(),
        checkbox = rowCheckbox();

      row.focus();

      expect(row).toHaveFocus();

      await user.keyboard(" ");

      expect(checkbox).toBeChecked();
      expect(currentHash()).not.toContain("slideshow");

      await user.keyboard(" ");

      expect(checkbox).not.toBeChecked();
      expect(currentHash()).not.toContain("slideshow");
    },
  spaceDenominationLinkToggles =
    async function spaceDenominationLinkToggles(): Promise<void> {
      const user = setupTable(),
        row = await findRow(),
        checkbox = rowCheckbox(),
        link = screen.getByRole("link", { name: "ZZTEST" });

      row.focus();
      link.focus();

      expect(link).toHaveFocus();

      // Space's browser default scrolls the table when focus is on a link.
      expect(fireEvent.keyDown(link, { key: " " })).toBe(false);
      expect(checkbox).toBeChecked();
      expect(currentHash()).not.toContain("slideshow");

      await user.keyboard(" ");

      expect(checkbox).not.toBeChecked();
    },
  spaceActionsButtonToggles =
    async function spaceActionsButtonToggles(): Promise<void> {
      const user = setupTable(),
        row = await findRow(),
        checkbox = rowCheckbox(),
        actionsButton = actionsButtonFor("ZZTEST");

      row.focus();
      actionsButton.focus();

      expect(actionsButton).toHaveFocus();

      await user.keyboard(" ");

      expect(checkbox).toBeChecked();
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();

      await user.keyboard(" ");

      expect(checkbox).not.toBeChecked();
    },
  downArrowFocusedRow = async function downArrowFocusedRow(): Promise<void> {
    const user = setupTable([notePayload(1, "AAAA"), notePayload(2, "BBBB")]),
      checkbox = await screen.findByRole("checkbox", {
        name: /select AAAA/i,
      }),
      secondRow = await rowWithText("BBBB");

    checkbox.focus();

    expect(checkbox).toHaveFocus();

    await user.keyboard("{ArrowDown}");

    await waitFor(() => {
      expect(secondRow).toHaveFocus();
    });
  },
  enterNestedActionButton =
    async function enterNestedActionButton(): Promise<void> {
      const user = setupTable(),
        row = await findRow(),
        actionsButton = actionsButtonFor("ZZTEST");

      row.focus();

      expect(row).toHaveFocus();

      actionsButton.focus();

      expect(actionsButton).toHaveFocus();

      await deleteDialogFromActions(user);

      expect(currentHash()).not.toContain("slideshow");
    },
  escapeControlAboveTableThenDownFocusesFirstRow =
    async function escapeControlAboveTableThenDownFocusesFirstRow(): Promise<void> {
      const user = setupTable([notePayload(1, "AAAA"), notePayload(2, "BBBB")]),
        firstRow = await rowWithText("AAAA"),
        columnsButton = screen.getByRole("button", { name: /Columns/ });

      columnsButton.focus();
      await user.keyboard("{Escape}");

      expect(columnsButton).not.toHaveFocus();

      await user.keyboard("{ArrowDown}");
      await waitFor(() => {
        expect(firstRow).toHaveFocus();
      });
    },
  spaceNestedCheckboxToggles =
    async function spaceNestedCheckboxToggles(): Promise<void> {
      const user = setupTable(),
        row = await findRow(),
        checkbox = rowCheckbox();

      row.focus();
      checkbox.focus();

      await user.keyboard(" ");

      expect(checkbox).toBeChecked();
      expect(currentHash()).not.toContain("slideshow");
    },
  registerNotesTableKeyboardA = function registerNotesTableKeyboardA(): void {
    test("enter on the focused row opens the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, enterFocusedRowOpens);
    });

    test("space on the focused row toggles its selection instead of opening the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, spaceFocusedRowToggles);
    });

    test("space on the denomination link toggles selection instead of scrolling", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, spaceDenominationLinkToggles);
    });
  },
  registerNotesTableKeyboardB = function registerNotesTableKeyboardB(): void {
    test("space on the actions button toggles selection instead of opening its menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, spaceActionsButtonToggles);
    });

    test("down arrow from a focused row checkbox moves focus to the next row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, downArrowFocusedRow);
    });

    test("enter on a nested action button runs its own action, not the row's", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, enterNestedActionButton);
    });
  },
  registerNotesTableKeyboardC = function registerNotesTableKeyboardC(): void {
    test("space on the nested checkbox toggles selection instead of opening the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, spaceNestedCheckboxToggles);
    });

    test("escape blurs a control above the table and down focuses the first row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        escapeControlAboveTableThenDownFocusesFirstRow,
      );
    });
  };

describe("notes table keyboard focus inside a row", () => {
  registerNotesTableKeyboardA();
  registerNotesTableKeyboardB();
  registerNotesTableKeyboardC();
});
