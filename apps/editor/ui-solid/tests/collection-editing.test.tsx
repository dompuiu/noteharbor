/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, eslint/one-var, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Collection editing integration tests drive router, API mocks, confirmation dialogs and focus flows. */
import {
  createRouter,
  defineRoutes,
  memoryHistory,
  useLocation,
} from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@solidjs/testing-library";
import CollectionScreen from "../src/components/collection-screen";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import solidHarness from "./support/solid-harness";
import toastModule from "../src/components/toast";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});
vi.mock("../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./support/solid-virtualizer");
  return { default: virtualizerModule.default };
});

const {
    createCollection,
    deleteCollection,
    getCollections,
    getNotes,
    getTags,
    renameCollection,
  } = apiModule,
  { CollectionsProvider, useCollections } = collectionsModule,
  { CATALOG_ROUTES, NEW_COLLECTION_ID } = routesModule,
  { ToastProvider } = toastModule,
  { makeCollection } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  VIEW_PATH = "/catalog/collections/:id/:mode",
  DEFAULT_SETTLE_TICKS = 4,
  LOADED_SETTLE_TICKS = 6,
  // oxlint-disable-next-line no-magic-numbers -- Three spaces trim to an empty collection name.
  WHITESPACE = " ".repeat(3),
  emptyError = function emptyError(): Error {
    // eslint-disable-next-line unicorn/error-message -- A blank server message exercises the fallback copy.
    return new Error("");
  },
  makeCollections =
    function makeCollections(): readonly DomainTypes.Collection[] {
      return [
        makeCollection({ id: 1, name: "Default", note_count: 0 }),
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
      ];
    },
  delay = async function delay(milliseconds: number): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, milliseconds);
    });
  },
  settle = async function settle(times = DEFAULT_SETTLE_TICKS): Promise<void> {
    for (let index = 0; index < times; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- Settling crosses one macrotask per tick in order.
      await Promise.resolve();
      // oxlint-disable-next-line no-await-in-loop -- Settling crosses one macrotask per tick in order.
      await delay(0);
      flushStagedWrites();
    }
    await resolveStagedWrites();
    flushStagedWrites();
  },
  setupApi = function setupApi(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    vi.mocked(getCollections).mockResolvedValue({
      collections: [...makeCollections()],
    });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <output data-testid="location">
        {location.pathname}
        {location.search}
        {location.hash}
      </output>
    );
  },
  PendingProbe = function PendingProbe(): JSX.Element {
    const context = useCollections();
    return (
      <output data-testid="pending">
        {context.pendingCollection?.name ?? ""}
      </output>
    );
  },
  RouterChildren = function RouterChildren(
    properties: Readonly<{ children?: ReadonlyContent }>,
  ): JSX.Element {
    return <>{properties.children}</>;
  },
  EmptyHome = function EmptyHome(): JSX.Element {
    return <div data-testid="collections-home">Collections home</div>;
  },
  renderAt = function renderAt(
    path: string,
    mode: "edit" | "view" = "view",
  ): ReturnType<typeof render> {
    const Page = function Page(): JSX.Element {
        return (
          <ToastProvider>
            <CollectionsProvider>
              <LocationProbe />
              <PendingProbe />
              <CollectionScreen mode={mode} />
            </CollectionsProvider>
          </ToastProvider>
        );
      },
      Router = createRouter({
        history: memoryHistory(path),
        routes: defineRoutes([
          { component: EmptyHome, path: "/catalog/collections" },
          { component: Page, path: VIEW_PATH },
        ]),
        scrollRestoration: false,
      });
    return render(() => <Router>{RouterChildren}</Router>);
  },
  waitLoaded = async function waitLoaded(): Promise<void> {
    await settle(LOADED_SETTLE_TICKS);
    await waitFor(() => {
      expect(
        screen.queryByText("Reading the notes stored on this device."),
      ).toBeNull();
    });
    flushStagedWrites();
  },
  openCollectionMenu = async function openCollectionMenu(): Promise<void> {
    fireEvent.click(screen.getByRole("button", { name: "Collection actions" }));
    await settle();
  },
  requireValue = function requireValue<Value>(
    value: Value | null | undefined,
  ): Value {
    if (value === null || value === undefined) {
      throw new Error("Expected value");
    }
    return value;
  };

describe("collection view header actions", () => {
  test("shows the title row heading with rename and delete menu actions", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderAt(CATALOG_ROUTES.collection(1));
    await waitLoaded();

    const heading = screen.getByRole("heading", { name: "Default" });

    expect(heading).toBeInTheDocument();
    expect(heading.closest(".collection-title-row")).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "Rename collection: Default" }),
    ).toHaveClass("collection-title-button");
    expect(
      document.querySelector(
        ".collection-screen > section.screen-stack > .screen-body",
      ),
    ).not.toBeNull();

    await openCollectionMenu();

    expect(
      screen.getByRole("menuitem", { name: "Rename" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    ).toBeInTheDocument();

    rendered.unmount();
  });

  test("shows the not-found panel for an invalid collection id without loading notes", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderAt("/catalog/collections/not-a-number/view");
    await waitLoaded();

    expect(screen.getByText("Collection not found.")).toBeInTheDocument();
    expect(getNotes).not.toHaveBeenCalled();

    rendered.unmount();
  });

  test("renames inline from Enter, Save, Cancel and Escape and keeps errors visible", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(renameCollection).mockResolvedValue({
      collection: makeCollection({ id: 1, name: "Renamed" }),
    });
    const rendered = renderAt(CATALOG_ROUTES.collection(1));
    await waitLoaded();

    fireEvent.click(
      screen.getByRole("button", { name: "Rename collection: Default" }),
    );
    await settle();

    let input = screen.getByRole("textbox", { name: "Collection name" });

    expect(input).toHaveValue("Default");
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(input, { key: "x" });
    fireEvent.input(input, { target: { value: "  Renamed  " } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();
    await waitFor(() => {
      expect(renameCollection).toHaveBeenCalledWith(1, "Renamed");
    });

    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    ).toHaveFocus();

    fireEvent.click(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    );
    await settle();
    input = screen.getByRole("textbox", { name: "Collection name" });

    expect(
      [...requireValue(input.closest("form")).querySelectorAll("button")].map(
        (button) => button.textContent.trim(),
      ),
    ).toStrictEqual(["Save", "Cancel"]);

    fireEvent.input(input, { target: { value: "Changed" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(renameCollection).toHaveBeenCalledTimes(2);
    expect(renameCollection).toHaveBeenLastCalledWith(1, "Changed");

    fireEvent.click(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    );
    await settle();
    input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: "Cancel me" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await settle();

    expect(renameCollection).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    ).toHaveFocus();

    fireEvent.click(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    );
    await settle();
    input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: "Escape me" } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Escape" });
    await settle();

    expect(renameCollection).toHaveBeenCalledTimes(2);

    fireEvent.click(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    );
    await settle();
    input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: WHITESPACE } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A collection name is required.",
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("A collection name is required.");

    fireEvent.input(input, { target: { value: "Renamed" } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();

    expect(renameCollection).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    ).toBeInTheDocument();

    vi.mocked(renameCollection).mockRejectedValueOnce(
      new Error("A collection with that name already exists."),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Rename collection: Renamed" }),
    );
    await settle();
    input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: "Taken" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "A collection with that name already exists.",
    );
    expect(
      screen.getByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();

    rendered.unmount();
  });

  test("cancels inline rename on Escape after focus leaves the field", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderAt(CATALOG_ROUTES.collection(1));
    await waitLoaded();
    fireEvent.click(
      screen.getByRole("button", { name: "Rename collection: Default" }),
    );
    await settle();
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: "Abandoned" } });
    flushStagedWrites();
    input.blur();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(renameCollection).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Rename collection: Default" }),
    ).toHaveFocus();

    rendered.unmount();
  });

  test("handles inline delete confirmation, cancel focus, next route and failures", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderAt(CATALOG_ROUTES.collection(1));
    await waitLoaded();

    await openCollectionMenu();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    );
    await settle();
    const cancelDialog = screen.getByRole("dialog", {
      name: 'Delete "Default"?',
    });

    expect(cancelDialog).toHaveTextContent(
      "This removes the collection and all of its notes. This cannot be undone.",
    );

    fireEvent.click(
      within(cancelDialog).getByRole("button", { name: "Cancel" }),
    );
    await settle();

    expect(deleteCollection).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Rename collection: Default" }),
    ).toHaveFocus();

    await openCollectionMenu();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    );
    await settle();
    vi.mocked(deleteCollection).mockResolvedValueOnce({
      collection: makeCollection(),
    });
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
    });

    rendered.unmount();

    setupApi();
    vi.mocked(deleteCollection).mockRejectedValueOnce(
      new Error("delete failed"),
    );
    const failing = renderAt(CATALOG_ROUTES.collection(1));
    await waitLoaded();
    await openCollectionMenu();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await settle();

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "delete failed",
    );

    failing.unmount();

    setupApi();
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(deleteCollection).mockResolvedValueOnce({
      collection: makeCollection(),
    });
    const last = renderAt(CATALOG_ROUTES.collection(1));
    await waitLoaded();
    await openCollectionMenu();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("collections-home")).toBeInTheDocument();
    });

    last.unmount();
  });

  test("starts inline rename from the e shortcut and ignores Escape while saving", async () => {
    expect.hasAssertions();

    setupApi();
    const renamed = Promise.withResolvers<{
      readonly collection: DomainTypes.Collection;
    }>();
    vi.mocked(renameCollection).mockImplementationOnce(
      async () => renamed.promise,
    );
    const rendered = renderAt(CATALOG_ROUTES.collection(1));
    await waitLoaded();

    fireEvent.keyDown(document.body, { key: "e" });
    await settle();
    const input = screen.getByRole("textbox", { name: "Collection name" });

    expect(input).toHaveValue("Default");

    fireEvent.input(input, { target: { value: "Renamed" } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();

    fireEvent.keyDown(input, { key: "Escape" });
    await settle();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(
      screen.getByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();

    renamed.resolve({
      collection: makeCollection({ id: 1, name: "Renamed" }),
    });
    await settle();

    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).toBeNull();

    rendered.unmount();
  });
});

describe("collection edit screen", () => {
  test("focuses the title field, hides Add note, saves, cancels and handles Escape", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(renameCollection).mockResolvedValue({
      collection: makeCollection({ id: 2, name: "Renamed" }),
    });
    const rendered = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();

    const input = screen.getByRole("textbox", { name: "Collection name" });

    expect(input).toHaveValue("Archive");
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(input, { key: "x" });

    expect(screen.queryByRole("button", { name: "Add note" })).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Delete collection" })
        .closest(".inline-actions"),
    ).not.toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.input(input, { target: { value: "  Renamed  " } });
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled();

    fireEvent.blur(input);
    flushStagedWrites();

    expect(input).toHaveValue("Renamed");

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();
    await waitFor(() => {
      expect(renameCollection).toHaveBeenCalledWith(2, "Renamed");
    });
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
    });

    rendered.unmount();

    setupApi();
    vi.mocked(renameCollection).mockResolvedValue({
      collection: makeCollection({ id: 2, name: "Renamed" }),
    });
    const cancelled = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();
    let cancelInput = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(cancelInput, { target: { value: "Changed" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await settle();

    expect(renameCollection).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
    });
    cancelled.unmount();

    setupApi();
    const escaped = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();
    cancelInput = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.keyDown(cancelInput, { key: "Escape" });
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
    });
    escaped.unmount();

    setupApi();
    const bodyEscaped = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();
    fireEvent.blur(screen.getByRole("textbox", { name: "Collection name" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
    });
    bodyEscaped.unmount();
  });

  test("deletes from the heading after confirmation and surfaces failures", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(deleteCollection).mockResolvedValueOnce({
      collection: makeCollection(),
    });
    const rendered = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();

    fireEvent.click(screen.getByRole("button", { name: "Delete collection" }));
    await settle();
    const cancelDialog = screen.getByRole("dialog", {
      name: 'Delete "Archive"?',
    });
    fireEvent.click(
      within(cancelDialog).getByRole("button", { name: "Cancel" }),
    );
    await settle();

    expect(deleteCollection).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete collection" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await settle();

    expect(deleteCollection).toHaveBeenCalledWith(2);

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/1/view",
      );
    });
    rendered.unmount();

    setupApi();
    vi.mocked(deleteCollection).mockRejectedValueOnce(emptyError());
    const failed = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Delete collection" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await settle();

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "Could not delete the collection.",
    );

    failed.unmount();
  });

  test("ignores Escape in edit mode while a save is pending", async () => {
    expect.hasAssertions();

    setupApi();
    const renamed = Promise.withResolvers<{
      readonly collection: DomainTypes.Collection;
    }>();
    vi.mocked(renameCollection).mockImplementationOnce(
      async () => renamed.promise,
    );
    const rendered = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: "Renamed" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/catalog/collections/2/edit",
    );

    renamed.resolve({
      collection: makeCollection({ id: 2, name: "Renamed" }),
    });
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/catalog/collections/2/view",
    );

    rendered.unmount();
  });

  test("does not save an edit while the delete confirmation is open", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: "Renamed" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Delete collection" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(renameCollection).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();

    rendered.unmount();
  });

  test("validates an empty edit name and handles empty-name saves", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderAt(CATALOG_ROUTES.collectionEdit(2), "edit");
    await waitLoaded();
    await settle();
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: WHITESPACE } });
    flushStagedWrites();
    fireEvent.blur(input);
    flushStagedWrites();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A collection name is required.",
    );

    fireEvent.keyDown(input, { key: "Enter" });
    await settle();

    expect(renameCollection).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await settle();
    rendered.unmount();
  });
});

describe("new collection draft screen", () => {
  test("focuses the draft field, updates the pending row, saves and navigates", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(createCollection).mockResolvedValue({
      collection: makeCollection({ id: 5, name: "Winter" }),
    });
    const rendered = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();

    const input = screen.getByRole("textbox", { name: "Collection name" });

    expect(input).toHaveValue("Collection");
    expect(document.activeElement).toBe(input);
    expect(screen.getByTestId("pending")).toHaveTextContent("Collection");
    expect(
      screen.queryByRole("button", { name: "Delete collection" }),
    ).toBeNull();
    expect(getNotes).not.toHaveBeenCalled();
    expect(
      [...requireValue(input.closest("form")).querySelectorAll("button")].map(
        (button) => button.textContent.trim(),
      ),
    ).toStrictEqual(["Save", "Cancel"]);

    fireEvent.input(input, { target: { value: "Winter" } });
    flushStagedWrites();

    expect(screen.getByTestId("pending")).toHaveTextContent("Winter");

    fireEvent.keyDown(input, { key: "x" });

    expect(createCollection).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    await settle();

    expect(createCollection).toHaveBeenCalledWith("Winter");

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/5/view",
      );
    });

    rendered.unmount();
  });

  test("passes the default name as undefined, validates empty names and shows save errors", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(createCollection).mockResolvedValue({
      collection: makeCollection({ id: 6, name: "Collection" }),
    });
    const defaultName = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(createCollection).toHaveBeenCalledWith(undefined);

    defaultName.unmount();

    setupApi();
    const emptyName = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: WHITESPACE } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A collection name is required.",
    );
    expect(createCollection).not.toHaveBeenCalled();

    emptyName.unmount();

    setupApi();
    vi.mocked(createCollection).mockRejectedValueOnce(emptyError());
    const failed = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "Could not save the collection.",
    );

    failed.unmount();
  });

  test("cancels and escapes to discard the draft with a toast and lands on the last collection", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.input(input, { target: { value: "Draft" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
    });

    await expect(
      screen.findByText("Collection draft discarded."),
    ).resolves.toBeInTheDocument();

    rendered.unmount();

    setupApi();
    const escaped = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();
    const escapeInput = screen.getByRole("textbox", {
      name: "Collection name",
    });
    fireEvent.keyDown(escapeInput, { key: "Escape" });
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
    });
    escaped.unmount();
  });

  test("shows the save disabled state while creating and defaults the fallback name", async () => {
    expect.hasAssertions();

    setupApi();
    const created = Promise.withResolvers<{
      readonly collection: DomainTypes.Collection;
    }>();
    vi.mocked(createCollection).mockImplementationOnce(
      async () => created.promise,
    );
    const rendered = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    created.resolve({
      collection: makeCollection({ id: 8, name: "Collection" }),
    });
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/8/view",
      );
    });
    rendered.unmount();
  });
});

describe("new collection save validation", () => {
  test("reports the save fallback when the created id is not an integer", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(createCollection).mockResolvedValueOnce({
      collection: makeCollection({ id: Number.NaN, name: "Broken" }),
    });
    const rendered = renderAt(
      CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      "edit",
    );
    await waitLoaded();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "Could not save the collection.",
    );

    rendered.unmount();
  });
});
