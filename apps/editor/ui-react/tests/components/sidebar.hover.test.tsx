/* oxlint-disable eslint/max-lines-per-function, eslint/no-magic-numbers, eslint/one-var -- Sidebar hover scenarios share fixtures and group focus probes. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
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

const { CATALOG_ROUTES, renderSidebar, requireHtmlElement, setupTest } =
    sidebarSupport,
  { appendFocusedTextInput } = sidebarDomSupport,
  requireDock = function requireDock(
    container: LockedHTMLElement,
  ): HTMLElement {
    return requireHtmlElement(container.querySelector(".sidebar-dock"));
  },
  hoverFocusLostClosesScenario =
    async function hoverFocusLostClosesScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        dock = requireDock(container);

      fireEvent.mouseEnter(dock);
      screen.getByRole("link", { name: "Default" }).focus();
      await user.keyboard("{Escape}");

      expect(dock).toHaveClass("sidebar-dock--hover-closed");
      expect(document.activeElement).toBe(screen.getByTestId("page-anchor"));

      fireEvent.mouseLeave(dock);
      fireEvent.mouseEnter(dock);

      expect(dock).not.toHaveClass("sidebar-dock--hover-closed");
    },
  hoverEntryScenario = async function hoverEntryScenario(
    key: string,
  ): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      dock = requireDock(container);

    fireEvent.mouseEnter(dock);
    screen.getByTestId("page-anchor").focus();
    await user.keyboard(key);

    expect(document.activeElement).toHaveTextContent("Default");
    expect(dock).toHaveClass("sidebar-dock--open");
  },
  hoverEntryIgnoresFieldScenario =
    async function hoverEntryIgnoresFieldScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        dock = requireDock(container),
        field = appendFocusedTextInput();

      fireEvent.mouseEnter(dock);
      await user.keyboard("{ArrowDown}");

      expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
      expect(document.activeElement).toBe(field);

      field.remove();
    };

describe("sidebar hover and focus", () => {
  test("focus leaving a hovered rail closes it until the pointer re-enters", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, hoverFocusLostClosesScenario);
  });

  test("an arrow enters a hovered rail from the page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await hoverEntryScenario("{ArrowDown}");
    });
  });

  test("tab enters a hovered rail from the page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await hoverEntryScenario("{Tab}");
    });
  });

  test("hover entry leaves text fields alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, hoverEntryIgnoresFieldScenario);
  });
});
