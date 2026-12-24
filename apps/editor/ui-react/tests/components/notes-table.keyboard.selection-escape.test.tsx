import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import coreSupportModule from "./notes-table.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import selectionSupportModule from "./notes-table.keyboard.selection.support";
import shortcutsSupportModule from "./notes-table.keyboard.shortcuts.support";
import tableSupportModule from "./notes-table.keyboard.table.support";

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

const { checkboxFor, clickRowCheckbox, requireElement, selectionBarRegion } =
    coreSupportModule,
  { rowWithText, setupTableView, setupThreeNotes, threeNotes } =
    tableSupportModule,
  {
    expectSelectionClearedFromAnchor,
    selectByMouseAndFocusBarButton,
    verifyEscapeClearsSelectionKeepsCursor,
    verifyMouseSelectionEscape,
    verifyMouseSelectionShowsBar,
    verifySpaceSelectsFocusedRow,
  } = selectionSupportModule,
  { clickHeadingAndExpectBodyFocus, focusControlAndPressEscape } =
    shortcutsSupportModule,
  escapeSelectedRowClearsBody =
    async function escapeSelectedRowClearsBody(): Promise<void> {
      const { user, view } = setupTableView(),
        row = await rowWithText("AAAA");

      await verifySpaceSelectsFocusedRow(user, row, "AAAA");
      await verifyEscapeClearsSelectionKeepsCursor(user, row, "AAAA");
      await user.keyboard("{Escape}");

      expect(view.container.querySelector(".table-focus-anchor")).toHaveFocus();

      await waitFor(() => {
        expect(row).not.toHaveClass("table-row-link--active");
      });
    },
  focusTableAnchor = function focusTableAnchor(
    container: LockedHTMLElement,
  ): HTMLElement {
    const anchor = requireElement(
      container.querySelector<HTMLElement>(".table-focus-anchor"),
      "table focus anchor",
    );
    act(() => {
      anchor.focus();
    });
    return anchor;
  },
  pressEscapeFromColumnsButton = async function pressEscapeFromColumnsButton(
    user: ReturnType<typeof setupTableView>["user"],
  ): Promise<HTMLElement> {
    const columnsButton = await screen.findByRole("button", {
      name: /Columns/,
    });
    await focusControlAndPressEscape(user, columnsButton);
    return columnsButton;
  },
  escapeSelectedRowClears =
    async function escapeSelectedRowClears(): Promise<void> {
      await runWithSetupModule(setupThreeNotes, escapeSelectedRowClearsBody);
    },
  mouseOnlySelectionDropsBody =
    async function mouseOnlySelectionDropsBody(): Promise<void> {
      const { user, view } = setupTableView(),
        rowA = await rowWithText("AAAA"),
        rowB = await rowWithText("BBBB");

      await verifyMouseSelectionShowsBar({ rowA, rowB, user });
      await verifyMouseSelectionEscape({
        container: view.container,
        rowA,
        rowB,
        user,
      });

      await user.keyboard("{ArrowDown}");

      expect(rowB).toHaveFocus();
      expect(rowB).toHaveClass("table-row-link--active");
      expect(rowA).not.toHaveClass("table-row-link--active");
    },
  mouseOnlySelectionDrops =
    async function mouseOnlySelectionDrops(): Promise<void> {
      await runWithSetupModule(setupThreeNotes, mouseOnlySelectionDropsBody);
    },
  escapeBarAfterMouseBody =
    async function escapeBarAfterMouseBody(): Promise<void> {
      const { user, view } = setupTableView(),
        rowB = await rowWithText("BBBB");

      await selectByMouseAndFocusBarButton(
        user,
        ["AAAA", "BBBB"],
        "Move 2 selected notes down",
      );
      await user.keyboard("{Escape}");

      expect(selectionBarRegion()).not.toBeInTheDocument();
      expect(view.container.querySelector(".table-focus-anchor")).toHaveFocus();
      expect(rowB).not.toHaveClass("table-row-link--active");

      await user.keyboard("{ArrowDown}");

      expect(rowB).toHaveFocus();
      expect(rowB).toHaveClass("table-row-link--active");
    },
  escapeBarAfterMouse = async function escapeBarAfterMouse(): Promise<void> {
    await runWithSetupModule(setupThreeNotes, escapeBarAfterMouseBody);
  },
  escapeTableAnchorClearsBody =
    async function escapeTableAnchorClearsBody(): Promise<void> {
      const { user, view } = setupTableView(threeNotes);

      await clickRowCheckbox(user, "AAAA");

      expect(selectionBarRegion()).toBeInTheDocument();

      {
        const anchor = focusTableAnchor(view.container);
        await user.keyboard("{Escape}");

        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(checkboxFor("AAAA")).not.toBeChecked();
        expect(anchor).toHaveFocus();
      }
    },
  escapeTableAnchorClears =
    async function escapeTableAnchorClears(): Promise<void> {
      await runWithSetupModule(setupThreeNotes, escapeTableAnchorClearsBody);
    },
  escapeAfterClickingAboveBody =
    async function escapeAfterClickingAboveBody(): Promise<void> {
      const { user, view } = setupTableView(),
        row = await rowWithText("AAAA");

      await clickRowCheckbox(user, "AAAA");

      expect(selectionBarRegion()).toBeInTheDocument();

      await clickHeadingAndExpectBodyFocus(user, "Test");
      await user.keyboard("{Escape}");

      expectSelectionClearedFromAnchor(view.container);

      await user.keyboard("{ArrowDown}");

      expect(row).toHaveFocus();
      expect(row).toHaveClass("table-row-link--active");
    },
  escapeAfterClickingAbove =
    async function escapeAfterClickingAbove(): Promise<void> {
      await runWithSetupModule(setupThreeNotes, escapeAfterClickingAboveBody);
    },
  escapeControlAboveTableBody =
    async function escapeControlAboveTableBody(): Promise<void> {
      const { user, view } = setupTableView();

      await clickRowCheckbox(user, "AAAA");

      expect(selectionBarRegion()).toBeInTheDocument();

      {
        const columnsButton = await pressEscapeFromColumnsButton(user);

        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(checkboxFor("AAAA")).not.toBeChecked();
        expect(columnsButton).toHaveFocus();
        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).not.toHaveFocus();
      }
    },
  escapeControlAboveTable =
    async function escapeControlAboveTable(): Promise<void> {
      await runWithSetupModule(setupThreeNotes, escapeControlAboveTableBody);
    },
  registerEscapeClearsSelectionA =
    function registerEscapeClearsSelectionA(): void {
      test("escape on a selected row clears the selection and keeps the cursor", async () => {
        expect.hasAssertions();

        await escapeSelectedRowClears();
      });

      test("a mouse-only selection drops focus on Escape and the next Down repaints the last row", async () => {
        expect.hasAssertions();

        await mouseOnlySelectionDrops();
      });

      test("escape in the bar after a mouse-only selection resumes on the last row", async () => {
        expect.hasAssertions();

        await escapeBarAfterMouse();
      });
    },
  registerEscapeClearsSelectionB =
    function registerEscapeClearsSelectionB(): void {
      test("escape on the table anchor clears the selection", async () => {
        expect.hasAssertions();

        await escapeTableAnchorClears();
      });

      test("escape after clicking above the table clears the selection", async () => {
        expect.hasAssertions();

        await escapeAfterClickingAbove();
      });

      test("escape from a control above the table clears the selection", async () => {
        expect.hasAssertions();

        await escapeControlAboveTable();
      });
    };

describe("escape clears the selection before the row cursor", () => {
  registerEscapeClearsSelectionA();
  registerEscapeClearsSelectionB();
});
