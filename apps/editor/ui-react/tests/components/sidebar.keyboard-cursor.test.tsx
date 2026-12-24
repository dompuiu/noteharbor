import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import sidebarAssertionsSupport from "./sidebar.assertions.support";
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

const { CATALOG_ROUTES, renderSidebar, setupTest } = sidebarSupport,
  { pressCursorKeyAndExpectDockOpen } = sidebarAssertionsSupport,
  openCursorScenario = async function openCursorScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(2));

    await user.keyboard("{b}");

    expect(
      screen
        .getByRole("link", { name: "Archive" })
        .classList.contains("sidebar-link--cursor"),
    ).toBe(true);
    expect(document.activeElement).toHaveTextContent("Archive");
  },
  slashScenario = async function slashScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    // `/` stays with the table filter; firing it must not open the rail.
    dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "/" }));

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
  },
  jkScenario = async function jkScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}"); // Default (first collection)
    await user.keyboard("{j}"); // Archive

    expect(document.activeElement).toHaveTextContent("Archive");

    await user.keyboard("{k}"); // Back to Default

    expect(document.activeElement).toHaveTextContent("Default");
  },
  homeEndScenario = async function homeEndScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    await user.keyboard("{End}");

    expect(document.activeElement).toHaveTextContent("New showcase");

    await user.keyboard("{Home}");

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );
  },
  enterScenario = async function enterScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}"); // Default
    await user.keyboard("{j}"); // Archive
    await user.keyboard("{Enter}");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      CATALOG_ROUTES.collection(2),
    );
  },
  escapeScenario = async function escapeScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");

    expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();

    await user.keyboard("{Escape}");

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    expect(document.activeElement).not.toBe(screen.getByRole("navigation"));
  },
  dockScenario = async function dockScenario(): Promise<void> {
    // The open class is React-owned, so it cannot flicker between key presses
    // The way `:has(:focus-visible)` can: the labels keep one steady computed
    // Style while navigating and never replay their entrance.
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    expect(container.querySelector(".sidebar-dock--open")).toBeNull();

    await pressCursorKeyAndExpectDockOpen(user, "{b}", container);
    await pressCursorKeyAndExpectDockOpen(user, "{ArrowDown}", container);
    await pressCursorKeyAndExpectDockOpen(user, "{ArrowDown}", container);

    await user.keyboard("{Escape}");

    expect(container.querySelector(".sidebar-dock--open")).toBeNull();
  },
  tabWrapScenario = async function tabWrapScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    await user.keyboard("{End}");

    expect(document.activeElement).toHaveTextContent("New showcase");

    await user.keyboard("{Tab}");

    // Tab stays in the rail and wraps, matching ArrowDown.
    expect(
      container.querySelector(".sidebar-link--cursor, .sidebar-pin--cursor"),
    ).not.toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );
  },
  registerOpenTests = function registerOpenTests(): void {
    test("`b` opens the rail on the active option", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, openCursorScenario);
    });

    test("`/` is left for the table filter, not the sidebar", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, slashScenario);
    });
  },
  registerMovementTests = function registerMovementTests(): void {
    test("j/k and arrows move the cursor between options", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, jkScenario);
    });

    test("the Home and End keys jump to the ends", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, homeEndScenario);
    });

    test("enter follows the focused option", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, enterScenario);
    });
  },
  registerDockTests = function registerDockTests(): void {
    test("escape clears the cursor and returns control to the page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, escapeScenario);
    });

    test("the dock holds the open class while the cursor is active", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dockScenario);
    });

    test("tab off the last option wraps to the first, like ArrowDown", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tabWrapScenario);
    });
  };

describe("sidebar keyboard cursor", () => {
  registerOpenTests();

  describe("cursor movement and escape", () => {
    registerMovementTests();
    registerDockTests();
  });
});
