/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, vitest/max-expects -- Sidebar keyboard scenarios share the route shell, await user events sequentially, and group focus probes. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import sidebarDomSupport from "./components/sidebar.dom.support";
import sidebarSupport from "./components/sidebar.support";
import solidHarness from "./support/solid-harness";
import userEvent from "@testing-library/user-event";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

const { createShowcase, reorderCollections } = apiModule,
  { makeShowcase } = fixturesModule,
  { CATALOG_ROUTES, getCollections, makeCollection, renderSidebar, setupTest } =
    sidebarSupport,
  {
    appendFocusedControl,
    appendFocusedTextInput,
    appendTableShell,
    focusElement,
  } = sidebarDomSupport,
  { flushStagedWrites } = solidHarness,
  cursorLink = function cursorLink(): HTMLElement | null {
    return document.querySelector(".sidebar-link--cursor");
  },
  requireDock = function requireDock(): HTMLElement {
    const navigation = screen.getByRole("navigation", { name: "Sections" }),
      dock = navigation.parentElement;
    if (!dock) {
      throw new Error("Sidebar dock is missing.");
    }
    return dock;
  },
  keyboardScenario = async function keyboardScenario(
    keys: readonly string[],
  ): Promise<void> {
    const user = userEvent.setup();
    for (const key of keys) {
      await user.keyboard(key);
      flushStagedWrites();
    }
  },
  mockSwapCollections = function mockSwapCollections(): void {
    vi.mocked(reorderCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 2, name: "Archive" }),
        makeCollection({ id: 1, name: "Default" }),
      ],
    });
  },
  openCursorScenario = async function openCursorScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(2));

    await user.keyboard("{b}");
    flushStagedWrites();

    const archive = screen.getByRole("link", { name: "Archive" });

    expect(archive).toHaveClass("sidebar-link--cursor");
    expect(document.activeElement).toBe(archive);
    expect(requireDock()).toHaveClass("sidebar-dock--open");

    await user.keyboard("{Escape}");
    flushStagedWrites();

    expect(cursorLink()).toBeNull();
    expect(requireDock()).not.toHaveClass("sidebar-dock--open");
    expect(document.activeElement).not.toBe(
      screen.getByRole("navigation", { name: "Sections" }),
    );
  },
  movementScenario = async function movementScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    flushStagedWrites();

    expect(document.activeElement).toHaveTextContent("Default");

    await user.keyboard("{j}");
    flushStagedWrites();

    expect(document.activeElement).toHaveTextContent("Archive");

    await user.keyboard("{k}");
    flushStagedWrites();

    expect(document.activeElement).toHaveTextContent("Default");
  },
  homeEndScenario = async function homeEndScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    flushStagedWrites();
    await user.keyboard("{End}");
    flushStagedWrites();

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "New showcase" }),
    );

    await user.keyboard("{Home}");
    flushStagedWrites();

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );
  },
  arrowsWalkScenario = async function arrowsWalkScenario(): Promise<void> {
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await keyboardScenario(["{b}"]);

    expect(document.activeElement).toHaveTextContent("Default");

    await keyboardScenario(["{ArrowUp}"]);

    expect(document.activeElement).toHaveTextContent("All notes");

    await keyboardScenario(["{ArrowUp}"]);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );

    await keyboardScenario(["{ArrowUp}"]);

    expect(document.activeElement).toHaveTextContent("New showcase");

    await keyboardScenario(["{ArrowDown}"]);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );
  },
  enterScenario = async function enterScenario(): Promise<void> {
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await keyboardScenario(["{b}", "{j}", "{Enter}"]);

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      CATALOG_ROUTES.collection(2),
    );
  },
  actionEnterScenario = async function actionEnterScenario(): Promise<void> {
    vi.mocked(createShowcase).mockResolvedValue({
      showcase: makeShowcase({ id: 9, name: "Fresh" }),
    });
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await keyboardScenario(["{b}", "{End}", "{Enter}"]);

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/portfolio/showcases/9/view",
      );
    });
  },
  tabWrapScenario = async function tabWrapScenario(): Promise<void> {
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await keyboardScenario(["{b}", "{End}"]);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "New showcase" }),
    );

    await keyboardScenario(["{Tab}"]);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );

    await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

    expect(document.activeElement).toHaveTextContent("New showcase");
  },
  tabRowActionsScenario =
    async function tabRowActionsScenario(): Promise<void> {
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await keyboardScenario(["{b}", "{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      await keyboardScenario(["{Tab}"]);

      expect(document.activeElement).toHaveTextContent("Archive");

      await keyboardScenario(["{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Archive up" }),
      );

      await keyboardScenario(["{Tab}"]);

      expect(document.activeElement).toHaveTextContent("New collection");
    },
  tabBothRowActionsScenario =
    async function tabBothRowActionsScenario(): Promise<void> {
      vi.mocked(getCollections).mockResolvedValue({
        collections: [
          makeCollection({ id: 1, name: "Default", note_count: 2 }),
          makeCollection({ id: 2, name: "Archive", note_count: 0 }),
          makeCollection({ id: 3, name: "Third", note_count: 0 }),
        ],
      });
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await keyboardScenario(["{b}", "{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      await keyboardScenario(["{Tab}", "{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Archive up" }),
      );

      await keyboardScenario(["{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Archive down" }),
      );

      await keyboardScenario(["{Tab}"]);

      expect(document.activeElement).toHaveTextContent("Third");

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Archive down" }),
      );

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Archive up" }),
      );

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toHaveTextContent("Archive");

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toHaveTextContent("Default");
    },
  tabShowcaseActionsScenario =
    async function tabShowcaseActionsScenario(): Promise<void> {
      await renderSidebar("/portfolio/showcases/1/view");

      await keyboardScenario(["{b}", "{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Summer down" }),
      );

      await keyboardScenario(["{Tab}", "{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Vienna up" }),
      );

      await keyboardScenario(["{Tab}"]);

      expect(document.activeElement).toHaveTextContent("New showcase");
    },
  arrowFromRowActionsScenario =
    async function arrowFromRowActionsScenario(): Promise<void> {
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await keyboardScenario(["{b}", "{Tab}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      await keyboardScenario(["{ArrowDown}"]);

      expect(document.activeElement).toHaveTextContent("Archive");
      expect(reorderCollections).not.toHaveBeenCalled();

      await keyboardScenario(["{Tab}", "{ArrowUp}"]);

      expect(document.activeElement).toHaveTextContent("Default");
      expect(reorderCollections).not.toHaveBeenCalled();
    },
  shiftTabRowActionsScenario =
    async function shiftTabRowActionsScenario(): Promise<void> {
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await keyboardScenario(["{b}", "{j}", "{j}"]);

      expect(document.activeElement).toHaveTextContent("New collection");

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Archive up" }),
      );

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toHaveTextContent("Archive");

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      await keyboardScenario(["{Shift>}{Tab}{/Shift}"]);

      expect(document.activeElement).toHaveTextContent("Default");
    },
  enterRowActionScenario =
    async function enterRowActionScenario(): Promise<void> {
      mockSwapCollections();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await keyboardScenario(["{b}", "{Tab}", "{Enter}"]);

      await waitFor(() => {
        expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
      });
    },
  nativeTabScenario = async function nativeTabScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));
    screen.getByRole("link", { name: "All notes" }).focus();

    await keyboardScenario(["{Tab}"]);

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    expect(document.activeElement).toHaveTextContent("Default");
  },
  escapeOriginScenario = async function escapeOriginScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));
    const origin = document.createElement("button");
    origin.textContent = "Row";
    document.body.append(origin);
    origin.focus();

    await user.keyboard("{b}");
    flushStagedWrites();

    expect(document.activeElement).toHaveTextContent("Default");

    await user.keyboard("{Escape}");
    flushStagedWrites();

    expect(document.activeElement).toBe(origin);

    origin.remove();
  },
  escapePageScenario = async function escapePageScenario(): Promise<void> {
    await renderSidebar(CATALOG_ROUTES.importExport);

    await keyboardScenario(["{b}"]);

    expect(document.activeElement).toHaveTextContent("Import / Export");

    await keyboardScenario(["{Escape}"]);

    expect(document.activeElement).toBe(screen.getByTestId("page-anchor"));
  },
  textFieldScenario = async function textFieldScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      field = appendFocusedTextInput();

    await keyboardScenario(["{b}"]);

    expect(field).toHaveValue("b");
    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();

    field.remove();
  },
  modalSurfacesScenario =
    async function modalSurfacesScenario(): Promise<void> {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        surfaces = [
          { html: "<button type='button'>Confirm</button>", role: "dialog" },
          {
            html: "<button type='button'>Cancel</button>",
            role: "alertdialog",
          },
          {
            elementClass: "edit-note-overlay",
            html: "<button type='button'>Save</button>",
          },
          {
            elementClass: "slideshow-screen--overlay",
            html: "<button type='button'>Close</button>",
          },
        ];
      for (const surface of surfaces) {
        const { button, root } = appendFocusedControl({
          elementClass: surface.elementClass,
          html: surface.html,
          role: surface.role,
          tag: "div",
        });
        await keyboardScenario(["{b}"]);

        expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
        expect(document.activeElement).toBe(button);

        root.remove();
      }
    },
  tableAnchorScenario = async function tableAnchorScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      shell = appendTableShell(
        '<span class="table-focus-anchor" tabindex="-1"></span>',
      );
    focusElement(shell, ".table-focus-anchor");

    await keyboardScenario(["{b}"]);

    expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();
    expect(document.activeElement).toHaveTextContent("Default");

    shell.remove();
  },
  tableControlScenario = async function tableControlScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      shell = appendTableShell(
        '<table><tbody><tr class="table-row-link" tabindex="0"><td><button type="button">Actions</button></td></tr></tbody></table>',
      );
    focusElement(shell, "button");

    await keyboardScenario(["{b}"]);

    expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();
    expect(document.activeElement).toHaveTextContent("Default");

    shell.remove();
  },
  checkboxScenario = async function checkboxScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    document.body.append(checkbox);
    checkbox.focus();

    await keyboardScenario(["{b}"]);

    expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();

    checkbox.remove();
  },
  pinActivationScenario =
    async function pinActivationScenario(): Promise<void> {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await keyboardScenario(["{b}", "{Home}", "{Enter}"]);

      expect(container.querySelector(".sidebar-dock")).toHaveClass(
        "sidebar-dock--pinned",
      );
      expect(
        screen.getByRole("button", { name: "Pin sidebar" }),
      ).toHaveAttribute("aria-pressed", "true");

      fireEvent.keyDown(document.activeElement ?? document.body, { key: " " });
      flushStagedWrites();

      expect(container.querySelector(".sidebar-dock")).not.toHaveClass(
        "sidebar-dock--pinned",
      );
    },
  pinClickScenario = async function pinClickScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    flushStagedWrites();
    await user.click(screen.getByRole("button", { name: "Pin sidebar" }));
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "Pin sidebar" })).toHaveClass(
      "sidebar-pin--cursor",
    );
    expect(container.querySelector(".sidebar-dock")).toHaveClass(
      "sidebar-dock--pinned",
    );
  },
  linkClickScenario = async function linkClickScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}");
    flushStagedWrites();
    await user.click(screen.getByRole("link", { name: "Archive" }));
    flushStagedWrites();

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId("page-anchor"));

    await user.keyboard("{ArrowDown}");
    flushStagedWrites();

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId("page-anchor"));
  },
  navBlurScenario = async function navBlurScenario(): Promise<void> {
    await renderSidebar(CATALOG_ROUTES.collection(1));
    await keyboardScenario(["{b}"]);

    const nav = screen.getByRole("navigation", { name: "Sections" }),
      defaultLink = screen.getByRole("link", { name: "Default" });

    fireEvent.focusOut(nav, { relatedTarget: defaultLink });

    expect(cursorLink()).not.toBeNull();

    fireEvent.focusOut(nav, { relatedTarget: document.body });

    expect(cursorLink()).toBeNull();
  },
  hoverFocusLostClosesScenario =
    async function hoverFocusLostClosesScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      const dock = requireDock(),
        pageAnchor = screen.getByTestId("page-anchor");
      pageAnchor.focus();
      fireEvent.mouseEnter(dock);
      flushStagedWrites();

      expect(document.activeElement).toHaveTextContent("Default");
      expect(dock).not.toHaveClass("sidebar-dock--open");
      expect(dock).not.toHaveClass("sidebar-dock--hover-closed");

      await user.keyboard("{Escape}");
      flushStagedWrites();

      expect(dock).toHaveClass("sidebar-dock--hover-closed");
      expect(document.activeElement).toBe(pageAnchor);

      fireEvent.mouseLeave(dock);
      fireEvent.mouseEnter(dock);
      flushStagedWrites();

      expect(dock).not.toHaveClass("sidebar-dock--hover-closed");
    },
  hoverRingSuppressedScenario =
    async function hoverRingSuppressedScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      const dock = requireDock();
      screen.getByTestId("page-anchor").focus();
      fireEvent.mouseEnter(dock);
      flushStagedWrites();

      expect(document.activeElement).toHaveTextContent("Default");
      expect(dock).toHaveClass("sidebar-dock--hover-focus");

      await user.keyboard("{ArrowDown}");
      flushStagedWrites();

      expect(document.activeElement).toHaveTextContent("Archive");
      expect(dock).not.toHaveClass("sidebar-dock--hover-focus");
    },
  hoverArrowEntryScenario =
    async function hoverArrowEntryScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      const dock = requireDock();
      screen.getByTestId("page-anchor").focus();
      fireEvent.mouseEnter(dock);
      flushStagedWrites();

      expect(document.activeElement).toHaveTextContent("Default");
      expect(dock).not.toHaveClass("sidebar-dock--open");

      await user.keyboard("{ArrowDown}");
      flushStagedWrites();

      expect(document.activeElement).toHaveTextContent("Archive");
      expect(dock).toHaveClass("sidebar-dock--open");
    },
  hoverTabEntryScenario =
    async function hoverTabEntryScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      const dock = requireDock();
      screen.getByTestId("page-anchor").focus();
      fireEvent.mouseEnter(dock);
      flushStagedWrites();

      expect(document.activeElement).toHaveTextContent("Default");
      expect(dock).not.toHaveClass("sidebar-dock--open");

      await user.keyboard("{Tab}");
      flushStagedWrites();

      expect(document.activeElement?.closest("#app-sidebar")).not.toBeNull();
    },
  mouseLeaveClosesFocusedScenario =
    async function mouseLeaveClosesFocusedScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      const dock = requireDock(),
        origin = document.createElement("button");
      origin.textContent = "Row";
      document.body.append(origin);
      origin.focus();

      await user.keyboard("{b}");
      flushStagedWrites();
      fireEvent.mouseEnter(dock);
      fireEvent.mouseLeave(dock);
      flushStagedWrites();

      expect(cursorLink()).toBeNull();
      expect(dock).not.toHaveClass("sidebar-dock--open");
      expect(document.activeElement).toBe(origin);

      origin.remove();
    },
  hoverEntryIgnoresFieldScenario =
    async function hoverEntryIgnoresFieldScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        dock = requireDock(),
        field = appendFocusedTextInput();

      fireEvent.mouseEnter(dock);
      await user.keyboard("{ArrowDown}");
      flushStagedWrites();

      expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
      expect(document.activeElement).toBe(field);

      field.remove();
    },
  jumpUpScenario = async function jumpUpScenario(): Promise<void> {
    mockSwapCollections();
    await renderSidebar(CATALOG_ROUTES.collection(2));

    await keyboardScenario(["{b}", "{Shift>}{ArrowUp}{/Shift}"]);

    await waitFor(() => {
      expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
    });
    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Archive" })).toHaveFocus();
    });
  },
  tabFocusJumpScenario = async function tabFocusJumpScenario(): Promise<void> {
    mockSwapCollections();
    await renderSidebar(CATALOG_ROUTES.collection(1));
    screen.getByRole("link", { name: "Default" }).focus();

    await keyboardScenario(["{Shift>}{ArrowDown}{/Shift}"]);

    await waitFor(() => {
      expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
    });
    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Default" })).toHaveFocus();
    });
  },
  unavailableReorderScenario =
    async function unavailableReorderScenario(): Promise<void> {
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await keyboardScenario([
        "{b}",
        "{ArrowUp}",
        "{Shift>}{ArrowDown}{/Shift}",
      ]);

      expect(reorderCollections).not.toHaveBeenCalled();
      expect(document.activeElement).toHaveTextContent("All notes");
    },
  actionClickScenario = async function actionClickScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));
    await keyboardScenario(["{b}"]);

    await user.click(screen.getByRole("button", { name: "New collection" }));
    flushStagedWrites();

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/catalog/collections/new/edit",
      );
    });

    expect(cursorLink()).toBeNull();
  },
  resetScenario = function resetScenario(): void {
    setupTest();
  };

describe("sidebar keyboard cursor", () => {
  test("`b` opens the rail on the active option and Escape closes it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, openCursorScenario);
  });

  test("j/k move the cursor between options", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, movementScenario);
  });

  test("home and End jump to the ends", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, homeEndScenario);
  });

  test("arrows walk every stop and wrap off the ends", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, arrowsWalkScenario);
  });

  test("enter follows the focused option", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, enterScenario);
  });

  test("enter runs a focused action row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, actionEnterScenario);
  });

  test("tab and Shift+Tab wrap only while the cursor is active", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, tabWrapScenario);
  });

  test("tab keeps native order without the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, nativeTabScenario);
  });

  test("tab reaches a collection row's move arrows before the next row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, tabRowActionsScenario);
  });

  test("tab reaches both move arrows before the next row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, tabBothRowActionsScenario);
  });

  test("tab reaches a showcase row's move arrows before the next row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, tabShowcaseActionsScenario);
  });

  test("arrows from a row's move arrows move the selection between rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, arrowFromRowActionsScenario);
  });

  test("shift+Tab walks back through a row's move arrows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, shiftTabRowActionsScenario);
  });

  test("enter on a row's move arrow moves the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, enterRowActionScenario);
  });

  test("escape returns focus to the opener", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, escapeOriginScenario);
  });

  test("escape falls back to the page anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, escapePageScenario);
  });

  test("text fields keep the letter b", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, textFieldScenario);
  });

  test("modal surfaces keep the letter b", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, modalSurfacesScenario);
  });

  test("b opens from a table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, tableAnchorScenario);
  });

  test("b opens from a control inside a table row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, tableControlScenario);
  });

  test("b opens from a checkbox", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, checkboxScenario);
  });

  test("enter and Space toggle the pin from the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, pinActivationScenario);
  });

  test("clicking the pin moves an active cursor onto it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, pinClickScenario);
  });

  test("link clicks clear the cursor and return focus to the page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, linkClickScenario);
  });

  test("focus leaving the rail clears the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, navBlurScenario);
  });

  test("focus leaving a hovered rail closes it until the pointer re-enters", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, hoverFocusLostClosesScenario);
  });

  test("hover focus hides its ring until a key is pressed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, hoverRingSuppressedScenario);
  });

  test("hovering the rail focuses its active option", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, hoverArrowEntryScenario);
  });

  test("tab moves within the hover-focused rail", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, hoverTabEntryScenario);
  });

  test("leaving the rail with the pointer closes it and focuses the page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, mouseLeaveClosesFocusedScenario);
  });

  test("hover entry leaves text fields alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, hoverEntryIgnoresFieldScenario);
  });

  test("shift+Arrow jumps the focused row to its group edge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, jumpUpScenario);
  });

  test("shift+Arrow also works from a Tab-focused row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, tabFocusJumpScenario);
  });

  test("shift+Arrow leaves rows that cannot reorder alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, unavailableReorderScenario);
  });

  test("action rows leave the cursor on click", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, actionClickScenario);
  });

  test("the pin click toggles without opening a cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(resetScenario, async () => {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));
      await user.click(screen.getByRole("button", { name: "Pin sidebar" }));
      flushStagedWrites();

      expect(container.querySelector(".sidebar-dock")).toHaveClass(
        "sidebar-dock--pinned",
      );
      expect(container.querySelector(".sidebar-pin--cursor")).toBeNull();
    });
  });
});
