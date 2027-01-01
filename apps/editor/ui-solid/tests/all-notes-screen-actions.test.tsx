/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn/prefer-global-this, vitest/max-expects -- All notes screen integration tests drive router, API mocks, overlays, filters, find, sort, slideshow and row action flows. */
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
import AllNotesScreen from "../src/components/all-notes-screen";
import type { JSX } from "@solidjs/web";
import allNotesColumnsModule from "../src/lib/all-notes-columns";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import requireElement from "./support/dom";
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
vi.mock("../src/components/note-edit-form", () => {
  const CLOSE_INTENT = "close",
    MockNoteEditForm = function MockNoteEditForm(properties: {
      readonly cancelLabel?: string;
      readonly noteId?: number | string;
      readonly onCancel?: () => void;
      readonly onDirtyChange?: (isDirty: boolean) => void;
      readonly onImagePreviewChange?: (isOpen: boolean) => void;
      readonly onSaveSuccess?: (result: { readonly intent: string }) => void;
      readonly overlay?: boolean;
      readonly selectedCollectionId?: number;
      readonly shortcutsDisabled?: boolean;
      readonly showCounter?: boolean;
    }): JSX.Element {
      return (
        <div
          data-selected-collection-id={String(properties.selectedCollectionId)}
          data-shortcuts-disabled={String(
            properties.shortcutsDisabled ?? false,
          )}
          data-testid="editor"
          data-note-id={String(properties.noteId)}
        >
          <button
            onClick={() => properties.onDirtyChange?.(true)}
            type="button"
          >
            Make dirty
          </button>
          <button
            onClick={() => properties.onDirtyChange?.(false)}
            type="button"
          >
            Make clean
          </button>
          <button
            onClick={() => properties.onImagePreviewChange?.(true)}
            type="button"
          >
            Open preview
          </button>
          <button
            onClick={() => properties.onImagePreviewChange?.(false)}
            type="button"
          >
            Close preview
          </button>
          <button
            onClick={() => {
              properties.onSaveSuccess?.({ intent: CLOSE_INTENT });
            }}
            type="button"
          >
            Save editor
          </button>
          <button
            onClick={() => properties.onSaveSuccess?.({ intent: "stay" })}
            type="button"
          >
            Save stay
          </button>
          <button onClick={() => properties.onCancel?.()} type="button">
            Cancel editor
          </button>
        </div>
      );
    };
  return { default: MockNoteEditForm };
});

const {
    deleteNote,
    getAllNotes,
    getCollections,
    getNote,
    getNotes,
    moveNotes,
  } = apiModule,
  { CollectionsProvider, useCollections } = collectionsModule,
  { ToastProvider } = toastModule,
  { makeCollection, makeNote, makeTag } = fixturesModule,
  detailNote = function detailNote(
    id: number,
    notes: string,
  ): { readonly note: ReturnType<typeof makeNote> } {
    return {
      note: makeNote({
        collection_id: 1,
        collection_name: "Default",
        denomination: "One Leu",
        id,
        notes,
      }),
    };
  },
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  { allNotesTableStateStorageKey } = allNotesColumnsModule,
  DEFAULT_SETTLE_TIMES = 4,
  LOADED_SETTLE_TIMES = 5,
  EXPECTED_NOTE_ROWS = 3,
  isEnabledLabeledCheckbox = function isEnabledLabeledCheckbox(
    input: HTMLElement,
  ): boolean {
    if (!(input instanceof HTMLInputElement) || input.disabled) {
      return false;
    }
    return (input.closest("label")?.textContent ?? "").length > 0;
  },
  firstEnabledLabeledCheckbox = function firstEnabledLabeledCheckbox():
    | HTMLElement
    | undefined {
    return screen
      .getAllByRole("checkbox")
      .find((input: HTMLElement): boolean => isEnabledLabeledCheckbox(input));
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
  RefreshCollectionsProbe = function RefreshCollectionsProbe(): JSX.Element {
    const collections = useCollections();
    return (
      <button
        onClick={(): void => {
          void collections.refreshCollections();
        }}
        type="button"
      >
        Refresh collections
      </button>
    );
  },
  CollectionCountsProbe = function CollectionCountsProbe(): JSX.Element {
    const collections = useCollections();
    return (
      <output data-testid="collection-counts">
        {collections.collections
          .map((collection) => `${collection.id}:${collection.note_count}`)
          .join(",")}
      </output>
    );
  },
  Page = function Page(): JSX.Element {
    return (
      <ToastProvider>
        <CollectionsProvider>
          <LocationProbe />
          <RefreshCollectionsProbe />
          <CollectionCountsProbe />
          <AllNotesScreen />
        </CollectionsProvider>
      </ToastProvider>
    );
  },
  settleOnce = async function settleOnce(): Promise<void> {
    await Promise.resolve();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    flushStagedWrites();
  },
  settleStep = async function settleStep(remaining: number): Promise<void> {
    if (remaining <= 0) {
      return;
    }
    await settleOnce();
    await settleStep(remaining - 1);
  },
  settle = async function settle(times = DEFAULT_SETTLE_TIMES): Promise<void> {
    await settleStep(times);
    await resolveStagedWrites();
    flushStagedWrites();
  },
  renderScreen = function renderScreen(
    path = "/catalog/all-notes",
  ): ReturnType<typeof render> {
    const Router = createRouter({
      history: memoryHistory(path),
      routes: defineRoutes([{ component: Page, path: "*" }]),
      scrollRestoration: false,
    });
    return render(() => {
      const content = (
        <Router>
          {(
            properties: Readonly<{ children?: ReadonlyContent }>,
          ): JSX.Element => {
            const { children } = properties;
            return <>{children}</>;
          }}
        </Router>
      );
      return content;
    });
  },
  setupApi = function setupApi(): void {
    vi.clearAllMocks();
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
        makeCollection({ id: 2, name: "Archive", note_count: 1 }),
      ],
    });
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [
        makeNote({
          catalog_number: "Fr. 1",
          collection_id: 1,
          collection_name: "Default",
          collection_order: 1,
          denomination: "One Leu",
          display_order: 1,
          id: 1,
          serial: "SER-1",
          tags: [makeTag({ id: 1, name: "silver" })],
        }),
        makeNote({
          catalog_number: "Fr. 2",
          collection_id: 1,
          collection_name: "Default",
          collection_order: 1,
          denomination: "Two Leu",
          display_order: 2,
          id: 2,
          serial: "SER-2",
        }),
        makeNote({
          catalog_number: "Fr. 3",
          collection_id: 2,
          collection_name: "Archive",
          collection_order: 2,
          denomination: "Three Lei",
          display_order: 1,
          id: 3,
          serial: "SER-3",
          tags: [makeTag({ id: 2, name: "rare" })],
        }),
      ],
    });
  },
  notifyWidthObservers = function notifyWidthObservers(): void {
    flushStagedWrites();
    const scroller = document.querySelector(".table-scroll-x");
    if (!scroller) {
      return;
    }
    for (const observer of fakeResizeObserver.instances) {
      if (observer.observed.includes(scroller)) {
        observer.notify();
      }
    }
    flushStagedWrites();
  },
  waitLoaded = async function waitLoaded(): Promise<void> {
    await settle(LOADED_SETTLE_TIMES);
    await waitFor(() => {
      expect(screen.queryByText("Loading notes…")).toBeNull();
    });
    notifyWidthObservers();
  },
  pressEscapeOnDetachedInput = function pressEscapeOnDetachedInput(): void {
    const input = document.createElement("input");
    document.body.append(input);
    fireEvent.keyDown(input, { key: "Escape" });
    input.remove();
  },
  focusOneLeuRow = function focusOneLeuRow(): HTMLElement {
    const row = requireElement(screen.getByText("One Leu").closest("tr"));
    row.focus();
    flushStagedWrites();
    return row;
  };

describe("all notes screen actions", () => {
  test("covers loading, empty library and import link", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getAllNotes).mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
      return { notes: [] };
    });
    const rendered = renderScreen();

    expect(screen.getByText("Loading notes…")).toBeInTheDocument();

    await waitLoaded();

    expect(screen.getByText("No notes yet")).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Import / Export" }).length,
    ).toBeGreaterThan(0);

    rendered.unmount();
  });

  test("retries a failed notes load", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getAllNotes)
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({
        notes: [
          makeNote({
            collection_id: 1,
            collection_name: "Default",
            denomination: "Recovered",
            id: 9,
          }),
        ],
      });
    const rendered = renderScreen();
    await waitLoaded();

    expect(screen.getByText("Couldn’t load notes.")).toBeInTheDocument();
    expect(screen.getByText("boom")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitLoaded();

    expect(screen.getByText("Recovered")).toBeInTheDocument();

    rendered.unmount();
  });

  test("offers non-order row options without reorder actions", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    const rendered = renderScreen();
    await waitLoaded();

    expect(
      screen.getByRole("columnheader", { name: "ACTIONS" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Actions for One Leu" }),
    );
    await settle();

    const menu = screen.getByRole("menu", { name: "Actions for One Leu" }),
      items = within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent.trim());

    expect(items).toStrictEqual([
      "Open",
      "Edit",
      "Copy details",
      "Move to…",
      "Delete",
    ]);

    fireEvent.click(within(menu).getByRole("menuitem", { name: "Edit" }));
    await settle();

    expect(screen.getByTestId("editor")).toHaveAttribute("data-note-id", "1");

    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();
    fireEvent.click(
      screen.getByRole("button", { name: "Actions for One Leu" }),
    );
    await settle();
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to…" }));
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Move note" }),
    ).toBeInTheDocument();

    rendered.unmount();
  });

  test("row shortcuts open actions, edit, copy, delete and add a note", async () => {
    expect.hasAssertions();

    setupApi();
    const clipboardWrite = vi.fn<(text: string) => Promise<void>>();
    clipboardWrite.mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    const rendered = renderScreen();
    await waitLoaded();

    expect(screen.getByRole("button", { name: "Add note" })).toHaveAttribute(
      "data-shortcut",
      "a",
    );

    fireEvent.keyDown(focusOneLeuRow(), { key: "o" });
    await settle();

    expect(
      screen.getByRole("menu", { name: "Actions for One Leu" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await settle();

    expect(
      screen.queryByRole("menu", { name: "Actions for One Leu" }),
    ).toBeNull();

    fireEvent.keyDown(focusOneLeuRow(), { key: "e" });
    await settle();

    expect(screen.getByTestId("editor")).toHaveAttribute("data-note-id", "1");

    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();
    fireEvent.keyDown(focusOneLeuRow(), { key: "c" });
    await settle();

    expect(clipboardWrite).toHaveBeenCalledWith(
      "One Leu\t\tFr. 1\t\t\t\tSER-1\t\tsilver\t",
    );

    fireEvent.keyDown(focusOneLeuRow(), { key: "d" });
    await settle();
    {
      const dialog = screen.getByRole("dialog", {
        name: "Delete Fr. 1 · One Leu?",
      });
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await settle();
    }

    expect(deleteNote).not.toHaveBeenCalled();

    fireEvent.keyDown(focusOneLeuRow(), { key: "a" });
    await settle();

    expect(screen.getByTestId("editor")).toHaveAttribute(
      "data-note-id",
      "undefined",
    );

    rendered.unmount();
  });

  test("copies note details and reports clipboard failures", async () => {
    expect.hasAssertions();

    setupApi();
    const clipboardWrite = vi.fn<(text: string) => Promise<void>>();
    clipboardWrite.mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    const rendered = renderScreen();
    await waitLoaded();
    // Escape with no row or filter clears nothing and leaves the screen open.
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(
      screen.getByRole("heading", { name: "All notes" }),
    ).toBeInTheDocument();

    const actionsButton = screen.getByRole("button", {
      name: "Actions for One Leu",
    });
    fireEvent.click(actionsButton);
    await settle();
    fireEvent.click(
      within(
        screen.getByRole("menu", { name: "Actions for One Leu" }),
      ).getByRole("menuitem", { name: "Copy details" }),
    );
    await settle();

    expect(clipboardWrite).toHaveBeenCalledWith(
      "One Leu\t\tFr. 1\t\t\t\tSER-1\t\tsilver\t",
    );
    await expect(
      screen.findByText("Note details copied"),
    ).resolves.toBeInTheDocument();

    clipboardWrite.mockRejectedValueOnce(new Error("clipboard fail"));
    fireEvent.click(actionsButton);
    await settle();
    fireEvent.click(
      within(
        screen.getByRole("menu", { name: "Actions for One Leu" }),
      ).getByRole("menuitem", { name: "Copy details" }),
    );
    await settle();

    await expect(
      screen.findByText("clipboard fail"),
    ).resolves.toBeInTheDocument();

    rendered.unmount();
  });

  test("deletes a note with cancel, failure and success", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(deleteNote).mockResolvedValue({ note: makeNote() });
    const rendered = renderScreen();
    await waitLoaded();

    const openDelete = async function openDelete(): Promise<void> {
      fireEvent.click(
        screen.getByRole("button", { name: "Actions for One Leu" }),
      );
      await settle();
      fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
      await settle();
    };

    await openDelete();
    fireEvent.click(
      within(
        screen.getByRole("dialog", { name: "Delete Fr. 1 · One Leu?" }),
      ).getByRole("button", { name: "Cancel" }),
    );
    await settle();

    expect(deleteNote).not.toHaveBeenCalled();
    expect(screen.getByText("One Leu")).toBeInTheDocument();

    vi.mocked(deleteNote).mockRejectedValueOnce(new Error("delete fail"));
    await openDelete();
    fireEvent.click(
      within(
        screen.getByRole("dialog", { name: "Delete Fr. 1 · One Leu?" }),
      ).getByRole("button", { name: "Delete" }),
    );
    await settle();

    await expect(screen.findByText("delete fail")).resolves.toBeInTheDocument();

    vi.mocked(deleteNote).mockResolvedValueOnce({ note: makeNote() });
    await openDelete();
    fireEvent.click(
      within(
        screen.getByRole("dialog", { name: "Delete Fr. 1 · One Leu?" }),
      ).getByRole("button", { name: "Delete" }),
    );
    await settle();

    await expect(
      screen.findByText("Note deleted"),
    ).resolves.toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Delete Fr. 1 · One Leu?" }),
    ).toBeNull();
    expect(deleteNote).toHaveBeenLastCalledWith(1, 1);

    rendered.unmount();
  });

  test("moves notes, updates collection counts, stays and navigates", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(moveNotes).mockResolvedValue({ notes: [] });
    const rendered = renderScreen();
    await waitLoaded();

    const openMove = async function openMove(): Promise<void> {
      fireEvent.click(
        screen.getByRole("button", { name: "Actions for One Leu" }),
      );
      await settle();
      fireEvent.click(screen.getByRole("menuitem", { name: "Move to…" }));
      await settle();
    };
    const submitMove = async function submitMove(): Promise<void> {
      fireEvent.submit(
        requireElement(document.querySelector(".move-dialog-form")),
      );
      await settle();
    };

    await openMove();
    let dialog = screen.getByRole("dialog", { name: "Move note" });
    fireEvent.click(
      within(dialog).getByRole("combobox", { name: "Collection" }),
    );
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Default" }));
    await settle();
    await submitMove();

    expect(moveNotes).not.toHaveBeenCalled();
    expect(screen.getByTestId("collection-counts")).toHaveTextContent(
      "1:2,2:1",
    );
    expect(screen.queryByRole("dialog", { name: "Move note" })).toBeNull();

    await openMove();
    dialog = screen.getByRole("dialog", { name: "Move note" });
    fireEvent.click(
      within(dialog).getByRole("checkbox", {
        name: "Show Archive after moving",
      }),
    );
    flushStagedWrites();
    await submitMove();
    await waitLoaded();

    expect(moveNotes).toHaveBeenCalledWith({
      ids: [1],
      position: { mode: "end", referenceId: undefined },
      sourceCollectionId: 1,
      targetCollectionId: 2,
    });
    await expect(
      screen.findByText("Moved to Archive."),
    ).resolves.toBeInTheDocument();
    expect(screen.getByTestId("collection-counts")).toHaveTextContent(
      "1:1,2:2",
    );
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/catalog/all-notes",
    );

    vi.mocked(moveNotes).mockClear();
    await openMove();
    await submitMove();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2",
      );
    });

    expect(moveNotes).toHaveBeenCalledTimes(1);

    rendered.unmount();
  });

  test("retries a failed collections load", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getCollections)
      .mockRejectedValueOnce(new Error("collections down"))
      .mockResolvedValueOnce({
        collections: [
          makeCollection({ id: 1, name: "Default", note_count: 1 }),
        ],
      });
    const rendered = renderScreen();
    await waitLoaded();

    expect(screen.getByText("collections down")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitLoaded();

    expect(
      screen.getByRole("heading", { name: "All notes" }),
    ).toBeInTheDocument();

    rendered.unmount();
  });

  test("applies collection filter query and clears filters", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen(
      "/catalog/all-notes?collection=1&fc=serial%3AZZZ",
    );
    await waitLoaded();

    expect(
      screen.getByText("No notes match these filters."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No notes in Default match every filter in this view."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/catalog/all-notes",
    );
    expect(screen.getByText("One Leu")).toBeInTheDocument();

    rendered.unmount();
  });

  test("sorts, filters, toggles columns, finds, resets, remembers state and keyboard help", async () => {
    expect.hasAssertions();

    setupApi();
    localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortDirection: "desc",
        sortKey: "serial",
        visibleColumnKeys: [
          "catalog_number",
          "denomination",
          "grade",
          "serial",
          "tags",
        ],
      }),
    );
    const rendered = renderScreen("/catalog/all-notes?collection=1");
    await waitLoaded();

    // Remembered sort applies, and collection scope narrows rows.
    expect(
      screen.getByRole("columnheader", { name: /Serial/ }),
    ).toHaveAttribute("aria-sort", "descending");
    expect(screen.queryByText("Three Lei")).toBeNull();
    expect(
      screen.getAllByText(/2 of 3 notes across 2 collections/).length,
    ).toBeGreaterThan(0);

    // Collection picker changes scope.
    fireEvent.click(screen.getByRole("combobox", { name: "Collection" }));
    await settle();
    fireEvent.click(screen.getByRole("option", { name: /Archive/ }));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("collection=2");
    expect(screen.getByText("Three Lei")).toBeInTheDocument();

    // Reset view clears scope, filters and sort but keep columns.
    fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("collection=");
    expect(screen.getByTestId("location")).not.toHaveTextContent("sort=");
    expect(screen.getByText("One Leu")).toBeInTheDocument();

    // Sort cycle asc/desc/clear.
    fireEvent.click(screen.getByRole("button", { name: "Serial" }));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("sort=serial");
    expect(screen.getByTestId("location")).toHaveTextContent("dir=asc");
    expect(
      screen.getByRole("columnheader", { name: /Serial/ }),
    ).toHaveAttribute("aria-sort", "ascending");

    fireEvent.click(screen.getByRole("button", { name: "Serial" }));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("dir=desc");

    fireEvent.click(screen.getByRole("button", { name: "Serial" }));
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("sort=");

    // Filter via input commit and clear all.
    fireEvent.input(screen.getByRole("searchbox", { name: "Filter Catalog" }), {
      target: { value: "Fr. 1" },
    });
    flushStagedWrites();
    fireEvent.keyDown(
      screen.getByRole("searchbox", { name: "Filter Catalog" }),
      { key: "Enter" },
    );
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("fc=");
    expect(screen.getByText("One Leu")).toBeInTheDocument();
    expect(screen.queryByText("Two Leu")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    await settle();

    expect(screen.getByText("Two Leu")).toBeInTheDocument();

    // Tag chip filter toggles route conditions.
    fireEvent.click(screen.getByRole("button", { name: "silver" }));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("tags%3Asilver");
    expect(screen.queryByText("Two Leu")).toBeNull();

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();
    // Columns picker hide/restore, hiding sorted/filtered column clears route.
    fireEvent.click(screen.getByRole("button", { name: "Columns" }));
    await settle();

    expect(screen.getByText("Visible columns")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Serial" }));
    await settle();

    expect(screen.queryByRole("columnheader", { name: /Serial/ })).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: "Serial" }));
    await settle();

    expect(
      screen.getByRole("columnheader", { name: /Serial/ }),
    ).toBeInTheDocument();

    // Sort + filter serial then hide serial clears condition & sort.
    fireEvent.input(screen.getByRole("searchbox", { name: /Filter/ }), {
      target: { value: "SER-1" },
    });
    flushStagedWrites();
    // Ensure serial field selected.
    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    await settle();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Serial" }));
    await settle();
    fireEvent.input(screen.getByRole("searchbox", { name: "Filter Serial" }), {
      target: { value: "SER-1" },
    });
    flushStagedWrites();
    fireEvent.keyDown(
      screen.getByRole("searchbox", { name: "Filter Serial" }),
      { key: "Enter" },
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Serial" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Columns" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Serial" }));
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("sort=");
    expect(screen.getByTestId("location")).not.toHaveTextContent("serial");

    fireEvent.click(screen.getByRole("checkbox", { name: "Serial" }));
    await settle();
    // Hiding all but one column leaves the last choice disabled.
    fireEvent.click(screen.getByRole("checkbox", { name: "Grade" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Date" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Company" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Denomination" }));
    await settle();

    expect(firstEnabledLabeledCheckbox()).toBeDefined();

    fireEvent.click(screen.getByRole("checkbox", { name: "Tags" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Date" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Company" }));
    await settle();

    expect(screen.queryByRole("columnheader", { name: /Tags/ })).toBeNull();

    fireEvent.change(screen.getByRole("checkbox", { name: "Serial" }), {
      target: { checked: false },
    });
    await settle();

    expect(
      screen.getByRole("columnheader", { name: /Serial/ }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Tags" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Date" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Company" }));
    await settle();
    // Restore columns for next steps.
    fireEvent.click(screen.getByRole("checkbox", { name: "Grade" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Denomination" }));
    await settle();
    // Find bar: open, query, step/close, and search-all when filtered.
    fireEvent.click(screen.getByRole("button", { name: /Find in this view/ }));
    await settle();
    fireEvent.input(
      screen.getByRole("searchbox", { name: "Find notes in this view" }),
      { target: { value: "Leu" } },
    );
    await settle();

    expect(screen.getByText("1 of 2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next match" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Close find" }));
    await settle();

    expect(
      screen.queryByRole("searchbox", { name: "Find notes in this view" }),
    ).toBeNull();

    // Filtered no-match offers Search all notes.
    fireEvent.input(screen.getByRole("searchbox", { name: "Filter Catalog" }), {
      target: { value: "Fr. 1" },
    });
    flushStagedWrites();
    fireEvent.keyDown(
      screen.getByRole("searchbox", { name: "Filter Catalog" }),
      { key: "Enter" },
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /Find in this view/ }));
    await settle();
    fireEvent.input(
      screen.getByRole("searchbox", { name: "Find notes in this view" }),
      { target: { value: "Three" } },
    );
    await settle();

    expect(screen.getByText("No matches in this view")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Search all notes" }));
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("fc=");
    expect(document.querySelectorAll("tr.table-row-link")).toHaveLength(
      EXPECTED_NOTE_ROWS,
    );

    fireEvent.keyDown(
      screen.getByRole("searchbox", { name: "Find notes in this view" }),
      { key: "Escape" },
    );
    await settle();
    // Keyboard shortcuts help opens and closes.
    fireEvent.keyDown(document.body, { key: "?" });
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Close keyboard shortcuts" }),
    );
    await settle();

    expect(
      screen.queryByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeNull();

    fireEvent.keyDown(document.body, { key: "?" });
    await settle();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(
      screen.queryByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeNull();

    rendered.unmount();
  });

  test("opens slideshow, edits notes with dirty guard, creates notes and closes overlays", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen();
    await waitLoaded();
    // Row click opens slideshow.
    fireEvent.click(screen.getByText("One Leu"));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("#slideshow/1");
    expect(screen.getByRole("dialog", { name: "One Leu" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    const slideCounter = screen.getByRole("textbox", {
      name: "Note position",
    });
    fireEvent.click(slideCounter);
    flushStagedWrites();
    const slideJumpInput = screen.getByRole("textbox", {
      name: "Note position",
    });
    fireEvent.input(slideJumpInput, { target: { value: "2" } });
    flushStagedWrites();
    fireEvent.keyDown(slideJumpInput, { key: "Enter" });
    await settle();

    expect(screen.getByRole("dialog", { name: "Two Leu" })).toHaveAttribute(
      "data-note-id",
      "2",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Previous note: One Leu" }),
    );
    await settle();

    expect(screen.getByRole("dialog", { name: "One Leu" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    // Edit from slideshow.
    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();

    expect(screen.getByTestId("editor")).toHaveAttribute("data-note-id", "1");

    // Image preview open blocks Escape; closing preview allows confirm flow.
    fireEvent.click(screen.getByRole("button", { name: "Open preview" }));
    fireEvent.click(screen.getByRole("button", { name: "Make dirty" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Discard changes?" }),
    ).toBeInTheDocument();

    // Repeated close attempts while a confirmation is open are ignored.
    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Discard changes?" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    await settle();

    expect(screen.queryByTestId("editor")).toBeNull();

    // Edit saved closes and reloads; save-stay keeps open; clean cancel closes directly.
    vi.mocked(getAllNotes).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save editor" }));
    await waitLoaded();

    expect(screen.queryByTestId("editor")).toBeNull();
    expect(getAllNotes).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save stay" }));
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Make clean" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();

    expect(screen.queryByTestId("editor")).toBeNull();

    // Close slideshow button.
    fireEvent.click(screen.getByRole("button", { name: "Close slideshow" }));
    await settle();

    expect(screen.queryByRole("dialog", { name: "One Leu" })).toBeNull();

    // Create note overlay: open, escape close, reopen, save reload.
    vi.mocked(getAllNotes).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();

    expect(screen.getByTestId("editor")).toHaveAttribute(
      "data-note-id",
      "undefined",
    );

    fireEvent.click(screen.getByRole("button", { name: "Make dirty" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.queryByTestId("editor")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save editor" }));
    await waitLoaded();

    expect(screen.queryByTestId("editor")).toBeNull();
    expect(getAllNotes).toHaveBeenCalled();

    rendered.unmount();
  });

  test("covers compact menu, create close/preview, escape guards and no-match find focus", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen();
    await waitLoaded();
    const scroller = requireElement(document.querySelector(".table-scroll-x"));
    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 300,
      },
      scrollWidth: {
        configurable: true,
        value: 800,
      },
    });
    notifyWidthObservers();
    // Compact overflow menu column toggle and reset.
    fireEvent.click(screen.getByRole("button", { name: "Serial" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "View options" }));
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Grade" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "View options" }));
    await settle();
    fireEvent.click(
      requireElement(
        screen.getAllByRole("button", { name: "Reset view" }).at(-1),
      ),
    );
    await settle();

    expect(document.querySelector(".table-footer-hint")).toHaveTextContent(
      "to pan",
    );

    // Tag field suggestions read the note tag vocabulary.
    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    await settle();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Tags" }));
    await settle();
    fireEvent.input(screen.getByRole("searchbox", { name: "Filter Tags" }), {
      target: { value: "si" },
    });
    await settle();
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Filter Tags" }), {
      key: "Escape",
    });
    await settle();
    // Create overlay preview + cancel button.
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Open preview" }));
    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();

    expect(screen.queryByTestId("editor")).toBeNull();

    // Escape inside a dialog and inside an input is ignored globally.
    fireEvent.keyDown(document.body, { key: "?" });
    await settle();
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Close keyboard shortcuts" }),
      { key: "Escape" },
    );
    await settle();

    expect(
      screen.queryByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeNull();

    pressEscapeOnDetachedInput();
    await settle();
    // Closing find with no match restores focus to the table anchor.
    fireEvent.click(screen.getByRole("button", { name: /Find in this view/ }));
    await settle();
    fireEvent.input(
      screen.getByRole("searchbox", { name: "Find notes in this view" }),
      { target: { value: "zzz" } },
    );
    await settle();
    fireEvent.keyDown(
      screen.getByRole("searchbox", { name: "Find notes in this view" }),
      { key: "Escape" },
    );
    await settle();
    rendered.unmount();
  });

  test("closes a missing slideshow note automatically", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen("/catalog/all-notes#slideshow/999");
    await waitLoaded();

    expect(screen.getByTestId("location")).not.toHaveTextContent(
      "#slideshow/999",
    );

    rendered.unmount();
  });

  test("escape closes the image popover before the slideshow", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen(
      "/catalog/all-notes#slideshow/1/preview/front",
    );
    await waitLoaded();

    expect(screen.getByTestId("location")).toHaveTextContent(
      "#slideshow/1/preview/front",
    );

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("#slideshow/1");
    expect(screen.queryByRole("button", { name: "Close preview" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "One Leu" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("slideshow");

    rendered.unmount();
  });

  test("handles preview hashes on the slideshow route", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen(
      "/catalog/all-notes#slideshow/1/preview/back",
    );
    await waitLoaded();

    expect(screen.getByTestId("location")).toHaveTextContent(
      "#slideshow/1/preview/back",
    );
    expect(screen.getByRole("dialog", { name: "One Leu" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    const previewDialog = requireElement(
      screen
        .getByRole("button", { name: "Show next image" })
        .closest<HTMLElement>('[role="dialog"]'),
    );
    fireEvent.click(screen.getByRole("button", { name: "Show next image" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Show previous image" }),
    );
    await settle();
    const previewPosition = screen.getByRole("spinbutton", {
      name: "Image position",
    });
    fireEvent.click(previewPosition);
    flushStagedWrites();
    const previewInput = requireElement(
      document.querySelector<HTMLInputElement>(
        'input[aria-label="Image position"]',
      ),
    );
    fireEvent.input(previewInput, { target: { value: "2" } });
    flushStagedWrites();
    fireEvent.keyDown(previewInput, { key: "Enter" });
    await settle();
    fireEvent.keyDown(window, { key: "End" });
    fireEvent.keyDown(window, { key: "Home" });
    await settle();

    expect(previewDialog).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("preview");

    // Escape closes slideshow unless editing.
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.queryByRole("dialog", { name: "One Leu" })).toBeNull();

    rendered.unmount();
  });

  test("blurs focused editor fields and closes with Escape while overlays consume it", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen();
    await waitLoaded();
    fireEvent.click(screen.getByText("One Leu"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();

    const editor = screen.getByTestId("editor"),
      field = document.createElement("input");
    editor.append(field);
    field.focus();
    flushStagedWrites();
    fireEvent.keyDown(field, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();
    expect(field).not.toHaveFocus();

    const dropdown = document.createElement("div");
    dropdown.setAttribute("class", "select-dropdown");
    editor.append(dropdown);
    fireEvent.keyDown(dropdown, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();

    const scrapeOverlay = document.createElement("section");
    scrapeOverlay.setAttribute("class", "scrape-conflict-overlay");
    editor.append(scrapeOverlay);
    fireEvent.keyDown(scrapeOverlay, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.queryByTestId("editor")).toBeNull();
    expect(screen.getByRole("dialog", { name: "One Leu" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Close slideshow" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();

    const createEditor = screen.getByTestId("editor"),
      createField = document.createElement("input");
    createEditor.append(createField);
    createField.focus();
    flushStagedWrites();
    fireEvent.keyDown(createField, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();
    expect(createField).not.toHaveFocus();

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.queryByTestId("editor")).toBeNull();

    rendered.unmount();
  });

  test("editing from the slideshow keeps the filtered table and restores its row", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen("/catalog/all-notes?fc=serial%3ASER-1");
    await waitLoaded();

    expect(screen.queryByText("Two Leu")).toBeNull();

    fireEvent.click(screen.getByText("One Leu"));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("#slideshow/1");

    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();

    const editor = screen.getByTestId("editor"),
      field = document.createElement("input");
    editor.append(field);
    field.focus();
    flushStagedWrites();

    // The first Escape leaves the field, the second closes only the editor.
    fireEvent.keyDown(field, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("editor")).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.queryByTestId("editor")).toBeNull();
    expect(screen.getByTestId("location")).toHaveTextContent("#slideshow/1");
    expect(screen.getByRole("dialog", { name: "One Leu" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("slideshow");
    expect(screen.getByTestId("location")).toHaveTextContent("fc=serial");
    expect(screen.queryByText("Two Leu")).toBeNull();

    const row = requireElement(screen.getByText("One Leu").closest("tr"));
    await waitFor(() => {
      expect(row).toHaveFocus();
    });

    rendered.unmount();
  });

  test("escape blurs a focused rail control and the next down arrow focuses the first row", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen();
    await waitLoaded();

    const columnsButton = screen.getByRole("button", { name: "Columns" });
    columnsButton.focus();
    flushStagedWrites();
    fireEvent.keyDown(columnsButton, { key: "Escape" });
    await settle();

    expect(columnsButton).not.toHaveFocus();

    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    await settle();

    const firstRow = requireElement(screen.getByText("One Leu").closest("tr"));
    await waitFor(() => {
      expect(firstRow).toHaveFocus();
    });

    rendered.unmount();
  });

  test("escape on a focused rail control clears active filters and blurs it", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderScreen("/catalog/all-notes?collection=1");
    await waitLoaded();

    expect(screen.queryByText("Three Lei")).toBeNull();

    const columnsButton = screen.getByRole("button", { name: "Columns" });
    columnsButton.focus();
    flushStagedWrites();
    fireEvent.keyDown(columnsButton, { key: "Escape" });
    await settle();

    expect(columnsButton).not.toHaveFocus();

    await waitFor(() => {
      expect(screen.getByText("Three Lei")).toBeInTheDocument();
    });

    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    await settle();

    const firstRow = requireElement(
      document.querySelector("tr.table-row-link"),
    );
    await waitFor(() => {
      expect(firstRow).toHaveFocus();
    });

    rendered.unmount();
  });

  test("invalidates the detail cache when collection ids change", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getNote)
      .mockResolvedValueOnce(detailNote(1, "First detail"))
      .mockResolvedValueOnce(detailNote(2, "First detail"))
      .mockResolvedValueOnce(detailNote(1, "Second detail"))
      .mockResolvedValueOnce(detailNote(2, "Second detail"));
    const rendered = renderScreen();
    await waitLoaded();
    fireEvent.click(screen.getByText("One Leu"));
    await settle();

    await waitFor(
      () => {
        expect(screen.getByText("First detail")).toBeInTheDocument();
      },
      { timeout: 1000 },
    );

    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
        makeCollection({ id: 3, name: "Replacement", note_count: 0 }),
      ],
    });
    vi.mocked(getAllNotes).mockResolvedValueOnce({
      notes: [
        makeNote({
          catalog_number: "Fr. 1",
          collection_id: 1,
          collection_name: "Default",
          collection_order: 1,
          denomination: "One Leu",
          display_order: 1,
          id: 1,
          serial: "SER-1",
        }),
        makeNote({
          catalog_number: "Fr. 2",
          collection_id: 1,
          collection_name: "Default",
          collection_order: 1,
          denomination: "Two Leu",
          display_order: 2,
          id: 2,
          serial: "SER-2",
        }),
      ],
    });
    vi.mocked(getNote).mockClear();
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh collections" }),
    );
    await settle();

    await waitFor(
      () => {
        expect(screen.getByText("Second detail")).toBeInTheDocument();
      },
      { timeout: 1000 },
    );

    expect(getNote).toHaveBeenCalledWith(1, 1);

    rendered.unmount();
  });
});
