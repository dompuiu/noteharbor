import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import sidebarAssertionsSupport from "./sidebar.assertions.support";
import sidebarDomSupport from "./sidebar.dom.support";
import sidebarSupport from "./sidebar.support";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      getCollections: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

const {
    CATALOG_ROUTES,
    makeCollection,
    renderSidebar,
    reorderCollections,
    setupTest,
  } = sidebarSupport,
  {
    pressBAndExpectSidebarCursor,
    pressKeyAndExpectActiveText,
    pressKeyAndExpectPinFocus,
  } = sidebarAssertionsSupport,
  { appendFocusedTextInput, appendTableShell, focusElement } =
    sidebarDomSupport,
  mockArchiveFirstOrder = function mockArchiveFirstOrder(): void {
    vi.mocked(reorderCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 2, name: "Archive" }),
        makeCollection({ id: 1, name: "Default" }),
      ],
    });
  },
  shiftTabWrapScenario = async function shiftTabWrapScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    await user.keyboard("{Home}");

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );

    await user.keyboard("{Shift>}{Tab}{/Shift}");

    expect(
      container.querySelector(".sidebar-link--cursor, .sidebar-pin--cursor"),
    ).not.toBeNull();
    expect(document.activeElement).toHaveTextContent("New showcase");
  },
  arrowsWalkScenario = async function arrowsWalkScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await pressKeyAndExpectActiveText(user, "{b}", "Default");
    await pressKeyAndExpectActiveText(user, "{ArrowUp}", "All notes");
    await pressKeyAndExpectPinFocus(user, "{ArrowUp}");
    await pressKeyAndExpectActiveText(user, "{ArrowUp}", "New showcase");
    await pressKeyAndExpectPinFocus(user, "{ArrowDown}");
  },
  shiftJumpUpScenario = async function shiftJumpUpScenario(): Promise<void> {
    const user = userEvent.setup();
    mockArchiveFirstOrder();
    await renderSidebar(CATALOG_ROUTES.collection(2));

    await user.keyboard("{b}"); // Archive
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

    await waitFor(() => {
      expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
    });
    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Archive" })).toHaveFocus();
    });
  },
  shiftTabFocusScenario =
    async function shiftTabFocusScenario(): Promise<void> {
      const user = userEvent.setup();
      mockArchiveFirstOrder();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      // No "b": native Tab focus on the row is enough for the accelerator.
      screen.getByRole("link", { name: "Default" }).focus();
      await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

      await waitFor(() => {
        expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
      });
      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Default" })).toHaveFocus();
      });
    },
  unavailableReorderScenario =
    async function unavailableReorderScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.keyboard("{b}"); // Default
      await user.keyboard("{ArrowUp}"); // All notes

      expect(document.activeElement).toHaveTextContent("All notes");

      await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

      expect(reorderCollections).not.toHaveBeenCalled();
      expect(document.activeElement).toHaveTextContent("All notes");
    },
  nativeTabScenario = async function nativeTabScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    // No "b": a plain Tab through the rail must not be captured or wrap.
    // All notes has no move buttons, so the next stop is the Default link.
    screen.getByRole("link", { name: "All notes" }).focus();
    await user.keyboard("{Tab}");

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    expect(document.activeElement).toHaveTextContent("Default");
  },
  outsideControlScenario =
    async function outsideControlScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // "b" is global: a focused button does not own the letter.
        outside = document.createElement("button");
      document.body.append(outside);
      outside.focus();
      await user.keyboard("{b}");

      expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();
      expect(document.activeElement).toHaveTextContent("Default");

      outside.remove();
    },
  tableRowFocusScenario =
    async function tableRowFocusScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // The notes table's rows are focusable <tr>s inside the table shell.
        shell = appendTableShell(
          '<table><tbody><tr class="table-row-link" tabindex="0"></tr></tbody></table>',
        );

      focusElement(shell, "tr");
      await pressBAndExpectSidebarCursor(user, container);
      shell.remove();
    },
  tableControlScenario = async function tableControlScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      // The selection actions bar and a row's own actions button are focusable
      // Controls, but "b" is still global and reaches the rail.
      shell = appendTableShell(
        '<table><tbody><tr class="table-row-link" tabindex="0"><td><button type="button">Actions</button></td></tr></tbody></table>',
      );

    focusElement(shell, "button");
    await pressBAndExpectSidebarCursor(user, container);
    shell.remove();
  },
  textFieldScenario = async function textFieldScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      // A text field needs the letter for typing, so it keeps "b" even though
      // The shortcut is otherwise global.
      field = appendFocusedTextInput();

    await user.keyboard("{b}");

    expect(field).toHaveValue("b");
    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();

    field.remove();
  },
  registerWrapTests = function registerWrapTests(): void {
    test("shift+Tab off the first option wraps to the last, like ArrowUp", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftTabWrapScenario);
    });

    test("arrows walk every stop in DOM order and wrap off the ends", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, arrowsWalkScenario);
    });

    test("shift+↑/↓ jumps the focused row to either end of its group", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftJumpUpScenario);
    });
  },
  registerFocusTests = function registerFocusTests(): void {
    test("shift+↑/↓ works from a row focused with Tab", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftTabFocusScenario);
    });

    test("shift+↑/↓ does nothing on a row that cannot reorder", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, unavailableReorderScenario);
    });

    test("tab keeps its native order until the cursor is active", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, nativeTabScenario);
    });
  },
  registerGlobalTests = function registerGlobalTests(): void {
    test("`b` opens the rail from any focusable control", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, outsideControlScenario);
    });

    test("`b` opens the rail while a table row has focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tableRowFocusScenario);
    });
  },
  registerFieldTests = function registerFieldTests(): void {
    test("`b` opens the rail from a control inside a table row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tableControlScenario);
    });

    test("`b` does nothing while a text field has focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, textFieldScenario);
    });
  };

describe("sidebar keyboard cursor", () => {
  registerWrapTests();
  registerFocusTests();
  registerGlobalTests();
  registerFieldTests();
});
