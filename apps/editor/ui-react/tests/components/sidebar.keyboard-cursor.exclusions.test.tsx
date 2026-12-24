import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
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

const { CATALOG_ROUTES, renderSidebar, renderSidebarWithUser, setupTest } =
    sidebarSupport,
  {
    expectEscapeReturnsFocusToOrigin,
    pressBAndExpectSidebarClosed,
    pressBAndExpectSidebarCursor,
  } = sidebarAssertionsSupport,
  { appendFocusedControl, appendTableShell, focusElement } = sidebarDomSupport,
  dialogScenario = async function dialogScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      // Dialogs own their keys until dismissed.
      { button, root } = appendFocusedControl({
        html: "<button type='button'>Confirm</button>",
        role: "dialog",
        tag: "div",
      });

    await pressBAndExpectSidebarClosed(user, container, button);
    root.remove();
  },
  alertDialogScenario = async function alertDialogScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      { button, root } = appendFocusedControl({
        html: "<button type='button'>Cancel</button>",
        role: "alertdialog",
        tag: "div",
      });

    await pressBAndExpectSidebarClosed(user, container, button);
    root.remove();
  },
  editorOverlayScenario =
    async function editorOverlayScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // The Note editor is a full-screen overlay, not a role="dialog", but
        // It owns its keys until closed.
        { button, root } = appendFocusedControl({
          elementClass: "edit-note-overlay",
          html: "<button type='button'>Save</button>",
          tag: "section",
        });

      await pressBAndExpectSidebarClosed(user, container, button);
      root.remove();
    },
  slideshowScenario = async function slideshowScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      { button, root } = appendFocusedControl({
        elementClass: "slideshow-screen--overlay",
        html: "<button type='button'>Close</button>",
        tag: "div",
      });

    await pressBAndExpectSidebarClosed(user, container, button);
    root.remove();
  },
  checkboxScenario = async function checkboxScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      // A checkbox holds no text, so it keeps the global shortcut too.
      checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    document.body.append(checkbox);
    checkbox.focus();
    await user.keyboard("{b}");

    expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();
    expect(document.activeElement).toHaveTextContent("Default");

    checkbox.remove();
  },
  tableCheckboxScenario =
    async function tableCheckboxScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // A row checkbox holds no text, so "b" must still open the rail even
        // Though the control sits inside the table.
        shell = appendTableShell(
          '<table><tbody><tr class="table-row-link"><td><input type="checkbox" aria-label="Select note"></td></tr></tbody></table>',
        );

      focusElement(shell, "input");
      await pressBAndExpectSidebarCursor(user, container);
      shell.remove();
    },
  tableAnchorScenario = async function tableAnchorScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      // Pressing Escape on a focused row parks focus on an inert anchor inside
      // The table shell. Visually nothing is focused, so "b" must still open
      // The rail exactly as it does on a fresh page load.
      shell = appendTableShell(
        '<span class="table-focus-anchor" tabindex="-1"></span>',
      );

    focusElement(shell, ".table-focus-anchor");
    await pressBAndExpectSidebarCursor(user, container);
    shell.remove();
  },
  escapeOffRailScenario =
    async function escapeOffRailScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.keyboard("{b}");
      await user.keyboard("{Escape}");

      expect(document.activeElement).not.toBe(
        screen.getByRole("navigation", { name: "Sections" }),
      );
      expect(
        screen
          .getByRole("link", { name: "Default" })
          .classList.contains("sidebar-link--cursor"),
      ).toBe(false);
    },
  escapeOriginScenario = async function escapeOriginScenario(): Promise<void> {
    const { user } = await renderSidebarWithUser();

    await expectEscapeReturnsFocusToOrigin(user);
  },
  escapePageScenario = async function escapePageScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.importExport);

    await user.keyboard("{b}");

    expect(document.activeElement).toHaveTextContent("Import / Export");

    await user.keyboard("{Escape}");

    expect(document.activeElement).toBe(screen.getByTestId("page-anchor"));
  },
  registerOverlayTests = function registerOverlayTests(): void {
    test("`b` does nothing while a dialog has focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dialogScenario);
    });

    test("`b` does nothing while an alert dialog has focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, alertDialogScenario);
    });

    test("`b` does nothing inside the note editor overlay", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, editorOverlayScenario);
    });
  },
  registerShortcutTests = function registerShortcutTests(): void {
    test("`b` does nothing inside the note slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, slideshowScenario);
    });

    test("`b` opens the rail from a checkbox outside a table", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, checkboxScenario);
    });

    test("`b` opens the rail when a table row checkbox has focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tableCheckboxScenario);
    });
  },
  registerTableAnchorTests = function registerTableAnchorTests(): void {
    test("`b` opens the rail when focus rests on the table's empty-row anchor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tableAnchorScenario);
    });

    test("escape returns focus off the rail, not onto a hidden link", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, escapeOffRailScenario);
    });
  },
  registerEscapeTests = function registerEscapeTests(): void {
    test("escape returns focus to the control that opened the rail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, escapeOriginScenario);
    });

    test("escape hands focus to the page content", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, escapePageScenario);
    });
  };

describe("sidebar keyboard cursor", () => {
  registerOverlayTests();
  registerShortcutTests();
  registerTableAnchorTests();
  registerEscapeTests();
});
