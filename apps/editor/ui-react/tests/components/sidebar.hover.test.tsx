/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, vitest/max-expects -- Sidebar hover scenarios share fixtures and group focus probes. */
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
        dock = requireDock(container),
        pageAnchor = screen.getByTestId("page-anchor");

      pageAnchor.focus();
      fireEvent.mouseEnter(dock);

      expect(document.activeElement).toHaveTextContent("Default");
      expect(dock).not.toHaveClass("sidebar-dock--open");
      expect(dock).not.toHaveClass("sidebar-dock--hover-closed");

      await user.keyboard("{Escape}");

      expect(dock).toHaveClass("sidebar-dock--hover-closed");
      expect(document.activeElement).toBe(pageAnchor);

      fireEvent.mouseLeave(dock);
      fireEvent.mouseEnter(dock);

      expect(dock).not.toHaveClass("sidebar-dock--hover-closed");
      expect(document.activeElement).toHaveTextContent("Default");
    },
  hoverRingSuppressedScenario =
    async function hoverRingSuppressedScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        dock = requireDock(container);

      screen.getByTestId("page-anchor").focus();
      fireEvent.mouseEnter(dock);

      expect(document.activeElement).toHaveTextContent("Default");
      expect(dock).toHaveClass("sidebar-dock--hover-focus");

      await user.keyboard("{ArrowDown}");

      expect(document.activeElement).toHaveTextContent("Archive");
      expect(dock).not.toHaveClass("sidebar-dock--hover-focus");
    },
  hoverArrowScenario = async function hoverArrowScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      dock = requireDock(container);

    screen.getByTestId("page-anchor").focus();
    fireEvent.mouseEnter(dock);

    expect(document.activeElement).toHaveTextContent("Default");
    expect(dock).not.toHaveClass("sidebar-dock--open");

    await user.keyboard("{ArrowDown}");

    expect(document.activeElement).toHaveTextContent("Archive");
    expect(dock).toHaveClass("sidebar-dock--open");
  },
  hoverTabScenario = async function hoverTabScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      dock = requireDock(container);

    screen.getByTestId("page-anchor").focus();
    fireEvent.mouseEnter(dock);

    expect(document.activeElement).toHaveTextContent("Default");
    expect(dock).not.toHaveClass("sidebar-dock--open");

    await user.keyboard("{Tab}");

    expect(document.activeElement?.closest("#app-sidebar")).not.toBeNull();
  },
  mouseLeaveClosesFocusedScenario =
    async function mouseLeaveClosesFocusedScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        dock = requireDock(container),
        origin = document.createElement("button");
      origin.textContent = "Row";
      document.body.append(origin);
      origin.focus();

      await user.keyboard("{b}");
      fireEvent.mouseEnter(dock);
      fireEvent.mouseLeave(dock);

      expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
      expect(dock).not.toHaveClass("sidebar-dock--open");
      expect(document.activeElement).toBe(origin);

      origin.remove();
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

  test("hover focus hides its ring until a key is pressed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, hoverRingSuppressedScenario);
  });

  test("hovering the rail focuses its active option", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, hoverArrowScenario);
  });

  test("tab moves within the hover-focused rail", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, hoverTabScenario);
  });

  test("leaving the rail with the pointer closes it and focuses the page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, mouseLeaveClosesFocusedScenario);
  });

  test("hover entry leaves text fields alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, hoverEntryIgnoresFieldScenario);
  });
});
