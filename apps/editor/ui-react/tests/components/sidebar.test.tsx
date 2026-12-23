import { type JSX, type RefObject, createRef } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import APP_VERSION from "../../src/lib/version";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import Sidebar from "../../src/components/sidebar";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import deferred from "../support/deferred";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import routesModule from "../../src/lib/routes";
import runWithSetupModule from "../support/run-with-setup";
import showcasesModule from "../../src/lib/showcases";
import sidebarPinModule from "../../src/lib/sidebar-pin";
import toastModule from "../../src/components/toast";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      deleteShowcase: vi.fn(),
      getCollections: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

// The sidebar's destinations: one link per loaded collection, then
// Import / Export, plus one link per loaded showcase. The `+ New collection`
// And `+ New showcase` rows are buttons, not links, so they are asserted
// Separately.
const { CATALOG_ROUTES, DEFAULT_DESTINATION, SHOWCASE_ROUTES } = routesModule,
  { CollectionsProvider, useCollections } = collectionsModule,
  {
    createCollection,
    createShowcase,
    getCollections,
    getShowcases,
    reorderCollections,
    reorderShowcases,
  } = apiModule,
  { makeCollection, makeShowcase } = fixturesModule,
  { ShowcasesProvider } = showcasesModule,
  { ToastProvider } = toastModule,
  { sidebarPinStorageKey } = sidebarPinModule,
  EDITED_NOTE_ID = 7,
  CREATED_SHOWCASE_ID = 9,
  LANDED_NOTE_COUNT = 12,
  REORDERABLE_ROW_COUNT = 4,
  LONG_NAME_WORD_REPEAT_COUNT = 20,
  THIRD_COLLECTION_ID = 3,
  LINKS = [
    "All notes",
    "Default",
    "Archive",
    "Import / Export",
    "Summer",
    "Vienna",
  ],
  withShowcaseNoteCount = function withShowcaseNoteCount(
    overrides: Readonly<Partial<DomainTypes.Showcase>>,
    noteCount?: unknown,
  ): DomainTypes.Showcase {
    const showcase = makeShowcase(overrides);
    Reflect.set(showcase, "note_count", noteCount);
    return showcase;
  },
  withCollectionNoteCount = function withCollectionNoteCount(
    overrides: Readonly<Partial<DomainTypes.Collection>>,
    noteCount?: unknown,
  ): DomainTypes.Collection {
    const collection = makeCollection(overrides);
    Reflect.set(collection, "note_count", noteCount);
    return collection;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  requireElement = function requireElement(
    element: LockedElement | null | undefined,
  ): Element {
    if (!element) {
      throw new Error("expected element");
    }

    return domTypeGuards.requireElement(element);
  },
  requireHtmlElement = function requireHtmlElement(
    element: LockedElement | null | undefined,
  ): HTMLElement {
    if (!(element instanceof HTMLElement)) {
      throw new TypeError("expected HTMLElement");
    }

    return element;
  },
  TestProviders = function TestProviders({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>{children}</ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  SidebarProviders = function SidebarProviders({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <ToastProvider>
        <TestProviders>{children}</TestProviders>
      </ToastProvider>
    );
  },
  // Mirrors App's shell: the sidebar sits beside a main region whose first
  // Child is the inert focus anchor that Escape hands focus to.
  renderSidebar = async function renderSidebar(path: string): Promise<
    ReturnType<typeof render> & {
      readonly pageFocusRef: RefObject<HTMLSpanElement | null>;
    }
  > {
    const pageFocusReference = createRef<HTMLSpanElement>(),
      view = render(
        <MemoryRouter initialEntries={[path]}>
          <LocationProbe />
          <SidebarProviders>
            <Sidebar pageFocusRef={pageFocusReference} />
          </SidebarProviders>
          <main>
            <span
              className="page-focus-anchor"
              data-testid="page-anchor"
              ref={pageFocusReference}
              tabIndex={-1}
            />
          </main>
        </MemoryRouter>,
      );

    // Wait for the data-driven rows before interacting.
    await screen.findByRole("link", { name: "Summer" });
    await screen.findByRole("link", { name: "Default" });
    return { ...view, pageFocusRef: pageFocusReference };
  },
  showcaseAddButton = function showcaseAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "New showcase" });
  },
  collectionAddButton = function collectionAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "New collection" });
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>> = {},
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): TestDataTransfer {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn((): void => {}),
      setDragImage: vi.fn((): void => {}),
    };
  },
  showcaseLabels = function showcaseLabels(
    container: LockedElement,
  ): readonly (string | null)[] {
    return Array.from(
      container.querySelectorAll(
        ':scope .sidebar-group[aria-labelledby="sidebar-group-showcases"] .sidebar-link-label',
      ),
      (element: { readonly textContent: string | null }) => element.textContent,
    );
  },
  collectionLabels = function collectionLabels(
    container: LockedElement,
  ): readonly (string | null)[] {
    return Array.from(
      container.querySelectorAll(
        ':scope .sidebar-group[aria-labelledby="sidebar-group-catalog"] .sidebar-link-label',
      ),
      (element: { readonly textContent: string | null }) => element.textContent,
    );
  },
  renderSidebarWithUser = async function renderSidebarWithUser(): Promise<
    ReturnType<typeof render> & {
      readonly pageFocusRef: RefObject<HTMLSpanElement | null>;
      readonly user: UserEvent;
    }
  > {
    const user = userEvent.setup(),
      view = await renderSidebar(CATALOG_ROUTES.collection(1));
    return { ...view, user };
  },
  expectGroupMarker = function expectGroupMarker(
    container: LockedElement,
    groupId: string,
    label: string,
  ): void {
    const groupLabel = requireElement(container.querySelector(`#${groupId}`));

    expect(groupLabel).toHaveTextContent(label);
    expect(
      groupLabel.querySelector(":scope .sidebar-group-ic svg"),
    ).not.toBeNull();
  },
  expectVersionFooterPinnedToBottom =
    function expectVersionFooterPinnedToBottom(
      nav: LockedElement,
      container: LockedElement,
    ): void {
      expect(container.querySelector(".sidebar-foot")).toBeInTheDocument();

      // The footer sits after the scrolling nav, so it stays pinned bottom.
      expect(
        requireElement(nav.lastElementChild).classList.contains("sidebar-foot"),
      ).toBe(true);
    },
  expectPinnedVersionFooter = function expectPinnedVersionFooter(
    container: LockedElement,
  ): void {
    // Display-only footer: centered text, not a link or button, so it never
    // Joins the keyboard cursor stops.
    const version = screen.getByText(`v${APP_VERSION}`),
      nav = requireElement(container.querySelector("#app-sidebar"));

    expect(version).toBeInTheDocument();
    expect(version.classList.contains("sidebar-version")).toBe(true);
    expect(version.closest("#app-sidebar")).not.toBeNull();
    expect(version.closest(".sidebar-foot")).not.toBeNull();
    expect(version.tagName).toBe("SPAN");

    expectVersionFooterPinnedToBottom(nav, container);
  },
  expectSidebarPinnedState = function expectSidebarPinnedState(
    container: LockedHTMLElement,
    isPinned: boolean,
  ): void {
    const dock = container.querySelector(".sidebar-dock--pinned");
    if (isPinned) {
      expect(dock).not.toBeNull();
    } else {
      expect(dock).toBeNull();
    }
  },
  expectSidebarPinState = function expectSidebarPinState(
    pressed: "false" | "true",
  ): void {
    expect(screen.getByRole("button", { name: "Pin sidebar" })).toHaveAttribute(
      "aria-pressed",
      pressed,
    );
  },
  toggleSidebarPin = async function toggleSidebarPin(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Pin sidebar" }));
  },
  expectReloadedSidebarPinned =
    async function expectReloadedSidebarPinned(): Promise<void> {
      const reloaded = await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        reloaded.container.querySelector(".sidebar-dock--pinned"),
      ).not.toBeNull();
    },
  pressKeyAndExpectPinFocus = async function pressKeyAndExpectPinFocus(
    user: ReturnType<typeof userEvent.setup>,
    key: string,
  ): Promise<void> {
    await user.keyboard(key);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );
  },
  pressEnterToPin = async function pressEnterToPin(
    user: ReturnType<typeof userEvent.setup>,
    container: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    expectSidebarPinnedState(container, true);
    expectSidebarPinState("true");
  },
  pressEnterToUnpin = async function pressEnterToUnpin(
    user: ReturnType<typeof userEvent.setup>,
    container: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    expectSidebarPinnedState(container, false);
    expectSidebarPinState("false");
  },
  pressCursorKeyAndExpectDockOpen =
    async function pressCursorKeyAndExpectDockOpen(
      user: ReturnType<typeof userEvent.setup>,
      key: string,
      container: LockedHTMLElement,
    ): Promise<void> {
      await user.keyboard(key);

      expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();
    },
  pressKeyAndExpectActiveText = async function pressKeyAndExpectActiveText(
    user: ReturnType<typeof userEvent.setup>,
    key: string,
    text: string,
  ): Promise<void> {
    await user.keyboard(key);

    expect(document.activeElement).toHaveTextContent(text);
  },
  pressBAndExpectSidebarCursor = async function pressBAndExpectSidebarCursor(
    user: ReturnType<typeof userEvent.setup>,
    container: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{b}");

    expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();
    expect(document.activeElement).toHaveTextContent("Default");
  },
  pressBAndExpectSidebarClosed = async function pressBAndExpectSidebarClosed(
    user: ReturnType<typeof userEvent.setup>,
    container: LockedHTMLElement,
    expectedFocus: LockedElement,
  ): Promise<void> {
    await user.keyboard("{b}");

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    expect(document.activeElement).toBe(expectedFocus);
  },
  parseHtml = function parseHtml(html: string): readonly Node[] {
    const parser = new DOMParser(),
      parsed = parser.parseFromString(html, "text/html");
    return [...parsed.body.childNodes];
  },
  appendTableShell = function appendTableShell(html: string): HTMLDivElement {
    const shell = document.createElement("div");
    shell.setAttribute("class", "table-shell");
    shell.append(...parseHtml(html));
    document.body.append(shell);
    return shell;
  },
  focusElement = function focusElement(
    root: { readonly querySelector: (selectors: string) => Element | null },
    selector: string,
  ): HTMLElement {
    const element = requireHtmlElement(root.querySelector(selector));
    element.focus();
    return element;
  },
  appendFocusedControl = function appendFocusedControl(options: {
    readonly elementClass?: string;
    readonly html: string;
    readonly role?: string;
    readonly tag: string;
  }): { button: HTMLElement; root: HTMLElement } {
    const { elementClass = "", html, role, tag } = options,
      root = document.createElement(tag);
    root.setAttribute("class", elementClass);
    if (role !== undefined && role !== "") {
      root.setAttribute("role", role);
    }
    root.append(...parseHtml(html));
    document.body.append(root);
    {
      const button = requireHtmlElement(root.querySelector("button"));
      button.focus();
      return { button, root };
    }
  },
  appendFocusedTextInput = function appendFocusedTextInput(): HTMLInputElement {
    const field = document.createElement("input");
    field.type = "text";
    document.body.append(field);
    field.focus();
    return field;
  },
  expectEscapeReturnsFocusToOrigin =
    async function expectEscapeReturnsFocusToOrigin(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      const origin = document.createElement("button");
      origin.textContent = "Row";
      document.body.append(origin);
      origin.focus();

      await user.keyboard("{b}");

      expect(document.activeElement).toHaveTextContent("Default");

      await user.keyboard("{Escape}");

      expect(document.activeElement).toBe(origin);

      origin.remove();
    },
  openNewCollectionDraft = async function openNewCollectionDraft(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(collectionAddButton());

    // Deferred creation: nothing POSTs until Save.
    expect(createCollection).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        CATALOG_ROUTES.collectionEdit("new"),
      );
    });
  },
  expectPendingCollectionDraft = function expectPendingCollectionDraft(): void {
    // The draft is visible in the sidebar while it is pending, above Import.
    const draft = screen.getByRole("link", {
      name: "Unsaved collection: Collection",
    });

    expect(draft).toHaveClass("sidebar-link--pending");
    expect(draft).toHaveAttribute("title", "Collection");
    expect(draft.querySelector(".sidebar-link-pending")).toHaveTextContent(
      "Unsaved",
    );
  },
  expectCatalogSidebarLabels = function expectCatalogSidebarLabels(
    expected: readonly string[],
  ): void {
    const nav = requireElement(document.querySelector(".sidebar-nav"));

    expect(collectionLabels(nav)).toStrictEqual(expected);
  },
  expectDraggableSidebarRows = function expectDraggableSidebarRows(
    container: LockedHTMLElement,
  ): void {
    // Reordering has no mode: no per-group toggle exists.
    expect(
      screen.queryByRole("button", {
        name: /^Reorder (?:Catalog|Showcases)$/,
      }),
    ).not.toBeInTheDocument();

    // A saved collection row is the draggable unit; its name stays a link.
    const row = requireElement(
      screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
    );

    expect(row).not.toBeNull();
    expect(row).toHaveAttribute("draggable", "true");
    expect(
      screen.getByRole("link", { name: "Default" }).getAttribute("draggable"),
    ).toBe("false");
    // `All notes` is a destination, not a collection: no wrapper, no grip.
    expect(
      screen.getByRole("link", { name: "All notes" }).closest(".sidebar-row"),
    ).toBeNull();

    {
      const catalogGroup = requireElement(
        container.querySelector(
          '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
        ),
      );

      expect(catalogGroup.querySelectorAll(".sidebar-ic--grip")).toHaveLength(
        2,
      );
      expect(
        screen.getByRole("button", { name: "Move Default up" }),
      ).toBeInTheDocument();
    }
  },
  mockLongCollectionName = function mockLongCollectionName(): string {
    const longName = "Showcase ".repeat(LONG_NAME_WORD_REPEAT_COUNT).trim();
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: longName, note_count: 0 }),
        makeCollection({ id: 2, name: "Default", note_count: 0 }),
      ],
    });
    return longName;
  },
  expectLongCollectionName = function expectLongCollectionName(
    longName: string,
    container: LockedElement,
  ): void {
    // The visible label truncates via CSS; the full name survives on hover
    // And as the link's accessible name.
    const link = screen.getByRole("link", { name: longName }),
      row = requireElement(link.closest(".sidebar-row"));

    expect(link).toHaveAttribute("title", longName);
    expect(link).toHaveAttribute("aria-label", longName);
    expect(row).not.toBeNull();
    expect(row.querySelector(".sidebar-link-label")).toHaveTextContent(
      longName,
    );
    expect(container.querySelector(".sidebar-nav")).toBeInTheDocument();
  },
  mockPendingCollectionReorder = function mockPendingCollectionReorder(): (
    payload: ApiTypes.CollectionsPayload,
  ) => void {
    const pendingReorder = deferred<ApiTypes.CollectionsPayload>();
    vi.mocked(reorderCollections).mockReturnValue(pendingReorder.promise);
    return (payload: ApiTypes.CollectionsPayload): void => {
      pendingReorder.resolve(payload);
    };
  },
  mockPendingCollectionReorderFailure =
    function mockPendingCollectionReorderFailure(): (error: unknown) => void {
      const pendingReorder = deferred<ApiTypes.CollectionsPayload>();
      vi.mocked(reorderCollections).mockImplementation(async () => {
        await Promise.resolve();
        return pendingReorder.promise;
      });
      return (error: unknown): void => {
        pendingReorder.reject(error);
      };
    },
  dragCollectionReorder = function dragCollectionReorder(
    deferRow: LockedElement,
    archiveRow: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    act(() => {
      deferRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      archiveRow.dispatchEvent(
        dragEvent("dragover", { clientY: 400, dataTransfer }),
      );
    });
    act(() => {
      archiveRow.dispatchEvent(
        dragEvent("drop", { clientY: 400, dataTransfer }),
      );
    });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    // `clearAllMocks` keeps implementations; a rejected reorder set by one test
    // Must not outlive it.
    vi.mocked(reorderCollections).mockReset();
    vi.mocked(reorderShowcases).mockReset();
    localStorage.clear();
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 1, name: "Summer", note_count: 7 }),
        withShowcaseNoteCount({ id: 2, name: "Vienna" }),
      ],
    });
    vi.mocked(createShowcase).mockResolvedValue({
      showcase: makeShowcase({ id: CREATED_SHOWCASE_ID, name: "Showcase" }),
    });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
      ],
    });
    vi.mocked(createCollection).mockResolvedValue({
      collection: makeCollection({ id: 9, name: "Collection" }),
    });
  },
  registerSidebarNavigationTailTests =
    function registerSidebarNavigationTailTests(): void {
      test("links navigate to the prefixed destinations", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.click(
            screen.getByRole("link", { name: "Import / Export" }),
          );

          expect(screen.getByTestId("pathname")).toHaveTextContent(
            CATALOG_ROUTES.importExport,
          );
        });
      });

      test("`+ New showcase` creates the showcase and opens its view", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.click(showcaseAddButton());

          await waitFor(() => {
            expect(createShowcase).toHaveBeenCalledTimes(1);
          });
          await waitFor(() => {
            expect(screen.getByTestId("pathname")).toHaveTextContent(
              SHOWCASE_ROUTES.showcase(CREATED_SHOWCASE_ID),
            );
          });

          expect(
            screen.getByRole("link", { name: "Showcase" }),
          ).toBeInTheDocument();
          expect(
            screen.queryByRole("link", { name: /Unsaved showcase/ }),
          ).not.toBeInTheDocument();
        });
      });

      test("a failed showcase create reports it without leaving the rail", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(createShowcase).mockRejectedValue(
            new Error("The server is unreachable."),
          );
          await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.click(showcaseAddButton());

          await expect(
            screen.findByText("The server is unreachable."),
          ).resolves.toBeInTheDocument();
          expect(screen.getByTestId("pathname")).toHaveTextContent(
            CATALOG_ROUTES.collection(1),
          );
        });
      });

      test("a link click moves focus into the page, off the rail", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.click(screen.getByRole("link", { name: "Archive" }));

          // The rail is collapsed after the click, so focus belongs in the page.
          expect(document.activeElement).toBe(
            screen.getByTestId("page-anchor"),
          );
          expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
        });
      });

      test("renders the app version pinned at the bottom of the sidebar", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { container } = await renderSidebar(
            CATALOG_ROUTES.collection(1),
          );

          expectPinnedVersionFooter(container);
        });
      });

      test("after a link click, an arrow key does not reopen the rail", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

          // Reproduces the report: click a destination, then press ↓. Focus is now
          // In the page, so the sidebar must not claim the key and open its cursor.
          await user.click(screen.getByRole("link", { name: "Archive" }));
          await user.keyboard("{ArrowDown}");

          expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
          expect(document.activeElement).toBe(
            screen.getByTestId("page-anchor"),
          );
        });
      });
    },
  registerSidebarCursorMiddleTests =
    function registerSidebarCursorMiddleTests(): void {
      test("shift+Tab off the first option wraps to the last, like ArrowUp", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.keyboard("{b}");
          await user.keyboard("{Home}");

          expect(document.activeElement).toBe(
            screen.getByRole("button", { name: "Pin sidebar" }),
          );

          await user.keyboard("{Shift>}{Tab}{/Shift}");

          expect(
            container.querySelector(
              ".sidebar-link--cursor, .sidebar-pin--cursor",
            ),
          ).not.toBeNull();
          expect(document.activeElement).toHaveTextContent("New showcase");
        });
      });

      test("arrows walk every stop in DOM order and wrap off the ends", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await renderSidebar(CATALOG_ROUTES.collection(1));

          await pressKeyAndExpectActiveText(user, "{b}", "Default");
          await pressKeyAndExpectActiveText(user, "{ArrowUp}", "All notes");
          await pressKeyAndExpectPinFocus(user, "{ArrowUp}");
          await pressKeyAndExpectActiveText(user, "{ArrowUp}", "New showcase");
          await pressKeyAndExpectPinFocus(user, "{ArrowDown}");
        });
      });

      test("shift+↑/↓ jumps the focused row to either end of its group", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(reorderCollections).mockResolvedValue({
            collections: [
              makeCollection({ id: 2, name: "Archive" }),
              makeCollection({ id: 1, name: "Default" }),
            ],
          });
          await renderSidebar(CATALOG_ROUTES.collection(2));

          await user.keyboard("{b}"); // Archive
          await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

          await waitFor(() => {
            expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
          });
          await waitFor(() => {
            expect(screen.getByRole("link", { name: "Archive" })).toHaveFocus();
          });
        });
      });

      test("shift+↑/↓ works from a row focused with Tab", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(reorderCollections).mockResolvedValue({
            collections: [
              makeCollection({ id: 2, name: "Archive" }),
              makeCollection({ id: 1, name: "Default" }),
            ],
          });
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
        });
      });

      test("shift+↑/↓ does nothing on a row that cannot reorder", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.keyboard("{b}"); // Default
          await user.keyboard("{ArrowUp}"); // All notes

          expect(document.activeElement).toHaveTextContent("All notes");

          await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

          expect(reorderCollections).not.toHaveBeenCalled();
          expect(document.activeElement).toHaveTextContent("All notes");
        });
      });

      test("tab keeps its native order until the cursor is active", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

          // No "b": a plain Tab through the rail must not be captured or wrap.
          // All notes has no move buttons, so the next stop is the Default link.
          screen.getByRole("link", { name: "All notes" }).focus();
          await user.keyboard("{Tab}");

          expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
          expect(document.activeElement).toHaveTextContent("Default");
        });
      });

      test("`b` opens the rail from any focusable control", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
            // "b" is global: a focused button does not own the letter.
            outside = document.createElement("button");
          document.body.append(outside);
          outside.focus();
          await user.keyboard("{b}");

          expect(
            container.querySelector(".sidebar-link--cursor"),
          ).not.toBeNull();
          expect(document.activeElement).toHaveTextContent("Default");

          outside.remove();
        });
      });

      test("`b` opens the rail while a table row has focus", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
            // The notes table's rows are focusable <tr>s inside the table shell. The
            // Row is the keyboard cursor, not a control that consumes text, so "b"
            // Must reach the rail exactly as it does with no row focused.
            shell = appendTableShell(
              '<table><tbody><tr class="table-row-link" tabindex="0"></tr></tbody></table>',
            );

          focusElement(shell, "tr");
          await pressBAndExpectSidebarCursor(user, container);
          shell.remove();
        });
      });

      test("`b` opens the rail from a control inside a table row", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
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
        });
      });

      test("`b` does nothing while a text field has focus", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
            // A text field needs the letter for typing, so it keeps "b" even though
            // The shortcut is otherwise global.
            field = appendFocusedTextInput();

          await user.keyboard("{b}");

          expect(field).toHaveValue("b");
          expect(container.querySelector(".sidebar-link--cursor")).toBeNull();

          field.remove();
        });
      });
    },
  registerSidebarCursorTailTests =
    function registerSidebarCursorTailTests(): void {
      test("`b` does nothing while a dialog has focus", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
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
        });
      });

      test("`b` does nothing while an alert dialog has focus", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
            { button, root } = appendFocusedControl({
              html: "<button type='button'>Cancel</button>",
              role: "alertdialog",
              tag: "div",
            });

          await pressBAndExpectSidebarClosed(user, container, button);
          root.remove();
        });
      });

      test("`b` does nothing inside the note editor overlay", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
            // The Note editor is a full-screen overlay, not a role="dialog", but it
            // Owns its keys until closed.
            { button, root } = appendFocusedControl({
              elementClass: "edit-note-overlay",
              html: "<button type='button'>Save</button>",
              tag: "section",
            });

          await pressBAndExpectSidebarClosed(user, container, button);
          root.remove();
        });
      });

      test("`b` does nothing inside the note slideshow", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
            { button, root } = appendFocusedControl({
              elementClass: "slideshow-screen--overlay",
              html: "<button type='button'>Close</button>",
              tag: "div",
            });

          await pressBAndExpectSidebarClosed(user, container, button);
          root.remove();
        });
      });

      test("`b` opens the rail from a checkbox outside a table", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
            // A checkbox holds no text, so it keeps the global shortcut too.
            checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          document.body.append(checkbox);
          checkbox.focus();
          await user.keyboard("{b}");

          expect(
            container.querySelector(".sidebar-link--cursor"),
          ).not.toBeNull();
          expect(document.activeElement).toHaveTextContent("Default");

          checkbox.remove();
        });
      });

      test("`b` opens the rail when a table row checkbox has focus", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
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
        });
      });

      test("`b` opens the rail when focus rests on the table's empty-row anchor", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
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
        });
      });

      test("escape returns focus off the rail, not onto a hidden link", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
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
        });
      });

      test("escape returns focus to the control that opened the rail", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { user } = await renderSidebarWithUser();

          await expectEscapeReturnsFocusToOrigin(user);
        });
      });

      test("escape hands focus to the page content", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await renderSidebar(CATALOG_ROUTES.importExport);

          await user.keyboard("{b}");

          expect(document.activeElement).toHaveTextContent("Import / Export");

          await user.keyboard("{Escape}");

          expect(document.activeElement).toBe(
            screen.getByTestId("page-anchor"),
          );
        });
      });
    },
  registerCollectionReorderTailTests =
    function registerCollectionReorderTailTests(): void {
      test("the move buttons hand the provider the swapped order", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(reorderCollections).mockResolvedValue({
            collections: [
              makeCollection({ id: 2, name: "Archive" }),
              makeCollection({ id: 1, name: "Default" }),
            ],
          });
          {
            const { container } = await renderSidebar(
              CATALOG_ROUTES.collection(1),
            );

            await user.click(
              screen.getByRole("button", { name: "Move Archive up" }),
            );

            await waitFor(() => {
              expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
            });
            await waitFor(() => {
              expect(collectionLabels(container)).toStrictEqual([
                "All notes",
                "Archive",
                "Default",
                "New collection",
                "Import / Export",
              ]);
            });
          }
        });
      });

      test("a second reorder is ignored while a request is in flight", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            resolveReorder = mockPendingCollectionReorder();
          await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.click(
            screen.getByRole("button", { name: "Move Archive up" }),
          );
          await user.click(
            screen.getByRole("button", { name: "Move Default down" }),
          );

          expect(reorderCollections).toHaveBeenCalledTimes(1);
          expect(reorderCollections).toHaveBeenCalledWith([2, 1]);

          act(() => {
            resolveReorder({
              collections: [
                makeCollection({ id: 2, name: "Archive" }),
                makeCollection({ id: 1, name: "Default" }),
              ],
            });
          });

          await waitFor(() => {
            expect(
              screen.getByRole("link", { name: "Archive" }),
            ).toBeInTheDocument();
          });
        });
      });

      test("shift+↓ jumps the focused row to the bottom of the group", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(getCollections).mockResolvedValue({
            collections: [
              makeCollection({ id: 1, name: "Default", note_count: 2 }),
              makeCollection({ id: 2, name: "Archive", note_count: 0 }),
              makeCollection({ id: 3, name: "Winter", note_count: 4 }),
            ],
          });
          vi.mocked(reorderCollections).mockResolvedValue({
            collections: [
              makeCollection({ id: 2, name: "Archive", note_count: 0 }),
              makeCollection({ id: 3, name: "Winter", note_count: 4 }),
              makeCollection({ id: 1, name: "Default", note_count: 2 }),
            ],
          });
          await renderSidebar(CATALOG_ROUTES.collection(1));

          await user.keyboard("{b}"); // Default
          await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

          await waitFor(() => {
            expect(reorderCollections).toHaveBeenCalledWith([
              2,
              THIRD_COLLECTION_ID,
              1,
            ]);
          });
          await waitFor(() => {
            expect(screen.getByRole("link", { name: "Default" })).toHaveFocus();
          });
        });
      });

      test("dropping one collection onto another hands the provider the new order", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(reorderCollections).mockResolvedValue({
            collections: [
              makeCollection({ id: 2, name: "Archive" }),
              makeCollection({ id: 1, name: "Default" }),
            ],
          });
          const { container } = await renderSidebar(
              CATALOG_ROUTES.collection(1),
            ),
            deferRow = requireElement(
              screen
                .getByRole("link", { name: "Default" })
                .closest(".sidebar-row"),
            ),
            archiveRow = requireElement(
              screen
                .getByRole("link", { name: "Archive" })
                .closest(".sidebar-row"),
            ),
            dataTransfer = makeDataTransfer();

          act(() => {
            deferRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
          });
          act(() => {
            archiveRow.dispatchEvent(
              dragEvent("dragover", { clientY: 400, dataTransfer }),
            );
          });
          act(() => {
            archiveRow.dispatchEvent(
              dragEvent("drop", { clientY: 400, dataTransfer }),
            );
          });

          await waitFor(() => {
            expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
          });
          await waitFor(() => {
            expect(collectionLabels(container)).toStrictEqual([
              "All notes",
              "Archive",
              "Default",
              "New collection",
              "Import / Export",
            ]);
          });
        });
      });

      test("a failed reorder leaves the visible order untouched", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(reorderCollections).mockRejectedValue(new Error("offline"));
          const { container } = await renderSidebar(
              CATALOG_ROUTES.collection(1),
            ),
            deferRow = requireElement(
              screen
                .getByRole("link", { name: "Default" })
                .closest(".sidebar-row"),
            ),
            archiveRow = requireElement(
              screen
                .getByRole("link", { name: "Archive" })
                .closest(".sidebar-row"),
            ),
            dataTransfer = makeDataTransfer();

          act(() => {
            deferRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
          });
          act(() => {
            archiveRow.dispatchEvent(
              dragEvent("drop", { clientY: 400, dataTransfer }),
            );
          });

          await waitFor(() => {
            expect(reorderCollections).toHaveBeenCalled();
          });

          await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
            "Couldn't save the new order — it was restored.",
          );
          expect(collectionLabels(container)).toStrictEqual([
            "All notes",
            "Default",
            "Archive",
            "New collection",
            "Import / Export",
          ]);
        });
      });
    },
  CountWriter = function CountWriter(): JSX.Element {
    const { setCollectionNoteCount } = useCollections();
    return (
      <button
        onClick={() => {
          setCollectionNoteCount(1, LANDED_NOTE_COUNT);
        }}
        type="button"
      >
        Report count
      </button>
    );
  };

describe("sidebar navigation groups", () => {
  test("exposes a labelled navigation landmark", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        screen.getByRole("navigation", { name: "Sections" }),
      ).toBeInTheDocument();
    });
  });

  test("renders one link and one icon per destination", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      for (const label of LINKS) {
        expect(screen.getAllByRole("link", { name: label })).toHaveLength(1);
      }

      // Every destination and create action carries its own icon; the grip is
      // An extra icon in reorderable rows, not a replacement.
      expect(
        container.querySelectorAll(
          ":scope .sidebar-link .sidebar-ic:not(.sidebar-ic--grip) svg",
        ),
      ).toHaveLength(LINKS.length + 2);
      expect(collectionAddButton()).toBeInTheDocument();
      expect(showcaseAddButton()).toBeInTheDocument();
    });
  });

  test("gives each category a marker icon beside its name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        container.querySelectorAll(
          ":scope .sidebar-group-label .sidebar-group-ic svg",
        ),
      ).toHaveLength(2);
      expect(
        container.querySelectorAll(":scope .sidebar-link .sidebar-group-ic"),
      ).toHaveLength(0);

      expectGroupMarker(container, "sidebar-group-catalog", "Catalog");
      expectGroupMarker(container, "sidebar-group-showcases", "Showcases");
    });
  });

  describe("route highlighting", () => {
    test("the collections home is the default route", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.collection(1));

        expect(DEFAULT_DESTINATION).toBe(CATALOG_ROUTES.collections);
      });
    });

    test("marks the open collection as the current page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.collection(2));

        expect(screen.getByRole("link", { name: "Archive" })).toHaveAttribute(
          "aria-current",
          "page",
        );
        expect(
          screen.getByRole("link", { name: "Default" }),
        ).not.toHaveAttribute("aria-current");
      });
    });

    test("highlights the open collection in edit mode too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.collectionEdit(2));

        expect(screen.getByRole("link", { name: "Archive" })).toHaveAttribute(
          "aria-current",
          "page",
        );
      });
    });

    test("marks no collection current while the note editor is open", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

        // The note editor URL names no collection, so no row claims it.
        expect(
          screen.getByRole("link", { name: "Default" }),
        ).not.toHaveAttribute("aria-current");
      });
    });

    test("puts All notes first in Catalog and marks it current only on its route", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.allNotes),
          allNotes = screen.getByRole("link", { name: "All notes" });

        expect(allNotes).toHaveAttribute("aria-current", "page");
        expect(
          screen.getByRole("link", { name: "Default" }),
        ).not.toHaveAttribute("aria-current");
        expect(collectionLabels(container)[0]).toBe("All notes");
      });
    });

    test("highlights the open showcase, in view and edit mode", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(SHOWCASE_ROUTES.showcase(2));

        expect(screen.getByRole("link", { name: "Vienna" })).toHaveAttribute(
          "aria-current",
          "page",
        );
        expect(
          screen.getByRole("link", { name: "Summer" }),
        ).not.toHaveAttribute("aria-current");
      });
    });
  });

  registerSidebarNavigationTailTests();
});

describe("sidebar collapsed identity", () => {
  test("collection and showcase rows show their note count under the glyph", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // Default (2), Archive (0), Summer (7), then Vienna, whose fixture carries
        // No count and so falls back to its initials. All notes, Import / Export
        // And the create actions stay plain icons.
        marks = [...container.querySelectorAll(".sidebar-link-mark")];

      expect(
        marks.map(
          (mark: { readonly textContent: string | null }) => mark.textContent,
        ),
      ).toStrictEqual(["2", "0", "7", "VI"]);

      // The mark is decoration: the link's accessible name stays the name.
      for (const mark of marks) {
        expect(mark).toHaveAttribute("aria-hidden", "true");
      }

      expect(screen.getByRole("link", { name: "Default" })).toBeInTheDocument();
    });
  });

  test("a row without a loaded count falls back to two-character initials", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getCollections).mockResolvedValue({
        collections: [
          withCollectionNoteCount({ id: 1, name: "Default" }),
          withCollectionNoteCount({ id: 2, name: "Summer Postcards" }, "4"),
        ],
      });
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        catalog = requireElement(
          container.querySelector(
            '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
          ),
        ),
        marks = [...catalog.querySelectorAll(".sidebar-link-mark")];

      expect(
        marks.map(
          (mark: { readonly textContent: string | null }) => mark.textContent,
        ),
      ).toStrictEqual(["DE", "SP"]);
    });
  });

  test("a landed count from the table repaints the row's badge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      // A screen that owns a collection's notes reports its landed count back
      // Through the provider; the rail must repaint from that one row rather than
      // Keep the boot-time number.
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={[CATALOG_ROUTES.collection(1)]}>
          <SidebarProviders>
            <Sidebar pageFocusRef={createRef()} />
            <CountWriter />
          </SidebarProviders>
        </MemoryRouter>,
      );

      {
        const defaultRow = await screen.findByRole("link", { name: "Default" }),
          mark = (): Element | null =>
            defaultRow.querySelector(".sidebar-link-mark");

        expect(mark()).toHaveTextContent("2");

        await user.click(screen.getByRole("button", { name: "Report count" }));

        expect(mark()).toHaveTextContent(String(LANDED_NOTE_COUNT));
      }
    });
  });
});

describe("sidebar pin", () => {
  test("pins the rail open and remembers it across reloads", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("unpinning returns the rail to hover and focus expansion", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      localStorage.setItem(sidebarPinStorageKey, "true");
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.click(screen.getByRole("button", { name: "Pin sidebar" }));

        expect(container.querySelector(".sidebar-dock--pinned")).toBeNull();
      }

      expect(localStorage.getItem(sidebarPinStorageKey)).toBe("false");
    });
  });

  test("restoring the pin does not move keyboard focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(sidebarPinStorageKey, "true");
      await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        screen.getByRole("button", { name: "Pin sidebar" }),
      ).not.toHaveFocus();
    });
  });

  test("the pin is a keyboard cursor stop that toggles on Enter", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.keyboard("{b}");
      await pressKeyAndExpectPinFocus(user, "{Home}");

      expect(
        document.activeElement?.classList.contains("sidebar-pin--cursor"),
      ).toBe(true);

      await pressEnterToPin(user, container);
      await pressEnterToUnpin(user, container);
    });
  });

  test("a pinned rail shows saved rows and their grips without hover", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(sidebarPinStorageKey, "true");
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(container.querySelector(".sidebar-dock--pinned")).not.toBeNull();
      expect(
        screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
      ).not.toBeNull();
      expect(document.querySelectorAll(".sidebar-ic--grip")).toHaveLength(
        REORDERABLE_ROW_COUNT,
      );
    });
  });
});

describe("sidebar keyboard cursor", () => {
  test("`b` opens the rail on the active option", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(2));

      await user.keyboard("{b}");

      expect(
        screen
          .getByRole("link", { name: "Archive" })
          .classList.contains("sidebar-link--cursor"),
      ).toBe(true);
      expect(document.activeElement).toHaveTextContent("Archive");
    });
  });

  test("`/` is left for the table filter, not the sidebar", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      // `/` stays with the table filter; firing it must not open the rail.
      dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "/" }));

      expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    });
  });

  describe("cursor movement and escape", () => {
    test("j/k and arrows move the cursor between options", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.keyboard("{b}"); // Default (first collection)
        await user.keyboard("{j}"); // Archive

        expect(document.activeElement).toHaveTextContent("Archive");

        await user.keyboard("{k}"); // Back to Default

        expect(document.activeElement).toHaveTextContent("Default");
      });
    });

    test("the Home and End keys jump to the ends", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.keyboard("{b}");
        await user.keyboard("{End}");

        expect(document.activeElement).toHaveTextContent("New showcase");

        await user.keyboard("{Home}");

        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "Pin sidebar" }),
        );
      });
    });

    test("enter follows the focused option", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.keyboard("{b}"); // Default
        await user.keyboard("{j}"); // Archive
        await user.keyboard("{Enter}");

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          CATALOG_ROUTES.collection(2),
        );
      });
    });

    test("escape clears the cursor and returns control to the page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.keyboard("{b}");

        expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();

        await user.keyboard("{Escape}");

        expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
        expect(document.activeElement).not.toBe(screen.getByRole("navigation"));
      });
    });

    test("the dock holds the open class while the cursor is active", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        // The open class is React-owned, so it cannot flicker between key
        // Presses the way `:has(:focus-visible)` can: the labels keep one
        // Steady computed style while navigating and never replay their
        // Entrance.
        const user = userEvent.setup(),
          { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        expect(container.querySelector(".sidebar-dock--open")).toBeNull();

        await pressCursorKeyAndExpectDockOpen(user, "{b}", container);
        await pressCursorKeyAndExpectDockOpen(user, "{ArrowDown}", container);
        await pressCursorKeyAndExpectDockOpen(user, "{ArrowDown}", container);

        await user.keyboard("{Escape}");

        expect(container.querySelector(".sidebar-dock--open")).toBeNull();
      });
    });

    test("tab off the last option wraps to the first, like ArrowDown", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.keyboard("{b}");
        await user.keyboard("{End}");

        expect(document.activeElement).toHaveTextContent("New showcase");

        await user.keyboard("{Tab}");

        // Tab stays in the rail and wraps, matching ArrowDown. The first stop is
        // Now the pin in the head.
        expect(
          container.querySelector(
            ".sidebar-link--cursor, .sidebar-pin--cursor",
          ),
        ).not.toBeNull();
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "Pin sidebar" }),
        );
      });
    });
  });

  registerSidebarCursorMiddleTests();
  registerSidebarCursorTailTests();
});

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly setData: (format: string, data: string) => void;
  readonly setDragImage: (
    image: LockedElement | null | undefined,
    x: number,
    y: number,
  ) => void;
  readonly getData: (format: string) => string;
}

describe("sidebar collection rows", () => {
  test("`+ New collection` stages a draft without posting and opens its edit route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user } = await renderSidebarWithUser();

      await openNewCollectionDraft(user);
      expectPendingCollectionDraft();
      expectCatalogSidebarLabels([
        "All notes",
        "Default",
        "Archive",
        "Collection",
        "New collection",
        "Import / Export",
      ]);
    });
  });

  test("leaving the draft route discards the pending collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(collectionAddButton());
      await screen.findByRole("link", {
        name: "Unsaved collection: Collection",
      });

      await user.click(screen.getByRole("link", { name: "Default" }));

      await waitFor(() => {
        expect(
          screen.queryByRole("link", {
            name: "Unsaved collection: Collection",
          }),
        ).not.toBeInTheDocument();
      });

      // The row does not disappear wordlessly.
      await expect(
        screen.findByText("Collection draft discarded."),
      ).resolves.toBeInTheDocument();
      expect(createCollection).not.toHaveBeenCalled();
    });
  });
});

describe("sidebar collection reordering", () => {
  test("saved rows are always draggable and grow a grip without a toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expectDraggableSidebarRows(container);
    });
  });

  test("a pending collection draft is never draggable or a drop target", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(collectionAddButton());
      {
        const draft = await screen.findByRole("link", {
          name: "Unsaved collection: Collection",
        });

        expect(draft.closest(".sidebar-row")).toBeNull();
        expect(draft.getAttribute("draggable")).toBe("false");
      }

      expect(
        screen.queryByRole("button", { name: "Move Collection up" }),
      ).not.toBeInTheDocument();
      expect(
        requireElement(
          container.querySelector(
            '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
          ),
        ).querySelectorAll(".sidebar-ic--grip"),
      ).toHaveLength(2);
    });
  });

  test("a very long name keeps its full text in the title while it truncates", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const longName = mockLongCollectionName(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expectLongCollectionName(longName, container);
    });
  });

  test("grips take the icon slot so every icon shares one column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // Every reorderable row carries both the item icon and the grip; CSS
        // Shows one or the other in the same 22px box, so nothing shifts.
        catalogGroup = requireElement(
          container.querySelector(
            '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
          ),
        );

      expect(catalogGroup.querySelectorAll(".sidebar-row")).toHaveLength(2);

      for (const row of catalogGroup.querySelectorAll(".sidebar-row")) {
        expect(row.querySelector(".sidebar-ic--item")).not.toBeNull();
        expect(row.querySelector(".sidebar-ic--grip")).not.toBeNull();
      }

      // Plain rows keep their own icons and gain no wrapper or slot.
      expect(
        screen
          .getByRole("button", { name: "New collection" })
          .closest(".sidebar-row"),
      ).toBeNull();
      expect(
        screen
          .getByRole("link", { name: "Import / Export" })
          .closest(".sidebar-row"),
      ).toBeNull();
    });
  });

  describe("collection drag lifecycle", () => {
    test("the pointer leaving the rail does not end a drag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );
        // The dock holds the open layout for the whole gesture, so the drop
        // Targets and grips never vanish under the pointer.
        expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();

        // Dispatched natively — it does not bubble, so only a real dock exit
        // Delivers it, with the true outside target attached.
        act(() => {
          requireElement(
            container.querySelector(".sidebar-dock"),
          ).dispatchEvent(
            new MouseEvent("mouseleave", { relatedTarget: document.body }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );
        expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();
      });
    });

    test("blur does not end a drag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        // Focus moves out to the page, as a click on the table would do.
        act(() => {
          screen.getByTestId("page-anchor").focus();
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );
        expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();
      });
    });

    test("escape ends an active drag but keeps the rail usable", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );

        await user.keyboard("{Escape}");

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          false,
        );
        expect(container.querySelector(".sidebar-dock--open")).toBeNull();
        // A drag with no keyboard cursor must not eject focus onto the page.
        expect(document.activeElement).not.toBe(
          screen.getByTestId("page-anchor"),
        );
        expect(reorderCollections).not.toHaveBeenCalled();
      });
    });

    test("a click outside the rail ends an active drag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        act(() => {
          document.body.dispatchEvent(
            new Event("pointerdown", { bubbles: true }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          false,
        );
        expect(container.querySelector(".sidebar-dock--open")).toBeNull();
      });
    });
  });

  test("the first row cannot move up and the last cannot move down", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        screen.getByRole("button", { name: "Move Default up" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Move Archive down" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Move Default down" }),
      ).not.toBeDisabled();
    });
  });

  registerCollectionReorderTailTests();
});

describe("sidebar showcase reordering", () => {
  test("dropping one showcase onto another hands the provider the new order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(reorderShowcases).mockResolvedValue({
        showcases: [
          makeShowcase({ id: 2, name: "Vienna" }),
          makeShowcase({ id: 1, name: "Summer" }),
        ],
      });
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        summerRow = requireElement(
          screen.getByRole("link", { name: "Summer" }).closest(".sidebar-row"),
        ),
        viennaRow = requireElement(
          screen.getByRole("link", { name: "Vienna" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      act(() => {
        summerRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });

      await waitFor(() => {
        expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
      });
      await waitFor(() => {
        expect(showcaseLabels(container)).toStrictEqual([
          "Vienna",
          "Summer",
          "New showcase",
        ]);
      });
    });
  });

  test("the move buttons hand the provider the swapped order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderShowcases).mockResolvedValue({
        showcases: [
          makeShowcase({ id: 2, name: "Vienna" }),
          makeShowcase({ id: 1, name: "Summer" }),
        ],
      });
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.click(
          screen.getByRole("button", { name: "Move Vienna up" }),
        );

        await waitFor(() => {
          expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
        });
        await waitFor(() => {
          expect(showcaseLabels(container)).toStrictEqual([
            "Vienna",
            "Summer",
            "New showcase",
          ]);
        });
      }
    });
  });

  test("a drop that lands a showcase back where it started persists nothing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        summerRow = requireElement(
          screen.getByRole("link", { name: "Summer" }).closest(".sidebar-row"),
        ),
        viennaRow = requireElement(
          screen.getByRole("link", { name: "Vienna" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      act(() => {
        summerRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        // A negative clientY is above the (all-zero) rect midpoint, so the
        // Placement is "before" — Summer stays immediately ahead of Vienna.
        viennaRow.dispatchEvent(
          dragEvent("dragover", { clientY: -5, dataTransfer }),
        );
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("drop", { clientY: -5, dataTransfer }),
        );
      });

      expect(reorderShowcases).not.toHaveBeenCalled();
      expect(showcaseLabels(container)).toStrictEqual([
        "Summer",
        "Vienna",
        "New showcase",
      ]);
      // Nothing was asked of the server, so nothing is reported.
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(container.querySelector(".toast")).toBeNull();
    });
  });

  test("a newly created showcase appears as a normal draggable row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(showcaseAddButton());
      {
        const row = await screen.findByRole("link", { name: "Showcase" });

        expect(row.closest(".sidebar-row")).not.toBeNull();
        expect(row).not.toHaveClass("sidebar-link--pending");
      }
    });
  });
});

describe("sidebar reorder failures", () => {
  const FAILURE = "Couldn't save the new order — it was restored.";

  test("a failed move reports it and returns focus to the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderCollections).mockRejectedValue(
        new Error("The server is unreachable."),
      );
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.click(
          screen.getByRole("button", { name: "Move Default down" }),
        );

        // One failed request, one message (findByRole refuses a second match),
        // And focus lands on the moved row's link rather than a dead button.
        await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
          FAILURE,
        );

        await waitFor(() => {
          expect(screen.getByRole("link", { name: "Default" })).toHaveFocus();
        });

        expect(collectionLabels(container)).toStrictEqual([
          "All notes",
          "Default",
          "Archive",
          "New collection",
          "Import / Export",
        ]);
      }
    });
  });

  test("a failed shift+↑/↓ jump reports it and keeps focus on the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderCollections).mockRejectedValue(
        new Error("The server is unreachable."),
      );
      await renderSidebar(CATALOG_ROUTES.collection(2));

      await user.keyboard("{b}"); // Archive
      await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );

      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Archive" })).toHaveFocus();
      });
    });
  });

  test("a failed showcase drop reports it and returns focus to the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(reorderShowcases).mockRejectedValue(
        new Error("The server is unreachable."),
      );
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        summerRow = requireElement(
          screen.getByRole("link", { name: "Summer" }).closest(".sidebar-row"),
        ),
        viennaRow = requireElement(
          screen.getByRole("link", { name: "Vienna" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      act(() => {
        summerRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );

      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Summer" })).toHaveFocus();
      });

      expect(showcaseLabels(container)).toStrictEqual([
        "Summer",
        "Vienna",
        "New showcase",
      ]);
    });
  });

  test("a late failure leaves focus where the collector moved it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const rejectMove = mockPendingCollectionReorderFailure(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        deferRow = requireElement(
          screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
        ),
        archiveRow = requireElement(
          screen.getByRole("link", { name: "Archive" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      dragCollectionReorder(deferRow, archiveRow, dataTransfer);

      // The request hangs; the collector moves on to the page. The rejection
      // Must report without yanking focus back into the rail.
      screen.getByTestId("page-anchor").focus();
      act(() => {
        rejectMove(new Error("The server is unreachable."));
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );
      expect(screen.getByTestId("page-anchor")).toHaveFocus();
      expect(collectionLabels(container)).toStrictEqual([
        "All notes",
        "Default",
        "Archive",
        "New collection",
        "Import / Export",
      ]);
    });
  });

  test("a reorder skipped while one is in flight reports nothing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        rejectMove = mockPendingCollectionReorderFailure();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(screen.getByRole("button", { name: "Move Archive up" }));
      // The first request is still in flight, so this second move is skipped
      // And must not report a failure of its own.
      await user.click(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      expect(reorderCollections).toHaveBeenCalledTimes(1);

      act(() => {
        rejectMove(new Error("The server is unreachable."));
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );
      expect(reorderCollections).toHaveBeenCalledTimes(1);
    });
  });

  test("a successful move raises no message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderCollections).mockResolvedValue({
        collections: [
          makeCollection({ id: 2, name: "Archive" }),
          makeCollection({ id: 1, name: "Default" }),
        ],
      });
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.click(
          screen.getByRole("button", { name: "Move Archive up" }),
        );

        await waitFor(() => {
          expect(collectionLabels(container)).toStrictEqual([
            "All notes",
            "Archive",
            "Default",
            "New collection",
            "Import / Export",
          ]);
        });

        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        // The LocationProbe's <output> is the only status role here; no toast
        // Card joined it.
        expect(container.querySelector(".toast")).toBeNull();
      }
    });
  });
});
