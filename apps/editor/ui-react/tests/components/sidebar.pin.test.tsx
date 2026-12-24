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

const {
    CATALOG_ROUTES,
    REORDERABLE_ROW_COUNT,
    renderSidebar,
    setupTest,
    sidebarPinStorageKey,
  } = sidebarSupport,
  {
    expectReloadedSidebarPinned,
    expectSidebarPinState,
    expectSidebarPinnedState,
    pressEnterToPin,
    pressEnterToUnpin,
    pressKeyAndExpectPinFocus,
    toggleSidebarPin,
  } = sidebarAssertionsSupport,
  pinReloadScenario = async function pinReloadScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container, unmount } = await renderSidebar(
        CATALOG_ROUTES.collection(1),
      );

    expectSidebarPinnedState(container, false);
    expectSidebarPinState("false");

    await toggleSidebarPin(user);

    expectSidebarPinState("true");
    expectSidebarPinnedState(container, true);

    expect(localStorage.getItem(sidebarPinStorageKey)).toBe("true");

    unmount();
    await expectReloadedSidebarPinned();
  },
  unpinScenario = async function unpinScenario(): Promise<void> {
    const user = userEvent.setup();
    localStorage.setItem(sidebarPinStorageKey, "true");
    {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(screen.getByRole("button", { name: "Pin sidebar" }));

      expect(container.querySelector(".sidebar-dock--pinned")).toBeNull();
    }

    expect(localStorage.getItem(sidebarPinStorageKey)).toBe("false");
  },
  restoreFocusScenario = async function restoreFocusScenario(): Promise<void> {
    localStorage.setItem(sidebarPinStorageKey, "true");
    await renderSidebar(CATALOG_ROUTES.collection(1));

    expect(
      screen.getByRole("button", { name: "Pin sidebar" }),
    ).not.toHaveFocus();
  },
  pinKeyboardScenario = async function pinKeyboardScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    await pressKeyAndExpectPinFocus(user, "{Home}");

    expect(
      document.activeElement?.classList.contains("sidebar-pin--cursor"),
    ).toBe(true);

    await pressEnterToPin(user, container);
    await pressEnterToUnpin(user, container);
  },
  pinnedRailScenario = async function pinnedRailScenario(): Promise<void> {
    localStorage.setItem(sidebarPinStorageKey, "true");
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    expect(container.querySelector(".sidebar-dock--pinned")).not.toBeNull();
    expect(
      screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
    ).not.toBeNull();
    expect(document.querySelectorAll(".sidebar-ic--grip")).toHaveLength(
      REORDERABLE_ROW_COUNT,
    );
  },
  registerPinStateTests = function registerPinStateTests(): void {
    test("pins the rail open and remembers it across reloads", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pinReloadScenario);
    });

    test("unpinning returns the rail to hover and focus expansion", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, unpinScenario);
    });

    test("restoring the pin does not move keyboard focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, restoreFocusScenario);
    });
  },
  registerPinCursorTests = function registerPinCursorTests(): void {
    test("the pin is a keyboard cursor stop that toggles on Enter", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pinKeyboardScenario);
    });

    test("a pinned rail shows saved rows and their grips without hover", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pinnedRailScenario);
    });
  };

describe("sidebar pin", () => {
  registerPinStateTests();
  registerPinCursorTests();
});
