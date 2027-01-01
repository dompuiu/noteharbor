/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, eslint/no-unused-expressions, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping, unicorn/prefer-global-this, vitest/max-expects -- Collection screen integration tests drive router, API mocks, overlays, selection, bulk panels and keyboard reorder flows. */
import {
  type LocationChange,
  createRouter,
  defineRoutes,
  useLocation,
  useNavigate,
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
import solidHarness from "./support/solid-harness";
import tableViewStateModule from "../src/lib/table-view-state";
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
vi.mock("../src/components/note-edit-form", async () => {
  const { default: fixturesModule } = await import("./support/fixtures"),
    { makeNote } = fixturesModule,
    testId = "collection-editor",
    MockNoteEditForm = function MockNoteEditForm(properties: {
      readonly cancelLabel?: string;
      readonly currentNotePosition?: number;
      readonly initialPositionMode?: string;
      readonly initialPositionReferenceId?: number;
      readonly nextNoteId?: number;
      readonly noteId?: number | string;
      readonly onAddBefore?: () => void;
      readonly onCancel?: () => void;
      readonly onDelete?: () => Promise<void>;
      readonly onDirtyChange?: (isDirty: boolean) => void;
      readonly onImagePreviewChange?: (isOpen: boolean) => void;
      readonly onJumpToPosition?: (position: number) => void;
      readonly onNavigateNext?: () => void;
      readonly onNavigatePrevious?: () => void;
      readonly onReady?: () => void;
      readonly onSaveSuccess?: (result: {
        readonly collection?: Readonly<{
          readonly id: number;
          readonly name: string;
        }>;
        readonly intent: string;
        readonly message?: string;
        readonly note?: unknown;
        readonly reorderedNotes?: readonly unknown[];
      }) => void;
      readonly overlay?: boolean;
      readonly previousNoteId?: number;
      readonly selectedCollectionId?: number;
      readonly shortcutsDisabled?: boolean;
      readonly showCounter?: boolean;
      readonly totalNotesInView?: number;
    }): JSX.Element {
      return (
        <div
          data-cancel-label={String(properties.cancelLabel)}
          data-current-position={String(properties.currentNotePosition)}
          data-initial-mode={String(properties.initialPositionMode)}
          data-reference-id={String(properties.initialPositionReferenceId)}
          data-next-id={String(properties.nextNoteId)}
          data-overlay={String(properties.overlay ?? false)}
          data-previous-id={String(properties.previousNoteId)}
          data-selected-collection-id={String(properties.selectedCollectionId)}
          data-shortcuts-disabled={String(
            properties.shortcutsDisabled ?? false,
          )}
          data-testid={testId}
          data-note-id={String(properties.noteId)}
          data-total-notes={String(properties.totalNotesInView)}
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
              return properties.onSaveSuccess?.({
                intent: "close",
                note: makeNote({
                  catalog_number: "C1",
                  collection_id: 1,
                  denomination:
                    properties.noteId === undefined ? "Saved note" : "10 Lei",
                  display_order: 1,
                  id:
                    properties.noteId === undefined
                      ? 99
                      : Number(properties.noteId),
                  serial: "S1",
                }),
              });
            }}
            type="button"
          >
            Save editor
          </button>
          <button
            onClick={() => {
              return properties.onSaveSuccess?.({
                intent: "stay",
                note: makeNote({
                  catalog_number: "C1",
                  collection_id: 1,
                  denomination: "10 Lei",
                  display_order: 1,
                  id: Number(properties.noteId ?? 99),
                  serial: "S1",
                }),
              });
            }}
            type="button"
          >
            Save stay
          </button>
          <button onClick={() => properties.onCancel?.()} type="button">
            Cancel editor
          </button>
          <button onClick={() => properties.onAddBefore?.()} type="button">
            Call add before
          </button>
          <button
            onClick={() => {
              void properties.onDelete?.();
            }}
            type="button"
          >
            Call delete editor
          </button>
          <button
            onClick={() => properties.onJumpToPosition?.(2)}
            type="button"
          >
            Jump editor to 2
          </button>
          <button
            onClick={() => properties.onJumpToPosition?.(99)}
            type="button"
          >
            Jump editor out of range
          </button>
          <button onClick={() => properties.onNavigateNext?.()} type="button">
            Editor next
          </button>
          <button
            onClick={() => properties.onNavigatePrevious?.()}
            type="button"
          >
            Editor previous
          </button>
          <button onClick={() => properties.onReady?.()} type="button">
            Editor ready
          </button>
          <button
            onClick={() => {
              return properties.onSaveSuccess?.({
                collection: { id: 2, name: "Archive" },
                intent: "close",
                note: makeNote({
                  catalog_number: "C1",
                  collection_id: 2,
                  denomination: "Moved note",
                  display_order: 1,
                  id: Number(properties.noteId ?? 99),
                  serial: "S1",
                }),
              });
            }}
            type="button"
          >
            Save moved
          </button>
          <button
            onClick={() => {
              return properties.onSaveSuccess?.({
                collection: { id: 2, name: "Archive" },
                intent: "close",
                message: "Moved with custom message",
                note: makeNote({
                  catalog_number: "C1",
                  collection_id: 2,
                  denomination: "Moved custom note",
                  display_order: 1,
                  id: Number(properties.noteId ?? 99),
                  serial: "S1",
                }),
              });
            }}
            type="button"
          >
            Save moved custom
          </button>
          <button
            onClick={() => {
              return properties.onSaveSuccess?.({
                intent: "close",
                note: makeNote({
                  catalog_number: "C1",
                  collection_id: 1,
                  denomination: "10 Lei",
                  display_order: 1,
                  id: Number(properties.noteId ?? 99),
                  serial: "S1",
                }),
                reorderedNotes: [
                  makeNote({
                    collection_id: 1,
                    denomination: "2 Lei",
                    display_order: 1,
                    id: 2,
                  }),
                  makeNote({
                    collection_id: 1,
                    denomination: "10 Lei",
                    display_order: 2,
                    id: 1,
                  }),
                  makeNote({
                    collection_id: 1,
                    denomination: "1 Leu",
                    display_order: 3,
                    id: 3,
                  }),
                ],
              });
            }}
            type="button"
          >
            Save reordered
          </button>
          <button
            onClick={() => {
              return properties.onSaveSuccess?.({
                intent: "stay",
                note: makeNote({
                  catalog_number: "C1",
                  collection_id: 1,
                  denomination: "10 Lei",
                  display_order: 1,
                  id: Number(properties.noteId ?? 99),
                  serial: "S1",
                }),
              });
            }}
            type="button"
          >
            Save stay slideshow
          </button>
        </div>
      );
    };
  return { default: MockNoteEditForm };
});

const {
    deleteNote,
    getCollections,
    getNotes,
    getTags,
    moveNotes,
    reorderNotes,
    updateNotesOwned,
    updateNotesTags,
  } = apiModule,
  { CollectionsProvider } = collectionsModule,
  { ToastProvider } = toastModule,
  { makeCollection, makeImage, makeNote, makeTag } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  clipboardWrite = vi.fn<(text: string) => Promise<void>>(),
  DEFAULT_SETTLE_TICKS = 4,
  LOADED_SETTLE_TICKS = 6,
  ROW_COUNT = 3,
  THIRD_NOTE_ID = 3,
  STALE_SETTLE_TICKS = 3,
  TAG_ID_BASE = 100,
  SLIDESHOW_CLOSE_DELAY_MS = 20,
  buildCollections =
    function buildCollections(): readonly DomainTypes.Collection[] {
      return [
        makeCollection({ id: 1, name: "Default", note_count: ROW_COUNT }),
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
      ];
    },
  buildNotes = function buildNotes(): readonly DomainTypes.Note[] {
    return [
      makeNote({
        catalog_number: "C1",
        collection_id: 1,
        denomination: "10 Lei",
        display_order: 1,
        grade: "XF 40",
        grading_company: "PMG",
        id: 1,
        issue_date: "2020-01-02",
        owned: true,
        serial: "S1",
        tags: [makeTag({ id: 1, name: "silver" })],
        url: "https://example.com/1",
      }),
      makeNote({
        catalog_number: "C2",
        collection_id: 1,
        denomination: "2 Lei",
        display_order: 2,
        id: 2,
        owned: false,
        serial: "S2",
        tags: [
          makeTag({ id: 1, name: "silver" }),
          makeTag({ id: 2, name: "rare" }),
        ],
      }),
      makeNote({
        catalog_number: "C3",
        collection_id: 1,
        denomination: "1 Leu",
        display_order: THIRD_NOTE_ID,
        id: THIRD_NOTE_ID,
        owned: false,
        serial: "S3",
      }),
    ];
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
  StateProbe = function StateProbe(): JSX.Element {
    const location = useLocation(),
      stateText = function stateText(): string {
        const state: unknown = location.state;
        if (state === null || state === undefined) {
          return "";
        }
        return JSON.stringify(state);
      };
    return <output data-testid="location-state">{stateText()}</output>;
  },
  createStateMemoryHistory = function createStateMemoryHistory(
    initialPath: string,
    initialState?: unknown,
  ): {
    readonly back: () => void;
    readonly forward: () => void;
    readonly get: () => LocationChange;
    readonly go: (delta: number) => void;
    readonly init: (
      notify: (value?: string | LocationChange) => void,
    ) => () => void;
    readonly listen: (notify: (value: LocationChange) => void) => () => void;
    readonly set: (next: LocationChange) => void;
  } {
    interface HistoryEntry {
      readonly state: unknown;
      readonly value: string;
    }
    let entries: HistoryEntry[] = [{ state: initialState, value: initialPath }],
      index = 0;
    const listeners: ((value: LocationChange) => void)[] = [],
      emit = function emit(): void {
        const entry = entries[index];
        for (const listener of listeners) {
          listener({ state: entry.state, value: entry.value });
        }
      },
      go = function go(delta: number): void {
        index = Math.max(0, Math.min(index + delta, entries.length - 1));
        emit();
      };
    return {
      back: (): void => {
        go(-1);
      },
      forward: (): void => {
        go(1);
      },
      get: (): LocationChange => {
        const entry = entries[index];
        return { state: entry.state, value: entry.value };
      },
      go,
      init: (
        notify: (value?: string | LocationChange) => void,
      ): (() => void) => {
        listeners.push(notify);
        return (): void => {
          const listenerIndex = listeners.indexOf(notify);
          if (listenerIndex !== -1) {
            listeners.splice(listenerIndex, 1);
          }
        };
      },
      listen: (notify: (value: LocationChange) => void): (() => void) => {
        listeners.push(notify);
        return (): void => {
          const listenerIndex = listeners.indexOf(notify);
          if (listenerIndex !== -1) {
            listeners.splice(listenerIndex, 1);
          }
        };
      },
      set: ({ replace, state, value }: LocationChange): void => {
        if (replace === true) {
          entries[index] = { state, value };
        } else {
          entries = entries.slice(0, index + 1);
          entries.push({ state, value });
          index += 1;
        }
        emit();
      },
    };
  },
  NavProbe = function NavProbe(): JSX.Element {
    const navigate = useNavigate();
    return (
      <button
        onClick={() => {
          navigate("/catalog/collections/2/view");
        }}
        type="button"
      >
        Go to Archive
      </button>
    );
  },
  delay = async function delay(milliseconds: number): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, milliseconds);
    });
  },
  settleTicks = async function settleTicks(remaining: number): Promise<void> {
    if (remaining <= 0) {
      return;
    }
    await Promise.resolve();
    await delay(0);
    flushStagedWrites();
    await settleTicks(remaining - 1);
  },
  settle = async function settle(times = DEFAULT_SETTLE_TICKS): Promise<void> {
    await settleTicks(times);
    await resolveStagedWrites();
    flushStagedWrites();
  },
  requireValue = function requireValue<Value>(
    value: Value | null | undefined,
  ): Value {
    if (value === null || value === undefined) {
      throw new Error("Expected value");
    }
    return value;
  },
  requireActiveHtmlElement = function requireActiveHtmlElement(): HTMLElement {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) {
      throw new TypeError("Expected active HTML element");
    }
    return active;
  },
  blurActiveElement = function blurActiveElement(): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      active.blur();
    }
  },
  focusTableAnchor = function focusTableAnchor(): void {
    requireValue(
      document.querySelector<HTMLElement>(".table-focus-anchor"),
    ).focus();
  },
  routerChildren = function routerChildren(
    properties: Readonly<{ children?: ReadonlyContent }>,
  ): JSX.Element {
    return <>{properties.children}</>;
  },
  renderCollection = function renderCollection(
    path: string,
    mode: "edit" | "view" = "view",
    initialState?: unknown,
  ): ReturnType<typeof render> {
    const Page = function Page(): JSX.Element {
        return (
          <ToastProvider>
            <CollectionsProvider>
              <LocationProbe />
              <StateProbe />
              <NavProbe />
              <CollectionScreen mode={mode} />
            </CollectionsProvider>
          </ToastProvider>
        );
      },
      Router = createRouter({
        history: createStateMemoryHistory(path, initialState),
        routes: defineRoutes([
          { component: Page, path: "/catalog/collections/:id/:mode" },
        ]),
        scrollRestoration: false,
      });
    return render(() => <Router>{routerChildren}</Router>);
  },
  setupApi = function setupApi(): void {
    vi.clearAllMocks();
    clipboardWrite.mockReset();
    clipboardWrite.mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    vi.mocked(getCollections).mockResolvedValue({
      collections: buildCollections(),
    });
    vi.mocked(getNotes).mockResolvedValue({ notes: buildNotes() });
    vi.mocked(getTags).mockResolvedValue({
      tags: [
        makeTag({ id: 1, name: "silver" }),
        makeTag({ id: 2, name: "rare" }),
        makeTag({ id: 3, name: "gold" }),
      ],
    });
    vi.mocked(deleteNote).mockResolvedValue({ note: makeNote() });
    vi.mocked(reorderNotes).mockImplementation(async (ids, collectionId) => {
      await Promise.resolve();
      const originals = buildNotes();
      return {
        notes: ids.map((id, index) => {
          const original =
            originals.find((note) => note.id === id) ?? makeNote({ id });
          return {
            ...original,
            collection_id: collectionId ?? 1,
            display_order: index + 1,
          };
        }),
      };
    });
    vi.mocked(updateNotesOwned).mockImplementation(
      async (collectionId, ids, isOwned) => {
        await Promise.resolve();
        return {
          notes: ids.map((id) => {
            const ownedNote = makeNote({
              collection_id: collectionId,
              id,
              owned: isOwned,
            });
            return ownedNote;
          }),
        };
      },
    );
    vi.mocked(updateNotesTags).mockImplementation(async ({ add, noteIds }) => {
      await Promise.resolve();
      return {
        notes: noteIds.map((id) => {
          const tags = add.map((name, index) =>
            makeTag({ id: index + TAG_ID_BASE, name }),
          );
          return makeNote({ id, tags });
        }),
      };
    });
    vi.mocked(moveNotes).mockImplementation(
      async ({ ids, targetCollectionId }) => {
        await Promise.resolve();
        return {
          notes: ids.map((id) =>
            makeNote({ collection_id: targetCollectionId, id }),
          ),
        };
      },
    );
  },
  notesForCollection = function notesForCollection(collectionId?: number): {
    readonly notes: readonly DomainTypes.Note[];
  } {
    if (collectionId === 2) {
      return {
        notes: [
          makeNote({
            collection_id: 2,
            denomination: "Archive Only",
            display_order: 1,
            id: 4,
          }),
        ],
      };
    }
    return { notes: buildNotes() };
  },
  notifyLayoutObservers = function notifyLayoutObservers(): void {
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
    await settle(LOADED_SETTLE_TICKS);
    await waitFor(() => {
      expect(
        screen.queryByText("Reading the notes stored on this device."),
      ).toBeNull();
    });
    notifyLayoutObservers();
  },
  rowTexts = function rowTexts(): readonly string[] {
    return [...document.querySelectorAll("tr.table-row-link")].map(
      (row) => row.textContent,
    );
  },
  filterCatalog = async function filterCatalog(value: string): Promise<void> {
    const input = screen.getByRole("searchbox", { name: "Filter Catalog" });
    fireEvent.input(input, { target: { value } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();
  },
  filterBySerial = async function filterBySerial(value: string): Promise<void> {
    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    await settle();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Serial" }));
    await settle();
    const input = screen.getByRole("searchbox", { name: "Filter Serial" });
    fireEvent.input(input, { target: { value } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();
  },
  findInView = async function findInView(value: string): Promise<void> {
    fireEvent.click(screen.getByRole("button", { name: /Find in this view/ }));
    await settle();
    const input = screen.getByRole("searchbox", {
      name: "Find notes in this view",
    });
    fireEvent.input(input, { target: { value } });
    await settle();
  },
  closeFind = async function closeFind(): Promise<void> {
    fireEvent.keyDown(
      screen.getByRole("searchbox", { name: "Find notes in this view" }),
      { key: "Escape" },
    );
    await settle();
  },
  pressAltArrow = async function pressAltArrow(
    row: HTMLTableRowElement,
    key: string,
  ): Promise<void> {
    row.focus();
    flushStagedWrites();
    fireEvent.keyDown(row, { altKey: true, key });
    await settle();
  },
  menuItem = function menuItem(text: string): HTMLElement {
    return requireValue(
      screen.getAllByRole("menuitem").find((item) => {
        const content = item.textContent;
        if (text === "Open") {
          return content.startsWith("Open") && !content.includes("source");
        }
        return content.includes(text);
      }),
    );
  },
  dragEvent = function dragEvent(
    type: string,
    extra: Readonly<Record<string, unknown>> = {},
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    for (const [key, value] of Object.entries(extra)) {
      Object.defineProperty(event, key, { configurable: true, value });
    }
    return event;
  },
  handles = function handles(): NodeListOf<HTMLButtonElement> {
    return document.querySelectorAll("button.drag-handle");
  },
  rows = function rows(): NodeListOf<HTMLTableRowElement> {
    return document.querySelectorAll("tr.table-row-link");
  },
  toJSON = function toJSON(): Record<string, never> {
    return {};
  },
  makeRowRect = function makeRowRect(): DOMRect {
    return {
      bottom: 40,
      height: 40,
      left: 0,
      right: 100,
      toJSON,
      top: 0,
      width: 100,
      x: 0,
      y: 0,
    };
  };

describe("collection screen loads", () => {
  test("covers not found, new collection, collection and note load errors, empty modes, filter-empty and collection switch", async () => {
    expect.hasAssertions();

    {
      setupApi();
      const notFound = renderCollection("/catalog/collections/99/view");
      await waitLoaded();

      expect(screen.getByText("Collection not found.")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "View collections" }),
      ).toHaveAttribute("href", "/catalog/collections");

      notFound.unmount();
    }

    {
      setupApi();
      const createdCollection = renderCollection(
        "/catalog/collections/new/edit",
        "edit",
      );

      expect(
        screen.getByRole("textbox", { name: "Collection name" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Cancel" }),
      ).toBeInTheDocument();

      createdCollection.unmount();
    }

    {
      setupApi();
      vi.mocked(getCollections)
        .mockRejectedValueOnce(new Error("collections down"))
        .mockResolvedValueOnce({ collections: buildCollections() });
      const collectionError = renderCollection("/catalog/collections/1/view");
      await waitLoaded();

      expect(screen.getByText("collections down")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await waitLoaded();

      expect(
        screen.getByRole("heading", { name: "Default" }),
      ).toBeInTheDocument();

      collectionError.unmount();
    }

    {
      setupApi();
      vi.mocked(getNotes)
        .mockRejectedValueOnce(new Error("notes down"))
        .mockResolvedValueOnce({ notes: buildNotes() });
      const notesError = renderCollection("/catalog/collections/1/view");
      await waitLoaded();

      expect(screen.getByText("notes down")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await waitLoaded();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      notesError.unmount();
    }

    {
      setupApi();
      vi.mocked(getNotes).mockResolvedValue({ notes: [] });
      const emptyView = renderCollection("/catalog/collections/2/view");
      await waitLoaded();

      expect(
        screen.getByText("No notes in this collection yet."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Add the first note" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Import / Export" }),
      ).toHaveAttribute("href", "/catalog/import-export");

      fireEvent.click(
        screen.getByRole("button", { name: "Add the first note" }),
      );
      await settle();

      expect(screen.getByTestId("location")).toHaveTextContent("#new");
      expect(screen.getByTestId("collection-editor")).toHaveAttribute(
        "data-note-id",
        "undefined",
      );
      expect(screen.getByTestId("collection-editor")).toHaveAttribute(
        "data-selected-collection-id",
        "2",
      );

      fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
      await settle();

      expect(screen.getByTestId("location")).not.toHaveTextContent("#new");

      emptyView.unmount();
    }

    {
      setupApi();
      vi.mocked(getNotes).mockResolvedValue({ notes: [] });
      const emptyEdit = renderCollection("/catalog/collections/1/edit", "edit");
      await waitLoaded();

      expect(
        screen.getByText("No notes in this collection yet."),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Add the first note" }),
      ).toBeNull();
      expect(screen.queryByRole("button", { name: "Add note" })).toBeNull();

      emptyEdit.unmount();
    }

    {
      setupApi();
      vi.mocked(getNotes).mockResolvedValue({ notes: [buildNotes()[0]] });
      const filterEmpty = renderCollection("/catalog/collections/1/view");
      await waitLoaded();
      await filterCatalog("ZZZ");

      expect(
        screen.getByText("No notes match the active filters."),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
      await settle();

      expect(rowTexts()).toHaveLength(1);

      await filterCatalog("ZZZ");

      expect(
        screen.getByText("No notes match the active filters."),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
      await settle();

      expect(rowTexts()).toHaveLength(1);

      filterEmpty.unmount();
    }

    {
      setupApi();
      vi.mocked(getNotes).mockImplementation(async (collectionId?: number) => {
        await Promise.resolve();
        return notesForCollection(collectionId);
      });
      const switched = renderCollection("/catalog/collections/1/view");
      await waitLoaded();
      await filterCatalog("C1");
      fireEvent.click(
        screen.getByRole("checkbox", { name: "Select all visible rows" }),
      );
      flushStagedWrites();

      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Go to Archive" }));
      await waitLoaded();

      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/2/view",
      );
      expect(
        screen.getByRole("heading", { name: "Archive" }),
      ).toBeInTheDocument();
      expect(rowTexts()[0]).toContain("Archive Only");
      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: /Edit Catalog filter/ }),
      ).toBeNull();

      switched.unmount();
    }
  });

  test("sorts, filters, toggles columns, finds, resets and opens keyboard shortcuts", async () => {
    expect.hasAssertions();

    {
      setupApi();
      const rendered = renderCollection("/catalog/collections/1/view");
      await waitLoaded();

      expect(
        screen.getByRole("heading", { name: "Default" }),
      ).toBeInTheDocument();

      // Sort Denomination ascending, descending and back ascending.
      fireEvent.click(screen.getByRole("button", { name: "Denomination" }));
      await settle();

      expect(
        screen.getByRole("columnheader", { name: /Denomination/ }),
      ).toHaveAttribute("aria-sort", "ascending");
      expect(rowTexts()[0]).toContain("1 Leu");

      fireEvent.click(screen.getByRole("button", { name: "Denomination" }));
      await settle();

      expect(rowTexts()[0]).toContain("10 Lei");

      // Filter by serial, then hide sorted/filtered columns.
      await filterBySerial("S1");

      expect(rowTexts()).toHaveLength(1);
      expect(
        screen.getByRole("button", { name: "Edit Serial filter S1" }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Columns" }));
      await settle();
      fireEvent.click(screen.getByRole("checkbox", { name: "Serial" }));
      await settle();

      expect(
        screen.queryByRole("button", { name: "Edit Serial filter S1" }),
      ).toBeNull();
      expect(rowTexts()).toHaveLength(ROW_COUNT);

      fireEvent.click(screen.getByRole("checkbox", { name: "Denomination" }));
      await settle();

      expect(screen.getByTestId("location")).toBeInTheDocument();
      expect(
        document.querySelector(".table-footer-summary")?.textContent,
      ).toContain("sorted by # ascending");
      expect(rowTexts()[0]).toContain("C1");

      fireEvent.click(screen.getByRole("checkbox", { name: "Denomination" }));
      await settle();
      fireEvent.click(screen.getByRole("checkbox", { name: "Serial" }));
      await settle();

      expect(
        screen.getByRole("columnheader", { name: /Serial/ }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Columns" }));
      await settle();
      // Find bar with matches, stepping, no matches, search all, escape close.
      await findInView("Lei");

      expect(screen.getByText("1 of 2")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Next match" }));
      await settle();

      expect(screen.getByText("2 of 2")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Close find" }));
      await settle();
      await filterCatalog("C2");

      expect(rowTexts()).toHaveLength(1);

      await findInView("C3");

      expect(screen.getByText("No matches in this view")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Search all notes" }));
      await settle();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      await closeFind();

      expect(
        screen.queryByRole("searchbox", { name: "Find notes in this view" }),
      ).toBeNull();

      // Selection plus Reset view clears filters, selection and sort.
      fireEvent.click(screen.getByRole("button", { name: "Denomination" }));
      await settle();
      fireEvent.click(
        screen.getByRole("checkbox", { name: "Select all visible rows" }),
      );
      flushStagedWrites();

      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
      await settle();

      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).toBeNull();
      expect(
        document.querySelector(".table-footer-summary")?.textContent,
      ).toContain("sorted by # ascending");

      // Shortcuts help opens by ? and closes by button or Escape.
      fireEvent.keyDown(document.body, { key: "?" });
      await settle();

      expect(
        screen.getByRole("dialog", { name: "Keyboard shortcuts" }),
      ).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: "Close keyboard shortcuts" }),
      );
      await settle();
      fireEvent.keyDown(document.body, { key: "?" });
      await settle();
      fireEvent.keyDown(document.body, { key: "Escape" });
      await settle();

      expect(
        screen.queryByRole("dialog", { name: "Keyboard shortcuts" }),
      ).toBeNull();

      rendered.unmount();
    }
  });

  test("covers selection bulk reorder, tags, ownership, move and delete flows", async () => {
    expect.hasAssertions();

    {
      setupApi();
      const rendered = renderCollection("/catalog/collections/1/view");
      await waitLoaded();
      // Select all, cancel plural delete confirmation, then clear selection.
      fireEvent.click(
        screen.getByRole("checkbox", { name: "Select all visible rows" }),
      );
      flushStagedWrites();

      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toHaveTextContent("3 selected");

      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      await settle();
      {
        const pluralDialog = screen.getByRole("dialog", {
            name: "Delete 3 selected notes?",
          }),
          selectionActions = screen.getByRole("region", {
            name: "Selection actions",
          });
        fireEvent.click(
          within(selectionActions).getByRole("button", { name: "Delete" }),
        );
        await settle();

        expect(
          screen.getByRole("dialog", { name: "Delete 3 selected notes?" }),
        ).toBeInTheDocument();

        fireEvent.click(
          within(pluralDialog).getByRole("button", { name: "Cancel" }),
        );
        await settle();
      }
      fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
      flushStagedWrites();
      // Select two rows and move the block down with reorder success, failure and fallback.
      fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
      flushStagedWrites();
      {
        const bulk = screen.getByRole("region", { name: "Selection actions" });

        expect(
          within(bulk).getByRole("button", {
            name: "Move 2 selected notes down",
          }),
        ).toBeEnabled();

        fireEvent.click(
          within(bulk).getByRole("button", {
            name: "Move 2 selected notes down",
          }),
        );
        await settle();

        expect(reorderNotes).toHaveBeenCalledWith([THIRD_NOTE_ID, 1, 2], 1);
        expect(rowTexts()[0]).toContain("1 Leu");

        vi.mocked(reorderNotes).mockRejectedValueOnce(
          new Error("reorder fail"),
        );
        fireEvent.click(
          within(bulk).getByRole("button", {
            name: "Move 2 selected notes up",
          }),
        );
        await settle();

        expect(screen.getByRole("alert")).toHaveTextContent("reorder fail");

        vi.mocked(reorderNotes).mockResolvedValueOnce({ notes: [] });
        fireEvent.click(
          within(bulk).getByRole("button", {
            name: "Move 2 selected notes up",
          }),
        );
        await settle();
      }
      // Tags panel: add/remove apply, clear-all cancel/confirm, vocabulary and apply failures.
      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();
      {
        const tagsDialog = screen.getByRole("dialog", { name: "Tags" }),
          tagInput = within(tagsDialog).getByRole("combobox", {
            name: "Add a tag",
          });
        fireEvent.input(tagInput, { target: { value: "gold" } });
        flushStagedWrites();
        fireEvent.keyDown(tagInput, { key: "Enter" });
        flushStagedWrites();
        fireEvent.click(
          within(tagsDialog).getByRole("button", {
            name: "Remove silver from the selected notes",
          }),
        );
        flushStagedWrites();
        fireEvent.click(
          within(tagsDialog).getByRole("button", { name: "Apply to 2 notes" }),
        );
        await settle();

        expect(updateNotesTags).toHaveBeenCalledWith({
          add: ["gold"],
          collectionId: 1,
          noteIds: [1, 2],
          remove: ["silver"],
        });
        expect(screen.queryByRole("dialog", { name: "Tags" })).toBeNull();
      }

      // Clear all tags: cancel then confirm.
      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();
      {
        const tagsDialog2 = screen.getByRole("dialog", { name: "Tags" });
        fireEvent.click(
          within(tagsDialog2).getByRole("button", { name: "Clear all tags…" }),
        );
        await settle();
        {
          const clearDialog = screen.getByRole("dialog", {
            name: "Remove all tags from 2 notes?",
          });
          fireEvent.click(
            within(clearDialog).getByRole("button", { name: "Cancel" }),
          );
          await settle();
        }
        fireEvent.click(
          within(tagsDialog2).getByRole("button", { name: "Clear all tags…" }),
        );
        await settle();
        {
          const clearDialog2 = screen.getByRole("dialog", {
            name: "Remove all tags from 2 notes?",
          });
          fireEvent.click(
            within(clearDialog2).getByRole("button", {
              name: "Remove all tags",
            }),
          );
          await settle();
        }

        expect(updateNotesTags).toHaveBeenLastCalledWith({
          add: [],
          collectionId: 1,
          noteIds: [1, 2],
          remove: ["silver", "rare"],
        });
      }

      // Vocabulary load error still opens the panel.
      vi.mocked(getTags).mockRejectedValueOnce(new Error("tag load fail"));
      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();
      {
        const failedTagsDialog = screen.getByRole("dialog", { name: "Tags" });

        expect(failedTagsDialog).toHaveTextContent("Suggestions unavailable");

        fireEvent.click(
          within(failedTagsDialog).getByRole("button", { name: "Cancel" }),
        );
        await settle();
      }
      // Apply failure keeps the panel open with error.
      vi.mocked(updateNotesTags).mockRejectedValueOnce(
        new Error("tags apply fail"),
      );
      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();
      {
        const errorTagsDialog = screen.getByRole("dialog", { name: "Tags" }),
          errorTagInput = within(errorTagsDialog).getByRole("combobox", {
            name: "Add a tag",
          });
        fireEvent.input(errorTagInput, { target: { value: "gold" } });
        flushStagedWrites();
        fireEvent.keyDown(errorTagInput, { key: "Enter" });
        flushStagedWrites();
        fireEvent.click(
          within(errorTagsDialog).getByRole("button", {
            name: "Apply to 2 notes",
          }),
        );
        await settle();

        expect(within(errorTagsDialog).getByRole("alert")).toHaveTextContent(
          "tags apply fail",
        );

        fireEvent.click(
          within(errorTagsDialog).getByRole("button", { name: "Cancel" }),
        );
        await settle();
      }
      // Ownership success and failure.
      fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
      await settle();
      {
        const ownershipDialog = screen.getByRole("dialog", {
          name: "Ownership",
        });
        fireEvent.click(
          within(ownershipDialog).getByRole("radio", { name: "Owned" }),
        );
        flushStagedWrites();
        fireEvent.click(
          within(ownershipDialog).getByRole("button", {
            name: "Apply to 2 notes",
          }),
        );
        await settle();

        expect(updateNotesOwned).toHaveBeenCalledWith(1, [1, 2], true);
        expect(screen.queryByRole("dialog", { name: "Ownership" })).toBeNull();
      }

      vi.mocked(updateNotesOwned).mockRejectedValueOnce(new Error("own fail"));
      fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
      await settle();
      {
        const errorOwnershipDialog = screen.getByRole("dialog", {
          name: "Ownership",
        });
        fireEvent.click(
          within(errorOwnershipDialog).getByRole("radio", { name: "Unowned" }),
        );
        flushStagedWrites();
        fireEvent.click(
          within(errorOwnershipDialog).getByRole("button", {
            name: "Apply to 2 notes",
          }),
        );
        await settle();

        expect(
          within(errorOwnershipDialog).getByRole("alert"),
        ).toHaveTextContent("own fail");

        fireEvent.click(
          within(errorOwnershipDialog).getByRole("button", { name: "Cancel" }),
        );
        await settle();
      }
      fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
      await settle();
      {
        const unownedDialog = screen.getByRole("dialog", {
          name: "Ownership",
        });
        fireEvent.click(
          within(unownedDialog).getByRole("radio", { name: "Unowned" }),
        );
        flushStagedWrites();
        fireEvent.click(
          within(unownedDialog).getByRole("button", {
            name: "Apply to 2 notes",
          }),
        );
        await settle();

        expect(updateNotesOwned).toHaveBeenLastCalledWith(1, [1, 2], false);
      }
      // Move selection: failure then success.
      fireEvent.click(screen.getByRole("button", { name: "Move to…" }));
      await settle();
      {
        const moveDialog = screen.getByRole("dialog", {
          name: "Move 2 notes",
        });
        fireEvent.change(
          within(moveDialog).getByRole("combobox", {
            name: "Collection",
          }),
          { target: { value: "" } },
        );
        flushStagedWrites();
        fireEvent.change(
          within(moveDialog).getByRole("combobox", {
            name: "Collection",
          }),
          { target: { value: "2" } },
        );
        flushStagedWrites();
        vi.mocked(moveNotes).mockRejectedValueOnce(new Error("move fail"));
        fireEvent.click(
          within(moveDialog).getByRole("button", { name: "Move" }),
        );
        await settle();

        expect(within(moveDialog).getByRole("alert")).toHaveTextContent(
          "move fail",
        );

        fireEvent.click(
          within(moveDialog).getByRole("checkbox", {
            name: "Show Archive after moving",
          }),
        );
        flushStagedWrites();
        fireEvent.click(
          within(moveDialog).getByRole("button", { name: "Move" }),
        );
        await settle();

        expect(moveNotes).toHaveBeenCalledWith({
          ids: [1, 2],
          position: {
            mode: "end",
            referenceId: undefined,
          },
          sourceCollectionId: 1,
          targetCollectionId: 2,
        });

        await settle();

        expect(
          screen.queryByRole("dialog", { name: "Move 2 notes" }),
        ).toBeNull();
      }

      // Row move cancel and bulk delete single: error then success.
      fireEvent.click(
        screen.getAllByRole("button", { name: /Actions for/ })[0],
      );
      await settle();
      fireEvent.click(menuItem("Move to…"));
      await settle();
      {
        const singleMoveDialog = screen.getByRole("dialog", {
          name: "Move note",
        });

        expect(singleMoveDialog).toHaveTextContent("Show Archive after moving");

        fireEvent.click(
          within(singleMoveDialog).getByRole("button", { name: "Cancel" }),
        );
        await settle();
      }
      fireEvent.click(screen.getByRole("checkbox", { name: "Select 1 Leu" }));
      flushStagedWrites();
      vi.mocked(deleteNote).mockRejectedValueOnce(new Error("delete fail"));
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      await settle();
      {
        const singleDeleteDialog = screen.getByRole("dialog", {
          name: "Delete 1 selected note?",
        });
        fireEvent.click(
          within(singleDeleteDialog).getByRole("button", { name: "Delete" }),
        );
        await settle();

        expect(rowTexts()).toHaveLength(1);
      }

      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      await settle();
      {
        const singleDeleteDialog2 = screen.getByRole("dialog", {
          name: "Delete 1 selected note?",
        });
        fireEvent.click(
          within(singleDeleteDialog2).getByRole("button", { name: "Delete" }),
        );
        await settle();

        expect(rowTexts()).toHaveLength(0);
        expect(
          screen.getByText("No notes in this collection yet."),
        ).toBeInTheDocument();
      }

      rendered.unmount();
    }
  });

  test("escape closes the image popover before the collection slideshow", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection(
      "/catalog/collections/1/view#slideshow/1/preview/front",
    );
    await waitLoaded();

    expect(screen.getByTestId("location")).toHaveTextContent(
      "#slideshow/1/preview/front",
    );

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("#slideshow/1");
    expect(screen.queryByRole("button", { name: "Close preview" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "10 Lei" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("location")).not.toHaveTextContent("slideshow");

    rendered.unmount();
  });

  test("covers row actions, single delete, editor and slideshow overlays, reorder and escape handling", async () => {
    expect.hasAssertions();

    {
      setupApi();
      const rendered = renderCollection("/catalog/collections/1/view");
      await waitLoaded();
      // Copy details success and failure from the row actions menu.
      {
        const firstActions = screen.getByRole("button", {
          name: "Actions for 10 Lei",
        });
        fireEvent.click(firstActions);
        await settle();
        fireEvent.click(menuItem("Copy details"));
        await settle();

        expect(clipboardWrite).toHaveBeenCalledWith(
          "10 Lei\t2020-01-02\tC1\tPMG\tXF 40\t\tS1\thttps://example.com/1\tsilver\t",
        );
        await expect(
          screen.findByText("Note details copied"),
        ).resolves.toBeInTheDocument();

        clipboardWrite.mockRejectedValueOnce(new Error("clipboard fail"));
        fireEvent.click(firstActions);
        await settle();
        fireEvent.click(menuItem("Copy details"));
        await settle();

        await expect(
          screen.findByText("clipboard fail"),
        ).resolves.toBeInTheDocument();

        // Row action Open opens the slideshow; Edit opens the overlay editor.
        fireEvent.click(firstActions);
        await settle();
        fireEvent.click(menuItem("Open"));
        await settle();

        expect(screen.getByTestId("location")).toHaveTextContent(
          "#slideshow/1",
        );
        expect(screen.getByRole("dialog", { name: "10 Lei" })).toHaveAttribute(
          "data-note-id",
          "1",
        );

        fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
        await settle();

        expect(screen.getByTestId("location")).toHaveTextContent(
          "overlay=edit",
        );
        expect(screen.getByTestId("collection-editor")).toHaveAttribute(
          "data-note-id",
          "1",
        );

        // Escape in a focused editor field blurs it; the next Escape triggers the dirty guard.
        const editorField = document.createElement("input");
        requireValue(
          document.querySelector<HTMLElement>(".edit-note-overlay"),
        ).append(editorField);
        editorField.focus();
        flushStagedWrites();
        fireEvent.keyDown(editorField, { key: "Escape" });
        await settle();

        expect(screen.getByTestId("collection-editor")).toBeInTheDocument();
        expect(editorField).not.toHaveFocus();

        fireEvent.click(screen.getByRole("button", { name: "Make dirty" }));
        fireEvent.click(screen.getByRole("button", { name: "Open preview" }));
        fireEvent.keyDown(document.body, { key: "Escape" });
        await settle();

        expect(screen.getByTestId("collection-editor")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
        fireEvent.keyDown(document.body, { key: "Escape" });
        await settle();
        {
          const discardDialog = screen.getByRole("dialog", {
            name: "Discard changes?",
          });
          // Repeated close attempts while a confirmation is open are ignored.
          fireEvent.click(
            screen.getByRole("button", { name: "Cancel editor" }),
          );
          await settle();

          expect(screen.getByTestId("collection-editor")).toBeInTheDocument();

          fireEvent.click(
            within(discardDialog).getByRole("button", { name: "Keep editing" }),
          );
          await settle();

          expect(screen.getByTestId("collection-editor")).toBeInTheDocument();
        }

        fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
        await settle();
        {
          const discardDialog2 = screen.getByRole("dialog", {
            name: "Discard changes?",
          });
          fireEvent.click(
            within(discardDialog2).getByRole("button", { name: "Discard" }),
          );
          await settle();
        }

        expect(screen.queryByTestId("collection-editor")).toBeNull();
        expect(screen.getByRole("dialog", { name: "10 Lei" })).toHaveAttribute(
          "data-note-id",
          "1",
        );

        fireEvent.click(
          screen.getByRole("button", { name: "Close slideshow" }),
        );
        await settle();

        expect(screen.getByTestId("location")).not.toHaveTextContent("#");

        // Save stay reloads and keeps editor; Save closes and toasts.
        vi.mocked(getNotes).mockClear();
        fireEvent.click(
          screen.getByRole("button", { name: "Actions for 10 Lei" }),
        );
        flushStagedWrites();
        fireEvent.click(menuItem("Edit"));
        await settle();
        fireEvent.click(screen.getByRole("button", { name: "Save stay" }));
        await settle();

        expect(screen.getByTestId("collection-editor")).toBeInTheDocument();
        expect(screen.getByText("10 Lei")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Save editor" }));
        await settle();

        expect(screen.queryByTestId("collection-editor")).toBeNull();
      }

      // Create from Add note: dirty confirmation and save.
      vi.mocked(getNotes).mockClear();
      fireEvent.click(screen.getByRole("button", { name: "Add note" }));
      await settle();

      expect(screen.getByTestId("collection-editor")).toHaveAttribute(
        "data-note-id",
        "undefined",
      );

      fireEvent.click(screen.getByRole("button", { name: "Make dirty" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
      await settle();
      {
        const createDiscard = screen.getByRole("dialog", {
          name: "Discard new note?",
        });
        fireEvent.click(
          within(createDiscard).getByRole("button", { name: "Discard" }),
        );
        await settle();
      }

      expect(screen.queryByTestId("collection-editor")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Add note" }));
      await settle();
      fireEvent.click(screen.getByRole("button", { name: "Save editor" }));
      await settle();

      expect(screen.queryByTestId("collection-editor")).toBeNull();
      expect(screen.getByText("Saved note")).toBeInTheDocument();

      // Create overlay preview callbacks.
      fireEvent.click(screen.getByRole("button", { name: "Add note" }));
      await settle();
      fireEvent.click(screen.getByRole("button", { name: "Open preview" }));
      fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
      fireEvent.click(screen.getByRole("button", { name: "Make clean" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
      await settle();

      expect(screen.queryByTestId("collection-editor")).toBeNull();

      // Insert note below opens create with after hash and clean cancel closes.
      {
        const secondActions = screen.getByRole("button", {
          name: "Actions for 2 Lei",
        });
        fireEvent.click(secondActions);
        await settle();
        fireEvent.click(menuItem("Insert note below"));
        await settle();

        expect(screen.getByTestId("location")).toHaveTextContent(
          "#new?after=2",
        );

        fireEvent.click(screen.getByRole("button", { name: "Make clean" }));
        fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
        await settle();
        // Move dialog closes on Escape.
        fireEvent.click(secondActions);
        await settle();
        fireEvent.click(menuItem("Move to…"));
        await settle();

        expect(
          screen.getByRole("dialog", { name: "Move note" }),
        ).toBeInTheDocument();

        fireEvent.keyDown(document.body, { key: "Escape" });
        await settle();

        expect(screen.queryByRole("dialog", { name: "Move note" })).toBeNull();
      }

      // Row action reorder down/up changes order and updates footer hint.
      {
        const thirdActions = screen.getByRole("button", {
          name: "Actions for 1 Leu",
        });
        fireEvent.click(thirdActions);
        await settle();
        fireEvent.click(menuItem("Move up"));
        await settle();

        expect(reorderNotes).toHaveBeenCalledWith([1, 99, THIRD_NOTE_ID, 2], 1);
        expect(rowTexts().join(" ")).toContain("1 Leu");
        expect(
          document.querySelector(".table-footer-hint")?.textContent,
        ).toContain("Drag the handle");

        fireEvent.click(
          screen.getByRole("button", { name: "Actions for 1 Leu" }),
        );
        await settle();
        fireEvent.click(menuItem("Move down"));
        await settle();

        expect(reorderNotes).toHaveBeenLastCalledWith(
          [1, 99, 2, THIRD_NOTE_ID],
          1,
        );
      }

      // Keyboard Alt+Arrow reorders the focused row.
      {
        const firstRow = requireValue(
          document.querySelector<HTMLElement>("tr.table-row-link"),
        );
        firstRow.focus();
        flushStagedWrites();
        fireEvent.keyDown(firstRow, { altKey: true, key: "ArrowDown" });
        await waitFor(() => {
          expect(reorderNotes).toHaveBeenCalledWith(
            [99, 1, 2, THIRD_NOTE_ID],
            1,
          );
        });
        await settle();
      }

      // Slideshow row click and Escape close.
      fireEvent.click(screen.getByText("C1"));
      await settle();

      expect(screen.getByRole("dialog", { name: "10 Lei" })).toHaveAttribute(
        "data-note-id",
        "1",
      );

      fireEvent.keyDown(document.body, { key: "Escape" });
      await settle();
      await delay(SLIDESHOW_CLOSE_DELAY_MS);
      await settle();

      expect(screen.queryByRole("dialog", { name: "10 Lei" })).toBeNull();

      // Single row delete cancel, failure and success.
      fireEvent.click(
        screen.getByRole("button", { name: "Actions for 10 Lei" }),
      );
      await settle();
      fireEvent.click(menuItem("Delete"));
      await settle();
      {
        const deleteNoteDialog = screen.getByRole("dialog", {
          name: "Delete C1 · 10 Lei?",
        });
        fireEvent.click(
          within(deleteNoteDialog).getByRole("button", { name: "Cancel" }),
        );
        await settle();
      }

      expect(screen.getByText("10 Lei")).toBeInTheDocument();

      vi.mocked(deleteNote).mockRejectedValueOnce(
        new Error("single delete fail"),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Actions for 10 Lei" }),
      );
      await settle();
      fireEvent.click(menuItem("Delete"));
      await settle();
      {
        const deleteNoteDialog2 = screen.getByRole("dialog", {
          name: "Delete C1 · 10 Lei?",
        });
        fireEvent.click(
          within(deleteNoteDialog2).getByRole("button", { name: "Delete" }),
        );
        await settle();
      }

      await expect(
        screen.findByText("single delete fail"),
      ).resolves.toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: "Actions for 10 Lei" }),
      );
      await settle();
      fireEvent.click(menuItem("Delete"));
      await settle();
      {
        const deleteNoteDialog3 = screen.getByRole("dialog", {
          name: "Delete C1 · 10 Lei?",
        });
        fireEvent.click(
          within(deleteNoteDialog3).getByRole("button", { name: "Delete" }),
        );
        await settle();
      }

      expect(rowTexts()).toHaveLength(3);
      await expect(
        screen.findByText("Note deleted"),
      ).resolves.toBeInTheDocument();

      rendered.unmount();
    }
  });

  test("covers tag filtering, drag reorder, keyboard commands, bulk tab handoff and repaint errors", async () => {
    expect.hasAssertions();

    {
      setupApi();
      const rendered = renderCollection("/catalog/collections/1/view");
      await waitLoaded();
      // Tag cell click filters rows.
      fireEvent.click(screen.getAllByRole("button", { name: "silver" })[0]);
      await settle();

      expect(rowTexts()).toHaveLength(2);

      fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
      await settle();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      // Drag reorder: self drop is ignored, then drop onto another row reorders.
      {
        const transfer = {
          effectAllowed: "",
          setData: vi.fn(),
          setDragImage: vi.fn(),
        };
        handles()[0].dispatchEvent(
          dragEvent("dragstart", { dataTransfer: transfer }),
        );
        flushStagedWrites();
        rows()[0].dispatchEvent(dragEvent("drop"));
        await settle();

        expect(reorderNotes).not.toHaveBeenCalled();

        handles()[0].dispatchEvent(
          dragEvent("dragstart", { dataTransfer: transfer }),
        );
        flushStagedWrites();
        rows()[1].getBoundingClientRect = makeRowRect;
        rows()[1].dispatchEvent(dragEvent("dragover", { clientY: 30 }));
        flushStagedWrites();
        rows()[1].dispatchEvent(dragEvent("drop", { clientY: 30 }));
        await settle();

        expect(reorderNotes).toHaveBeenCalledWith([2, 1, THIRD_NOTE_ID], 1);
      }

      // Sort non-default blocks keyboard reorder with an info toast.
      fireEvent.click(screen.getByRole("button", { name: "Denomination" }));
      await settle();
      {
        const firstRow = requireValue(rows().item(0));
        firstRow.focus();
        flushStagedWrites();
        fireEvent.keyDown(firstRow, { altKey: true, key: "ArrowDown" });
        await settle();
        await waitFor(() => {
          expect(
            screen.getAllByText("Sort by # ascending to reorder").length,
          ).toBeGreaterThan(0);
        });
      }
      fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
      await settle();
      // Keyboard delete opens confirm; keyboard create opens overlay and clean cancel closes.
      {
        const firstRow = requireValue(rows().item(0));
        firstRow.focus();
        flushStagedWrites();
        fireEvent.keyDown(firstRow, { key: "d" });
        await settle();
        {
          const keyDeleteDialog = screen.getByRole("dialog", {
            name: "Delete C2 · 2 Lei?",
          });
          fireEvent.click(
            within(keyDeleteDialog).getByRole("button", { name: "Cancel" }),
          );
          await settle();
        }
        fireEvent.keyDown(firstRow, { key: "a" });
        await settle();

        expect(screen.getByTestId("location")).toHaveTextContent("#new?after=");

        fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
        await settle();
      }
      // Escape on filter anchor clears active filter.
      await filterCatalog("C1");
      focusTableAnchor();
      flushStagedWrites();
      fireEvent.keyDown(
        requireValue(
          document.querySelector<HTMLElement>(".table-focus-anchor"),
        ),
        { key: "Escape" },
      );
      await settle();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      // Non-contiguous selection blocks reorder; boundary moves are ignored.
      {
        const callsBefore = vi.mocked(reorderNotes).mock.calls.length;
        fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
        fireEvent.click(screen.getByRole("checkbox", { name: "Select 1 Leu" }));
        flushStagedWrites();

        expect(
          screen.getByRole("region", { name: "Selection actions" }),
        ).toHaveTextContent("Select a continuous range to reorder");

        await pressAltArrow(requireValue(rows().item(0)), "ArrowDown");

        expect(vi.mocked(reorderNotes)).toHaveBeenCalledTimes(callsBefore);

        fireEvent.click(
          screen.getByRole("button", { name: "Clear selection" }),
        );
        flushStagedWrites();
        fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
        flushStagedWrites();
        await pressAltArrow(requireValue(rows().item(0)), "ArrowUp");

        expect(vi.mocked(reorderNotes)).toHaveBeenCalledTimes(callsBefore);

        fireEvent.click(
          screen.getByRole("button", { name: "Clear selection" }),
        );
        flushStagedWrites();
        await pressAltArrow(requireValue(rows().item(2)), "ArrowDown");

        expect(vi.mocked(reorderNotes)).toHaveBeenCalledTimes(callsBefore);
      }

      // Bulk bar Tab handoff focuses the matching row controls.
      {
        fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
        flushStagedWrites();
        const bulk = screen.getByRole("region", { name: "Selection actions" }),
          bulkButtons = [
            ...bulk.querySelectorAll<HTMLButtonElement>(
              "button:not([disabled]):not([tabindex='-1'])",
            ),
          ];
        bulkButtons[0].focus();
        flushStagedWrites();
        fireEvent.keyDown(bulk, { key: "Tab", shiftKey: true });
        await settle();

        expect(
          screen.getByRole("button", { name: "Actions for 1 Leu" }),
        ).toHaveFocus();

        requireValue(bulkButtons.at(-1)).focus();
        flushStagedWrites();
        fireEvent.keyDown(bulk, { key: "Tab" });
        await settle();

        expect(
          screen.getByRole("checkbox", { name: "Select 1 Leu" }),
        ).toHaveFocus();
      }

      // Tags button toggles an open panel closed, and repaint failure surfaces.
      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();

      expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();

      expect(screen.queryByRole("dialog", { name: "Tags" })).toBeNull();

      vi.mocked(getNotes).mockRejectedValueOnce(new Error("repaint fail"));
      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();
      {
        const repaintTagsDialog = screen.getByRole("dialog", { name: "Tags" }),
          repaintInput = within(repaintTagsDialog).getByRole("combobox", {
            name: "Add a tag",
          });
        fireEvent.input(repaintInput, { target: { value: "gold" } });
        flushStagedWrites();
        fireEvent.keyDown(repaintInput, { key: "Enter" });
        flushStagedWrites();
        fireEvent.click(
          within(repaintTagsDialog).getByRole("button", {
            name: "Apply to 1 note",
          }),
        );
        await settle();

        expect(screen.getByRole("alert")).toHaveTextContent("repaint fail");
      }

      rendered.unmount();
    }
  });

  test("covers compact menu, scroll handoff, focus restoration, selection edges and connection reasons", async () => {
    expect.hasAssertions();

    {
      setupApi();
      const rendered = renderCollection("/catalog/collections/1/view");
      await waitLoaded();
      // Tag field suggestions read the note tag vocabulary.
      {
        fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
        await settle();
        fireEvent.click(screen.getByRole("menuitemradio", { name: "Tags" }));
        await settle();
        const tagsFilter = screen.getByRole("searchbox", {
          name: "Filter Tags",
        });
        fireEvent.input(tagsFilter, { target: { value: "si" } });
        await settle();
        fireEvent.keyDown(tagsFilter, { key: "Escape" });
        await settle();
      }
      fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
      await settle();
      fireEvent.click(screen.getByRole("menuitemradio", { name: "Catalog" }));
      await settle();
      // Filter ArrowDown hands off to the first row.
      {
        const filterInput = screen.getByRole("searchbox", {
          name: "Filter Catalog",
        });
        fireEvent.keyDown(filterInput, { key: "ArrowDown" });
        await settle();
      }
      // Closing find with no match restores focus to the table anchor.
      await findInView("zzz");
      await closeFind();
      // Escape in bulk bar without an active row returns focus to the anchor.
      focusTableAnchor();
      flushStagedWrites();
      fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
      flushStagedWrites();
      fireEvent.keyDown(
        screen.getByRole("region", { name: "Selection actions" }),
        {
          key: "Escape",
        },
      );
      await settle();

      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).toBeNull();

      // Scrollbar handoff triggers TableSurface scroll and navigation callbacks.
      {
        const frames: FrameRequestCallback[] = [],
          raf = vi
            .spyOn(globalThis, "requestAnimationFrame")
            .mockImplementation((callback) => {
              frames.push(callback);
              return frames.length;
            }),
          caf = vi.spyOn(globalThis, "cancelAnimationFrame").mockReturnValue(),
          scroller = requireValue(
            document.querySelector<HTMLElement>(".table-scroll-x"),
          );
        Object.defineProperties(scroller, {
          clientHeight: {
            configurable: true,
            value: 400,
          },
          clientWidth: {
            configurable: true,
            value: 300,
          },
          scrollHeight: {
            configurable: true,
            value: 1200,
          },
          scrollTop: {
            configurable: true,
            value: 0,
            writable: true,
          },
          scrollWidth: {
            configurable: true,
            value: 800,
          },
        });
        dispatchEvent(new Event("resize"));
        frames.at(-1)?.(0);
        scroller.dispatchEvent(new Event("scroll"));
        frames.at(-1)?.(0);
        await settle();
        {
          const scrollbar = screen.getByRole("scrollbar", {
            name: "Scroll notes table vertically",
          });
          fireEvent.keyDown(scrollbar, { key: "End" });
          fireEvent.keyDown(scrollbar, { key: "Home" });
          fireEvent.keyDown(scrollbar, { key: "PageDown" });
          fireEvent.keyDown(scrollbar, { key: "PageUp" });
          await settle();
        }
        raf.mockRestore();
        caf.mockRestore();
      }
      // Hidden selection with no visible selected rows ignores keyboard reorder.
      fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
      flushStagedWrites();
      await filterCatalog("C1");
      await pressAltArrow(
        requireValue(
          document.querySelector<HTMLTableRowElement>("tr.table-row-link"),
        ),
        "ArrowDown",
      );
      fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
      flushStagedWrites();
      fireEvent.click(
        screen.getByRole("button", { name: /Edit Catalog filter/ }),
      );
      flushStagedWrites();
      {
        const editFilter = screen.getByRole("textbox", {
          name: "Edit Catalog filter",
        });
        fireEvent.input(editFilter, { target: { value: "" } });
        flushStagedWrites();
        fireEvent.keyDown(editFilter, { key: "Enter" });
        await settle();
      }
      // Enter on a focused row checkbox opens the slideshow.
      {
        const rowCheckbox = screen.getByRole("checkbox", {
            name: "Select 2 Lei",
          }),
          rowElement = requireValue(
            rowCheckbox.closest<HTMLTableRowElement>("tr"),
          );
        fireEvent.click(rowCheckbox);
        flushStagedWrites();
        rowElement.focus();
        flushStagedWrites();
        rowCheckbox.focus();
        flushStagedWrites();
        fireEvent.keyDown(rowCheckbox, { key: "Enter" });
        await settle();
      }

      expect(screen.getByRole("dialog", { name: "2 Lei" })).toHaveAttribute(
        "data-note-id",
        "2",
      );

      fireEvent.keyDown(document.body, { key: "Escape" });
      await settle();
      fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
      flushStagedWrites();
      // Create shortcut without a focused row opens create overlay.
      blurActiveElement();
      fireEvent.keyDown(document.body, { key: "a" });
      await settle();

      expect(screen.getByTestId("location")).toHaveTextContent("#new");

      fireEvent.click(screen.getByRole("button", { name: "Open preview" }));
      fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
      fireEvent.click(screen.getByRole("button", { name: "Make clean" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
      await settle();
      // Deleting a selected row filters it out of the selection set.
      fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
      flushStagedWrites();
      fireEvent.click(
        screen.getByRole("button", { name: "Actions for 10 Lei" }),
      );
      await settle();
      fireEvent.click(menuItem("Delete"));
      await settle();
      {
        const deleteDialog = screen.getByRole("dialog", {
          name: "Delete C1 · 10 Lei?",
        });
        fireEvent.click(
          within(deleteDialog).getByRole("button", { name: "Delete" }),
        );
        await settle();
      }

      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).toBeNull();

      rendered.unmount();
    }

    // Connection failure reasons are promoted instead of displayed locally.
    {
      setupApi();
      vi.mocked(getNotes).mockRejectedValueOnce(
        Object.assign(new Error("offline"), { reason: "server" }),
      );
      const connectionFailure = renderCollection("/catalog/collections/1/view");
      await waitLoaded();

      expect(
        screen.queryByText("Couldn’t load this collection’s notes."),
      ).toBeNull();

      connectionFailure.unmount();
    }

    // A late failure from a previous collection is ignored.
    {
      setupApi();
      const { promise, reject } = Promise.withResolvers<never>();
      vi.mocked(getNotes)
        .mockImplementationOnce(async () => {
          await Promise.resolve();
          return promise;
        })
        .mockResolvedValueOnce({
          notes: [
            makeNote({ collection_id: 2, denomination: "Archive note", id: 9 }),
          ],
        });
      {
        const stale = renderCollection("/catalog/collections/1/view");
        await settle(STALE_SETTLE_TICKS);
        fireEvent.click(screen.getByRole("button", { name: "Go to Archive" }));
        await waitLoaded();
        reject(new Error("late failure"));
        await settle();

        expect(
          screen.getByRole("heading", { name: "Archive" }),
        ).toBeInTheDocument();
        expect(screen.queryByText("late failure")).toBeNull();

        stale.unmount();
      }
    }
  });

  test("covers editor overlay callbacks, save routing variants, deletion and adjacent navigation", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    const editor = (): HTMLElement => screen.getByTestId("collection-editor");

    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();

    expect(editor()).toHaveAttribute("data-overlay", "true");
    expect(editor()).toHaveAttribute("data-cancel-label", "Close");
    expect(editor()).toHaveAttribute("data-initial-mode", "end");
    expect(editor()).toHaveAttribute("data-reference-id", "undefined");
    expect(editor()).toHaveAttribute("data-total-notes", "3");

    fireEvent.click(screen.getByRole("button", { name: "Editor ready" }));
    fireEvent.click(screen.getByRole("button", { name: "Call add before" }));
    fireEvent.click(screen.getByRole("button", { name: "Call delete editor" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "undefined");

    fireEvent.click(screen.getByRole("button", { name: "Editor next" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "1");

    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();
    fireEvent.click(
      screen.getByRole("button", { name: "Jump editor out of range" }),
    );
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "undefined");

    fireEvent.click(screen.getByRole("button", { name: "Jump editor to 2" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "2");
    expect(editor()).toHaveAttribute("data-current-position", "2");
    expect(editor()).toHaveAttribute("data-next-id", "3");
    expect(editor()).toHaveAttribute("data-previous-id", "1");

    fireEvent.click(screen.getByRole("button", { name: "Editor previous" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "1");

    fireEvent.click(screen.getByRole("button", { name: "Editor next" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "2");

    fireEvent.click(screen.getByRole("button", { name: "Editor next" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "3");

    fireEvent.click(screen.getByRole("button", { name: "Call add before" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "undefined");
    expect(editor()).toHaveAttribute("data-initial-mode", "before");
    expect(editor()).toHaveAttribute("data-reference-id", "3");
    expect(screen.getByTestId("location")).toHaveTextContent("before=3");

    fireEvent.click(screen.getByRole("button", { name: "Editor previous" }));
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "2");

    fireEvent.click(screen.getByRole("button", { name: "Make dirty" }));
    fireEvent.click(screen.getByRole("button", { name: "Call delete editor" }));
    await settle();
    {
      const cancelDelete = screen.getByRole("dialog", {
        name: "Delete C2 · 2 Lei?",
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Call delete editor" }),
      );
      await settle();
      fireEvent.click(
        within(cancelDelete).getByRole("button", { name: "Cancel" }),
      );
      await settle();
    }

    expect(editor()).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Discard changes?" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    await settle();

    fireEvent.click(screen.getByRole("button", { name: "Call delete editor" }));
    await settle();
    {
      const confirmDelete = screen.getByRole("dialog", {
        name: "Delete C2 · 2 Lei?",
      });
      fireEvent.click(
        within(confirmDelete).getByRole("button", { name: "Delete" }),
      );
      await settle();
    }

    await expect(
      screen.findByText("Note deleted"),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByTestId("collection-editor")).toBeNull();

    // Save reordered route clears and replaces the note order.
    fireEvent.click(screen.getByRole("button", { name: "Actions for 10 Lei" }));
    await settle();
    fireEvent.click(menuItem("Edit"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save reordered" }));
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();
    expect(rowTexts()[0]).toContain("2 Lei");

    // Save stay keeps the editor, then moved custom message removes the note.
    fireEvent.click(screen.getByRole("button", { name: "Actions for 1 Leu" }));
    await settle();
    fireEvent.click(menuItem("Edit"));
    await settle();
    fireEvent.click(
      screen.getByRole("button", { name: "Save stay slideshow" }),
    );
    await settle();

    expect(editor()).toHaveAttribute("data-note-id", "3");

    fireEvent.click(screen.getByRole("button", { name: "Save moved custom" }));
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();
    await expect(
      screen.findByText("Moved with custom message"),
    ).resolves.toBeInTheDocument();

    // Default moved message and toast, with the moved note selected.
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Actions for 10 Lei" }));
    await settle();
    fireEvent.click(menuItem("Edit"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save moved" }));
    await settle();

    await expect(
      screen.findByText("Moved to Archive."),
    ).resolves.toBeInTheDocument();

    rendered.unmount();
  });

  test("covers slideshow editor, preview callbacks and delete while slideshow", async () => {
    expect.hasAssertions();

    setupApi();
    const first = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByText("C1"));
    await settle();

    expect(screen.getByRole("dialog", { name: "10 Lei" })).toHaveAttribute(
      "data-note-id",
      "1",
    );

    clipboardWrite.mockRejectedValueOnce(new Error("copy fail"));
    fireEvent.click(screen.getByRole("button", { name: "Copy fields" }));
    await settle();

    await expect(
      screen.findByText("Could not copy note details to clipboard."),
    ).resolves.toBeInTheDocument();

    const counter = screen.getByRole("textbox", { name: "Note position" });
    fireEvent.click(counter);
    flushStagedWrites();
    const jumpInput = screen.getByRole("textbox", { name: "Note position" });
    fireEvent.input(jumpInput, { target: { value: "2" } });
    flushStagedWrites();
    fireEvent.keyDown(jumpInput, { key: "Enter" });
    await settle();

    expect(screen.getByRole("dialog", { name: "2 Lei" })).toHaveAttribute(
      "data-note-id",
      "2",
    );

    first;

    // Reopen note one directly via row click after closing preview/slideshow.
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();
    await delay(SLIDESHOW_CLOSE_DELAY_MS);
    await settle();
    fireEvent.click(screen.getByText("C1"));
    await settle();

    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("overlay=edit");
    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "1",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Save stay slideshow" }),
    );
    await settle();

    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Editor next" }));
    await settle();

    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "2",
    );

    fireEvent.click(screen.getByRole("button", { name: "Editor previous" }));
    await settle();

    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Save editor" }));
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();
    expect(screen.getByRole("dialog", { name: "10 Lei" })).toBeInTheDocument();

    // Add before from the slideshow edit overlay opens create over slideshow.
    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Call add before" }));
    await settle();

    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "undefined",
    );
    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-initial-mode",
      "before",
    );

    fireEvent.click(screen.getByRole("button", { name: "Save editor" }));
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();
    expect(
      screen.getByRole("dialog", { name: "Saved note" }),
    ).toBeInTheDocument();

    // Topbar add before opens create overlay over slideshow; moved save clears.
    fireEvent.click(
      screen.getByRole("button", { name: "Add before this note" }),
    );
    await settle();

    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "undefined",
    );

    fireEvent.click(screen.getByRole("button", { name: "Save moved" }));
    await settle();

    await expect(
      screen.findByText("Moved to Archive."),
    ).resolves.toBeInTheDocument();

    // Reopen slideshow and delete the editing note while slideshow is open.
    fireEvent.click(screen.getByText("C2"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Call delete editor" }));
    await settle();
    {
      const slideDelete = screen.getByRole("dialog", {
        name: "Delete C2 · 2 Lei?",
      });
      fireEvent.click(
        within(slideDelete).getByRole("button", { name: "Delete" }),
      );
      await settle();
    }

    await expect(
      screen.findByText("Note deleted"),
    ).resolves.toBeInTheDocument();

    first.unmount();

    // Preview slot callbacks wire through the collection screen.
    setupApi();
    const second = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByText("C1"));
    await settle();
    fireEvent.keyDown(window, { key: "Enter" });
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("preview");

    const previewDialog = requireValue(
        screen
          .getByRole("button", { name: "Show next image" })
          .closest<HTMLElement>('[role="dialog"]'),
      ),
      position = within(previewDialog).getByRole("spinbutton", {
        name: "Image position",
      });
    fireEvent.click(position);
    flushStagedWrites();
    const previewInput = within(previewDialog).getByRole("textbox", {
      name: "Image position",
    });
    fireEvent.input(previewInput, { target: { value: "2" } });
    flushStagedWrites();
    fireEvent.keyDown(previewInput, { key: "Enter" });
    await settle();
    fireEvent.keyDown(window, { key: "End" });
    fireEvent.keyDown(window, { key: "Home" });
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Show next image" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Show previous image" }),
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    await settle();
    second.unmount();
  });

  test("covers empty editor navigation and deleting notes without display order", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getNotes).mockResolvedValueOnce({ notes: [] });
    const empty = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Editor next" }));
    await settle();

    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "undefined",
    );

    empty.unmount();

    setupApi();
    vi.mocked(getNotes).mockResolvedValueOnce({
      notes: [
        makeNote({
          collection_id: 1,
          denomination: "Ordered note",
          display_order: 1,
          id: 1,
        }),
        makeNote({
          collection_id: 1,
          denomination: "Unordered note",
          display_order: undefined,
          id: 2,
        }),
      ],
    });
    const unordered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(
      screen.getByRole("button", { name: "Actions for Ordered note" }),
    );
    await settle();
    fireEvent.click(menuItem("Delete"));
    await settle();
    {
      const deleteDialog = screen.getByRole("dialog", {
        name: "Delete Ordered note?",
      });
      fireEvent.click(
        within(deleteDialog).getByRole("button", { name: "Delete" }),
      );
      await settle();
    }

    expect(rowTexts()).toHaveLength(1);

    unordered.unmount();

    setupApi();
    vi.mocked(getNotes).mockResolvedValueOnce({
      notes: [
        makeNote({
          collection_id: 1,
          denomination: "Ordered note",
          display_order: 1,
          id: 1,
        }),
        makeNote({
          collection_id: 1,
          denomination: "Second note",
          display_order: 2,
          id: 2,
        }),
      ],
    });
    const before = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    {
      const transfer = {
        effectAllowed: "",
        setData: vi.fn(),
        setDragImage: vi.fn(),
      };
      handles()[1].dispatchEvent(
        dragEvent("dragstart", { dataTransfer: transfer }),
      );
      flushStagedWrites();
      rows()[0].getBoundingClientRect = makeRowRect;
      rows()[0].dispatchEvent(dragEvent("dragover", { clientY: 5 }));
      flushStagedWrites();
      rows()[0].dispatchEvent(dragEvent("drop", { clientY: 5 }));
      await settle();
    }

    expect(reorderNotes).toHaveBeenCalledWith([2, 1], 1);

    before.unmount();
  });

  test("blurs focused editor fields, closes on Escape or cancel, and restores table focus", async () => {
    expect.hasAssertions();

    setupApi();
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(
      (callback) => {
        callback(0);
        return 1;
      },
    );
    vi.spyOn(globalThis, "cancelAnimationFrame").mockReturnValue();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();

    fireEvent.click(screen.getByRole("button", { name: "Actions for 2 Lei" }));
    await settle();
    fireEvent.click(menuItem("Edit"));
    await settle();

    expect(screen.getByTestId("location")).toHaveTextContent("#edit/2");

    const field = document.createElement("input");
    requireValue(
      document.querySelector<HTMLElement>(".edit-note-overlay"),
    ).append(field);
    field.focus();
    flushStagedWrites();
    fireEvent.keyDown(field, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("collection-editor")).toBeInTheDocument();
    expect(field).not.toHaveFocus();
    expect(screen.getByTestId("location")).toHaveTextContent("#edit/2");

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();
    expect(screen.getByTestId("location")).not.toHaveTextContent("#edit/2");

    await waitFor(() => {
      expect(requireActiveHtmlElement().dataset.index).toBe("1");
    });

    fireEvent.click(screen.getByRole("button", { name: "Actions for 10 Lei" }));
    await settle();
    fireEvent.click(menuItem("Edit"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();

    await waitFor(() => {
      expect(requireActiveHtmlElement().dataset.index).toBe("0");
    });

    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Cancel editor" }));
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();

    await waitFor(() => {
      expect(requireActiveHtmlElement().dataset.index).toBe("0");
    });

    rendered.unmount();
  });

  test("escape over a slideshow editor blurs then returns to the slideshow", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByText("C1"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    await settle();

    expect(screen.getByTestId("collection-editor")).toHaveAttribute(
      "data-note-id",
      "1",
    );
    expect(screen.getByTestId("location")).toHaveTextContent("overlay=edit");

    const field = document.createElement("input");
    requireValue(
      document.querySelector<HTMLElement>(".edit-note-overlay"),
    ).append(field);
    field.focus();
    flushStagedWrites();
    fireEvent.keyDown(field, { key: "Escape" });
    await settle();

    expect(screen.getByTestId("collection-editor")).toBeInTheDocument();
    expect(field).not.toHaveFocus();

    fireEvent.keyDown(document.body, { key: "Escape" });
    await settle();

    expect(screen.queryByTestId("collection-editor")).toBeNull();
    expect(screen.getByRole("dialog", { name: "10 Lei" })).toHaveAttribute(
      "data-note-id",
      "1",
    );
    expect(screen.getByTestId("location")).toHaveTextContent("#slideshow/1");
    expect(screen.getByTestId("location")).not.toHaveTextContent(
      "overlay=edit",
    );

    rendered.unmount();
  });

  test("consumes navigation-state handoff to toast, reset sort, focus and clear state", async () => {
    expect.hasAssertions();

    setupApi();
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(
      (callback) => {
        frames.push(callback);
        return frames.length;
      },
    );
    vi.spyOn(globalThis, "cancelAnimationFrame").mockReturnValue();
    const defaultState = tableViewStateModule.defaultCollectionTableState();
    localStorage.setItem(
      tableViewStateModule.collectionStorageKey(1),
      JSON.stringify({
        ...defaultState,
        sortDirection: "desc",
        sortKey: "serial",
      }),
    );
    const rendered = renderCollection("/catalog/collections/1/view", "view", {
      highlightNoteIds: [2],
      toast: "Moved to Archive.",
    });
    await waitLoaded();
    for (const frame of frames.splice(0)) {
      frame(0);
    }
    flushStagedWrites();

    await waitFor(() => {
      expect(screen.getByText("Moved to Archive.")).toBeInTheDocument();
    });

    expect(rowTexts()[0]).toContain("10 Lei");
    expect(screen.getByTestId("location-state")).toHaveTextContent("");

    await waitFor(() => {
      expect(requireActiveHtmlElement().dataset.index).toBe("1");
    });

    rendered.unmount();
  });

  test("batches keyboard reorder saves, shows saving state, announces and undoes", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    {
      const firstRow = requireValue(rows().item(0));

      firstRow.focus();
      flushStagedWrites();
      fireEvent.keyDown(firstRow, { altKey: true, key: "ArrowDown" });
      flushStagedWrites();
      fireEvent.keyDown(requireValue(rows().item(1)), {
        altKey: true,
        key: "ArrowDown",
      });
      flushStagedWrites();

      expect(reorderNotes).not.toHaveBeenCalled();
      expect(rowTexts()[0]).toContain("2 Lei");
      expect(rowTexts()[1]).toContain("1 Leu");
      expect(rowTexts()[2]).toContain("10 Lei");

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });

      expect(reorderNotes).toHaveBeenCalledWith([2, THIRD_NOTE_ID, 1], 1);

      await waitFor(() => {
        expect(
          document.querySelector(".table-footer-status"),
        ).toHaveTextContent("Moved to position 3");
      });
      await waitFor(() => {
        expect(document.querySelector(".table-announcer")).toHaveTextContent(
          "Moved to position 3 of 3",
        );
      });

      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await settle();

      expect(reorderNotes).toHaveBeenLastCalledWith([1, 2, THIRD_NOTE_ID], 1);

      await waitFor(() => {
        expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
      });

      expect(rowTexts()[0]).toContain("10 Lei");
    }
    rendered.unmount();
  });

  test("shows a saving indicator during reorder saves and flushes pending moves on unmount", async () => {
    expect.hasAssertions();

    setupApi();
    const pending = Promise.withResolvers<{
      readonly notes: readonly DomainTypes.Note[];
    }>();

    vi.mocked(reorderNotes).mockImplementationOnce(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("button", { name: "Move 2 selected notes down" }),
    );
    await waitFor(() => {
      expect(document.querySelector(".table-footer-status")).toHaveTextContent(
        "Saving manual order...",
      );
    });

    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(screen.getAllByText("Saving manual order…").length).toBeGreaterThan(
      0,
    );

    pending.resolve({ notes: [] });
    await waitFor(() => {
      expect(document.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );
    });

    expect(reorderNotes).toHaveBeenCalledWith([THIRD_NOTE_ID, 1, 2], 1);

    rendered.unmount();

    setupApi();
    vi.mocked(reorderNotes).mockClear();
    const flushing = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    const firstRow = requireValue(rows().item(0));

    firstRow.focus();
    flushStagedWrites();
    fireEvent.keyDown(firstRow, { altKey: true, key: "ArrowDown" });
    flushStagedWrites();

    expect(reorderNotes).not.toHaveBeenCalled();

    flushing.unmount();
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith([2, 1, THIRD_NOTE_ID], 1);
    });
  });

  test("shows working state and guards duplicate bulk delete requests", async () => {
    expect.hasAssertions();

    setupApi();
    const pending = Promise.withResolvers<{
      readonly note: DomainTypes.Note;
    }>();

    vi.mocked(deleteNote).mockImplementation(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await settle();
    {
      const dialog = screen.getByRole("dialog", {
          name: "Delete 2 selected notes?",
        }),
        bar = screen.getByRole("region", { name: "Selection actions" });

      expect(within(bar).getByRole("button", { name: "Delete" })).toBeEnabled();
      expect(bar).not.toHaveAttribute("aria-busy");

      fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
      await waitFor(() => {
        expect(
          within(bar).getByRole("button", { name: "Working..." }),
        ).toBeDisabled();
      });

      expect(bar).toHaveAttribute("aria-busy", "true");
      expect(within(bar).getByRole("button", { name: "Tags…" })).toBeDisabled();

      const deleteButton = within(bar).getByRole("button", {
        name: "Working...",
      });

      fireEvent.click(deleteButton);
      fireEvent.keyDown(deleteButton, { key: "Enter" });
      flushStagedWrites();

      expect(deleteNote).toHaveBeenCalledTimes(2);

      pending.resolve({ note: makeNote() });
      await settle();

      expect(rowTexts()).toHaveLength(1);
      expect(
        screen.queryByRole("region", { name: "Selection actions" }),
      ).toBeNull();
    }
    rendered.unmount();
  });

  test("moves selected notes in the table's display order", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Move to…" }));
    await settle();
    {
      const dialog = screen.getByRole("dialog", { name: "Move 2 notes" }),
        collectionSelect = within(dialog).getByRole("combobox", {
          name: "Collection",
        });

      fireEvent.change(collectionSelect, { target: { value: "" } });
      flushStagedWrites();
      fireEvent.change(collectionSelect, { target: { value: "2" } });
      flushStagedWrites();
      fireEvent.click(within(dialog).getByRole("button", { name: "Move" }));
      await settle();

      expect(moveNotes).toHaveBeenCalledWith({
        ids: [1, 2],
        position: {
          mode: "end",
          referenceId: undefined,
        },
        sourceCollectionId: 1,
        targetCollectionId: 2,
      });
    }
    rendered.unmount();
  });

  test("names deleted notes and previews bulk deletions", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        makeNote({
          catalog_number: "C1",
          denomination: "10 Lei",
          display_order: 1,
          grade: "XF 40",
          grading_company: "PMG",
          id: 1,
          images: [
            makeImage({
              localPath: "/api/images/notes/1/front-thumbnail.webp",
              type: "front",
              variant: "thumbnail",
            }),
          ],
          issue_date: "2020-01-02",
          serial: "S1",
        }),
        makeNote({
          catalog_number: "C2",
          denomination: "2 Lei",
          display_order: 2,
          id: 2,
          serial: "S2",
        }),
        makeNote({
          catalog_number: "C3",
          denomination: "1 Leu",
          display_order: 3,
          id: 3,
          serial: "S3",
        }),
        makeNote({
          catalog_number: "C4",
          denomination: "5 Lei",
          display_order: 4,
          id: 4,
          serial: "S4",
        }),
      ],
    });
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("button", { name: "Actions for 10 Lei" }));
    await settle();
    fireEvent.click(menuItem("Delete"));
    await settle();
    {
      const dialog = screen.getByRole("dialog", {
        name: "Delete C1 · 10 Lei?",
      });

      expect(dialog).toHaveTextContent("This cannot be undone.");
      expect(dialog).toHaveTextContent("PMG · XF 40 · serial S1 · 2020-01-02");

      const thumbnail = requireValue(
        dialog.querySelector<HTMLImageElement>(".confirm-note-thumb"),
      );

      expect(thumbnail.getAttribute("src")).toContain("front-thumbnail.webp");

      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await settle();
    }
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select all visible rows" }),
    );
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await settle();
    {
      const dialog = screen.getByRole("dialog", {
        name: "Delete 4 selected notes?",
      });

      expect(dialog).toHaveTextContent("This cannot be undone.");

      const items = [
        ...dialog.querySelectorAll(":scope .confirm-note-list li"),
      ];

      expect(items).toHaveLength(3);
      expect(items[0]).toHaveTextContent("C1 · 10 Lei");
      expect(items[1]).toHaveTextContent("C2 · 2 Lei");
      expect(items[2]).toHaveTextContent("C3 · 1 Leu");
      expect(within(dialog).getByText("and 1 more")).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await settle();
    }
    rendered.unmount();
  });

  test("bulk bar Tab exit targets the selected row and disarms the tab trap", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
    flushStagedWrites();
    {
      const bulk = screen.getByRole("region", { name: "Selection actions" }),
        bulkButtons = [
          ...bulk.querySelectorAll<HTMLButtonElement>(
            "button:not([disabled]):not([tabindex='-1'])",
          ),
        ];

      bulkButtons[0].focus();
      flushStagedWrites();
      fireEvent.keyDown(bulk, { key: "Tab", shiftKey: true });
      await settle();

      expect(
        screen.getByRole("button", { name: "Actions for 2 Lei" }),
      ).toHaveFocus();

      requireValue(bulkButtons.at(-1)).focus();
      flushStagedWrites();
      fireEvent.keyDown(bulk, { key: "Tab" });
      await settle();

      const checkbox = screen.getByRole("checkbox", { name: "Select 2 Lei" });

      expect(checkbox).toHaveFocus();

      fireEvent.keyDown(checkbox, { key: "Tab" });
      await settle();

      expect(checkbox).toHaveFocus();
      expect(bulkButtons[0]).not.toHaveFocus();
    }
    rendered.unmount();
  });

  test("bulk panels restore focus and reset state when closed or applied", async () => {
    expect.hasAssertions();

    setupApi();
    const frames: FrameRequestCallback[] = [],
      raf = vi
        .spyOn(globalThis, "requestAnimationFrame")
        .mockImplementation((callback) => {
          frames.push(callback);
          return frames.length;
        }),
      caf = vi.spyOn(globalThis, "cancelAnimationFrame").mockReturnValue(),
      flushFrames = function flushFrames(): void {
        flushStagedWrites();
        for (const frame of frames.splice(0)) {
          frame(0);
        }
        flushStagedWrites();
      };

    try {
      const rendered = renderCollection("/catalog/collections/1/view");

      await waitLoaded();
      flushFrames();
      fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
      flushStagedWrites();
      fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
      await settle();
      {
        let dialog = screen.getByRole("dialog", { name: "Tags" }),
          input = within(dialog).getByRole("combobox", { name: "Add a tag" });

        fireEvent.input(input, { target: { value: "gold" } });
        flushStagedWrites();
        fireEvent.keyDown(input, { key: "Enter" });
        flushStagedWrites();
        vi.mocked(updateNotesTags).mockRejectedValueOnce(
          new Error("tags apply fail"),
        );
        fireEvent.click(
          within(dialog).getByRole("button", { name: "Apply to 1 note" }),
        );
        await settle();

        expect(within(dialog).getByRole("alert")).toHaveTextContent(
          "tags apply fail",
        );

        fireEvent.keyDown(dialog, { key: "Escape" });
        await settle();
        flushFrames();

        expect(screen.queryByRole("dialog", { name: "Tags" })).toBeNull();
        expect(screen.getByRole("button", { name: "Tags…" })).toHaveFocus();

        fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
        await settle();
        dialog = screen.getByRole("dialog", { name: "Tags" });

        expect(within(dialog).queryByRole("alert")).toBeNull();

        input = within(dialog).getByRole("combobox", { name: "Add a tag" });
        fireEvent.input(input, { target: { value: "gold" } });
        flushStagedWrites();
        fireEvent.keyDown(input, { key: "Enter" });
        flushStagedWrites();
        fireEvent.click(
          within(dialog).getByRole("button", { name: "Apply to 1 note" }),
        );
        await settle();
        flushFrames();

        expect(screen.queryByRole("dialog", { name: "Tags" })).toBeNull();
        expect(screen.getByRole("button", { name: "Tags…" })).toHaveFocus();
      }

      vi.mocked(updateNotesOwned).mockRejectedValueOnce(new Error("own fail"));
      fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
      await settle();
      {
        let dialog = screen.getByRole("dialog", { name: "Ownership" });

        fireEvent.click(within(dialog).getByRole("radio", { name: "Unowned" }));
        flushStagedWrites();
        fireEvent.click(
          within(dialog).getByRole("button", { name: "Apply to 1 note" }),
        );
        await settle();

        expect(within(dialog).getByRole("alert")).toHaveTextContent("own fail");

        fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
        await settle();
        flushFrames();

        expect(screen.queryByRole("dialog", { name: "Ownership" })).toBeNull();
        expect(
          screen.getByRole("button", { name: "Ownership…" }),
        ).toHaveFocus();

        fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
        await settle();
        dialog = screen.getByRole("dialog", { name: "Ownership" });

        expect(within(dialog).queryByRole("alert")).toBeNull();

        fireEvent.click(within(dialog).getByRole("radio", { name: "Owned" }));
        flushStagedWrites();
        fireEvent.click(
          within(dialog).getByRole("button", { name: "Apply to 1 note" }),
        );
        await settle();
        flushFrames();

        expect(screen.queryByRole("dialog", { name: "Ownership" })).toBeNull();
        expect(
          screen.getByRole("button", { name: "Ownership…" }),
        ).toHaveFocus();
      }
      rendered.unmount();
    } finally {
      raf.mockRestore();
      caf.mockRestore();
    }
  });

  test("clear-all-tags warning aborts when the selection changes while confirming", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Clear all tags…" }));
    await settle();
    {
      const dialog = screen.getByRole("dialog", {
        name: "Remove all tags from 2 notes?",
      });

      expect(dialog).toHaveTextContent("Every selected note loses every tag.");

      fireEvent.click(screen.getByRole("checkbox", { name: "Select 2 Lei" }));
      flushStagedWrites();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Remove all tags" }),
      );
      await settle();

      expect(updateNotesTags).not.toHaveBeenCalled();
    }
    rendered.unmount();
  });

  test("queues keyboard reorder moves while a save is in flight", async () => {
    expect.hasAssertions();

    setupApi();
    const pending = Promise.withResolvers<{
      readonly notes: readonly DomainTypes.Note[];
    }>();

    vi.mocked(reorderNotes).mockImplementationOnce(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    {
      const firstRow = requireValue(rows().item(0));

      firstRow.focus();
      flushStagedWrites();
      fireEvent.keyDown(firstRow, { altKey: true, key: "ArrowDown" });
      flushStagedWrites();
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });

      const secondRow = requireValue(rows().item(1));

      secondRow.focus();
      flushStagedWrites();
      fireEvent.keyDown(secondRow, { altKey: true, key: "ArrowDown" });
      flushStagedWrites();
      pending.resolve({ notes: [] });
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledTimes(2);
      });

      expect(reorderNotes).toHaveBeenLastCalledWith([2, THIRD_NOTE_ID, 1], 1);
      expect(rowTexts()[2]).toContain("10 Lei");
    }
    rendered.unmount();
  });

  test("drops queued reorder moves when the in-flight save fails", async () => {
    expect.hasAssertions();

    setupApi();
    const pending = Promise.withResolvers<{
      readonly notes: readonly DomainTypes.Note[];
    }>();

    vi.mocked(reorderNotes).mockImplementationOnce(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    {
      const firstRow = requireValue(rows().item(0));

      firstRow.focus();
      flushStagedWrites();
      fireEvent.keyDown(firstRow, { altKey: true, key: "ArrowDown" });
      flushStagedWrites();
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });

      const secondRow = requireValue(rows().item(1));

      secondRow.focus();
      flushStagedWrites();
      fireEvent.keyDown(secondRow, { altKey: true, key: "ArrowDown" });
      flushStagedWrites();
      pending.reject(new Error("queued reorder failed"));
      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "queued reorder failed",
        );
      });
      await delay(300);

      expect(reorderNotes).toHaveBeenCalledTimes(1);
      expect(rowTexts()[0]).toContain("10 Lei");
    }
    rendered.unmount();
  });

  test("ignores stale tag vocabulary responses and toggles ownership closed", async () => {
    expect.hasAssertions();

    setupApi();
    const pending = Promise.withResolvers<{
      readonly tags: readonly DomainTypes.Tag[];
    }>();

    vi.mocked(getTags).mockImplementationOnce(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
    await waitFor(() => {
      expect(getTags).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Ownership" }),
    ).toBeInTheDocument();

    pending.resolve({
      tags: [makeTag({ id: 99, name: "stale-tag" })],
    });
    await settle();

    expect(screen.queryByRole("dialog", { name: "Tags" })).toBeNull();
    expect(screen.queryByText("Suggestions unavailable")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
    await settle();

    expect(screen.queryByRole("dialog", { name: "Ownership" })).toBeNull();

    rendered.unmount();
  });

  test("ignores reorder rollback after switching collections", async () => {
    expect.hasAssertions();

    setupApi();
    vi.mocked(getNotes).mockImplementation(async (collectionId?: number) => {
      await Promise.resolve();
      return notesForCollection(collectionId);
    });
    const pending = Promise.withResolvers<{
      readonly notes: readonly DomainTypes.Note[];
    }>();

    vi.mocked(reorderNotes).mockImplementationOnce(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    {
      const firstRow = requireValue(rows().item(0));

      firstRow.focus();
      flushStagedWrites();
      fireEvent.keyDown(firstRow, { altKey: true, key: "ArrowDown" });
      flushStagedWrites();
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledTimes(1);
      });

      fireEvent.click(screen.getByRole("button", { name: "Go to Archive" }));
      await waitLoaded();

      expect(
        screen.getByRole("heading", { name: "Archive" }),
      ).toBeInTheDocument();

      pending.reject(new Error("collection switched during reorder"));
      await settle();

      expect(rowTexts()[0]).toContain("Archive Only");
      expect(screen.queryByRole("alert")).toBeNull();
    }
    rendered.unmount();
  });

  test("bulk bar Tab exit focuses the table anchor when the selected note is hidden", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select 10 Lei" }));
    flushStagedWrites();
    await filterCatalog("C2");

    expect(rowTexts()).toHaveLength(1);

    {
      const bulk = screen.getByRole("region", { name: "Selection actions" }),
        bulkButtons = [
          ...bulk.querySelectorAll<HTMLButtonElement>(
            "button:not([disabled]):not([tabindex='-1'])",
          ),
        ];

      requireValue(bulkButtons[0]).focus();
      flushStagedWrites();
      fireEvent.keyDown(bulk, { key: "Tab", shiftKey: true });
      await settle();

      expect(
        requireValue(document.querySelector(".table-focus-anchor")),
      ).toHaveFocus();
    }
    rendered.unmount();
  });

  test("ignores malformed navigation handoff state", async () => {
    expect.hasAssertions();

    setupApi();
    {
      const rendered = renderCollection("/catalog/collections/1/view", "view", {
        toast: 42,
      });

      await waitLoaded();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      rendered.unmount();
    }

    setupApi();
    {
      const rendered = renderCollection(
        "/catalog/collections/1/view",
        "view",
        {},
      );

      await waitLoaded();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      rendered.unmount();
    }

    setupApi();
    {
      const rendered = renderCollection("/catalog/collections/1/view", "view", {
        highlightNoteIds: undefined,
      });

      await waitLoaded();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      rendered.unmount();
    }

    setupApi();
    {
      const rendered = renderCollection("/catalog/collections/1/view", "view", {
        highlightNoteIds: ["bad"],
      });

      await waitLoaded();

      expect(rowTexts()).toHaveLength(ROW_COUNT);

      rendered.unmount();
    }
  });

  test("collection slideshow shows scraped details from the projected table load", async () => {
    expect.hasAssertions();

    setupApi();
    const scrapedNote = makeNote({
      catalog_number: "P-1",
      collection_id: 1,
      denomination: "Scraped Leu",
      display_order: 1,
      grade: "65",
      grading_company: "",
      id: 1,
      issue_date: "1920",
      scraped_data: {
        country: "Romania",
        source_url: "https://www.pmgnotes.com/certlookup/12345",
      },
    });
    vi.mocked(getNotes).mockResolvedValue({ notes: [scrapedNote] });
    const rendered = renderCollection(
      "/catalog/collections/1/view#slideshow/1",
    );
    await waitLoaded();

    expect(vi.mocked(getNotes)).toHaveBeenCalledWith(
      1,
      expect.arrayContaining(["scraped_data"]),
    );
    expect(document.querySelector(".scraped-details-panel")).toHaveTextContent(
      "Scraped details",
    );
    expect(document.querySelector(".scraped-details-panel")).toHaveTextContent(
      "Country: Romania",
    );
    expect(document.querySelector(".scraped-details-more")).toHaveTextContent(
      "Scraped details · 1",
    );

    rendered.unmount();
  });

  test("escape blurs a focused rail control and the next down arrow focuses the first row", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();

    const columnsButton = screen.getByRole("button", { name: "Columns" });
    columnsButton.focus();
    flushStagedWrites();
    fireEvent.keyDown(columnsButton, { key: "Escape" });
    await settle();

    expect(columnsButton).not.toHaveFocus();

    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    await settle();

    const firstRow = requireValue(rows().item(0));
    await waitFor(() => {
      expect(firstRow).toHaveFocus();
    });

    rendered.unmount();
  });

  test("escape on a focused rail control clears active filters and blurs it", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    await filterCatalog("C1");

    const columnsButton = screen.getByRole("button", { name: "Columns" });
    columnsButton.focus();
    flushStagedWrites();
    fireEvent.keyDown(columnsButton, { key: "Escape" });
    await settle();

    expect(columnsButton).not.toHaveFocus();
    expect(rows()).toHaveLength(ROW_COUNT);

    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    await settle();

    const firstRow = requireValue(rows().item(0));
    await waitFor(() => {
      expect(firstRow).toHaveFocus();
    });

    rendered.unmount();
  });

  test("ignores keyboard reorder when no row is focused", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.keyDown(requireValue(rows().item(0)), {
      altKey: true,
      key: "ArrowDown",
    });
    await settle();
    await delay(300);

    expect(reorderNotes).not.toHaveBeenCalled();

    rendered.unmount();
  });

  test("ignores an adjacent no-op drag reorder", async () => {
    expect.hasAssertions();

    setupApi();
    const rendered = renderCollection("/catalog/collections/1/view");
    await waitLoaded();
    fireEvent.click(screen.getByRole("button", { name: "Actions for 10 Lei" }));
    await settle();
    fireEvent.click(menuItem("Move up"));
    await settle();

    expect(reorderNotes).not.toHaveBeenCalled();

    {
      const transfer = {
        effectAllowed: "",
        setData: vi.fn(),
        setDragImage: vi.fn(),
      };

      handles()[1].dispatchEvent(
        dragEvent("dragstart", { dataTransfer: transfer }),
      );
      flushStagedWrites();
      rows()[0].getBoundingClientRect = makeRowRect;
      rows()[0].dispatchEvent(dragEvent("dragover", { clientY: 30 }));
      flushStagedWrites();
      rows()[0].dispatchEvent(dragEvent("drop", { clientY: 30 }));
      await settle();

      expect(reorderNotes).not.toHaveBeenCalled();
    }
    rendered.unmount();
  });
});
