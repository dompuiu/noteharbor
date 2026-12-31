/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, vitest/max-expects, eslint/arrow-body-style, eslint/no-await-in-loop, vitest/padding-around-all, eslint/prefer-destructuring, vitest/no-conditional-in-test, vitest/prefer-to-have-length, unicorn-js/consistent-arrow-return-style, unicorn-js/name-replacements -- Collection screen branch tests capture child props and drive route, reorder, bulk panel and editor callbacks. */
import {
  createRouter,
  defineRoutes,
  memoryHistory,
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
import type { JSX } from "@solidjs/web";
import CollectionScreen from "../src/components/collection-screen";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import fixtureHelpers from "./support/fixtures";
import solidHarness from "./support/solid-harness";
import toastModule from "../src/components/toast";

interface TableProps {
  readonly bulkBar?: JSX.Element;
  readonly handlers?: {
    readonly onDeleteNote: (noteId: number) => void;
    readonly onEditNote: (noteId: number) => void;
    readonly onOpenNote: (noteId: number) => void;
    readonly onRowFocus: (note: DomainTypes.Note) => void;
    readonly onRowMouseDown: () => void;
    readonly onToggleSelection: (noteId: number) => void;
  };
  readonly notes?: readonly DomainTypes.Note[];
  readonly onConditionsChange?: (updater: unknown) => void;
  readonly onReorder?: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: "after" | "before",
  ) => void;
  readonly onToggleColumn?: (key: string) => void;
  readonly table?: {
    readonly columnPan: {
      readonly handleColumnPanPointerDown: (event: unknown) => void;
      readonly handleColumnPanPointerEnd: (event: unknown) => void;
      readonly scrollHandlers: Readonly<Record<string, unknown>>;
    };
    readonly cursor: {
      readonly activeNoteId: () => number | undefined;
      readonly scrollRef: { current: HTMLElement | null };
    };
  };
  readonly visibleColumnKeys?: readonly string[];
}

const captured = vi.hoisted(() => {
  return {
    editor: undefined as
      | {
          readonly onAddBefore?: () => void;
          readonly onDelete?: () => Promise<void>;
          readonly onSaveSuccess?: (result: {
            readonly intent: string;
            readonly note?: DomainTypes.Note;
          }) => void;
        }
      | undefined,
    ownership: undefined as
      | {
          readonly onApply: (isOwned: boolean) => void;
        }
      | undefined,
    table: undefined as TableProps | undefined,
    tags: undefined as
      | {
          readonly onApply: (change: {
            readonly add: readonly string[];
            readonly remove: readonly string[];
          }) => void;
          readonly onClearAll: (names: readonly string[]) => void;
        }
      | undefined,
  };
});

const navigation = vi.hoisted(() => {
  return {
    navigate: undefined as ((to: string) => void) | undefined,
  };
});

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});
vi.mock("../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./support/solid-virtualizer");
  return { default: virtualizerModule.default };
});
vi.mock("../src/lib/table-slideshow-sync", () => {
  return {
    default: { syncSlideshowRoute: vi.fn() },
  };
});
vi.mock("../src/components/notes-table-view", () => {
  return {
    default: (properties: TableProps): JSX.Element => {
      captured.table = properties;
      return (
        <div data-testid="mock-table">
          <output data-testid="row-ids">
            {(properties.notes ?? []).map((note) => note.id).join(",")}
          </output>
          {properties.bulkBar}
        </div>
      );
    },
  };
});
vi.mock("../src/components/note-edit-form", async () => {
  const { default: fixtures } = await import("./support/fixtures");
  const { makeNote } = fixtures;
  return {
    default: (properties: {
      readonly onAddBefore?: () => void;
      readonly onDelete?: () => Promise<void>;
      readonly onSaveSuccess?: (result: {
        readonly intent: string;
        readonly note?: DomainTypes.Note;
      }) => void;
    }): JSX.Element => {
      captured.editor = properties;
      return (
        <div data-testid="mock-editor">
          <button
            onClick={(): void => {
              properties.onAddBefore?.();
            }}
            type="button"
          >
            Add before
          </button>
          <button
            onClick={(): void => {
              void properties.onDelete?.();
            }}
            type="button"
          >
            Delete editor
          </button>
          <button
            onClick={(): void => {
              properties.onSaveSuccess?.({
                intent: "stay",
                note: makeNote({
                  collection_id: 1,
                  denomination: "Saved One",
                  display_order: 1,
                  id: 1,
                }),
              });
            }}
            type="button"
          >
            Save note 1
          </button>
          <button
            onClick={(): void => {
              properties.onSaveSuccess?.({
                intent: "stay",
                note: makeNote({
                  collection_id: 1,
                  denomination: "Saved Two",
                  display_order: 2,
                  id: 2,
                }),
              });
            }}
            type="button"
          >
            Save note 2
          </button>
        </div>
      );
    },
  };
});
vi.mock("../src/components/bulk-tag-panel", () => {
  return {
    default: (properties: {
      readonly onApply: (change: {
        readonly add: readonly string[];
        readonly remove: readonly string[];
      }) => void;
      readonly onClearAll: (names: readonly string[]) => void;
    }): JSX.Element => {
      captured.tags = properties;
      return <div data-testid="mock-tags" />;
    },
  };
});
vi.mock("../src/components/bulk-ownership-panel", () => {
  return {
    default: (properties: {
      readonly onApply: (isOwned: boolean) => void;
    }): JSX.Element => {
      captured.ownership = properties;
      return <div data-testid="mock-ownership" />;
    },
  };
});

const {
    deleteNote,
    getCollections,
    getNotes,
    getTags,
    reorderNotes,
    updateNotesOwned,
    updateNotesTags,
  } = apiModule,
  { CollectionsProvider } = collectionsModule,
  { ToastProvider } = toastModule,
  { makeCollection, makeNote } = fixtureHelpers,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  settle = async function settle(): Promise<void> {
    for (let index = 0; index < 6; index += 1) {
      await Promise.resolve();
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
      flushStagedWrites();
    }
    await resolveStagedWrites();
    flushStagedWrites();
  },
  notes = [
    makeNote({
      collection_id: 1,
      denomination: "One Leu",
      display_order: 1,
      id: 1,
      serial: "SER-1",
    }),
    makeNote({
      collection_id: 1,
      denomination: "Two Lei",
      display_order: 2,
      id: 2,
      serial: "SER-2",
    }),
    makeNote({
      collection_id: 1,
      denomination: "Three Lei",
      display_order: 3,
      id: 3,
      serial: "SER-3",
    }),
  ],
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
  NavigateProbe = function NavigateProbe(): JSX.Element {
    navigation.navigate = useNavigate();
    return <></>;
  },
  Page = function Page(): JSX.Element {
    return (
      <ToastProvider>
        <CollectionsProvider>
          <LocationProbe />
          <NavigateProbe />
          <CollectionScreen mode="view" />
        </CollectionsProvider>
      </ToastProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    const Router = createRouter({
      history: memoryHistory(path),
      routes: defineRoutes([
        { component: Page, path: "/catalog/collections/:id/:mode" },
      ]),
      scrollRestoration: false,
    });
    return render(() => (
      <Router>
        {(
          properties: Readonly<{ children?: ReadonlyContent }>,
        ): JSX.Element => <>{properties.children}</>}
      </Router>
    ));
  },
  setupApi = function setupApi(): void {
    vi.clearAllMocks();
    localStorage.clear();
    captured.editor = undefined;
    captured.ownership = undefined;
    captured.table = undefined;
    captured.tags = undefined;
    navigation.navigate = undefined;
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
        makeCollection({ id: 2, name: "Archive", note_count: 1 }),
      ],
    });
    vi.mocked(getNotes).mockImplementation(async (collectionId?: number) => {
      await Promise.resolve();
      if (collectionId === 2) {
        return {
          notes: [
            makeNote({
              collection_id: 2,
              denomination: "Archive note",
              display_order: 1,
              id: 9,
            }),
          ],
        };
      }
      return { notes };
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(deleteNote).mockResolvedValue({ note: makeNote() });
    vi.mocked(reorderNotes).mockResolvedValue({ notes });
    vi.mocked(updateNotesOwned).mockResolvedValue({ notes });
    vi.mocked(updateNotesTags).mockResolvedValue({ notes });
  },
  waitLoaded = async function waitLoaded(): Promise<void> {
    await settle();
    await waitFor(() => {
      expect(
        screen.queryByText("Reading the notes stored on this device."),
      ).toBeNull();
    });
  };

describe("collection screen branches", () => {
  test("drives pan end, invalid reorders, hidden selection and column guards", async () => {
    expect.hasAssertions();
    setupApi();
    const rendered = renderAt("/catalog/collections/1/view");
    await waitLoaded();
    const table = captured.table;
    if (
      !table?.table ||
      !table.handlers ||
      !table.onReorder ||
      !table.onToggleColumn ||
      !table.onConditionsChange
    ) {
      throw new Error("Expected table properties");
    }
    const scroller = document.createElement("div");
    Object.defineProperties(scroller, {
      clientWidth: { configurable: true, value: 100 },
      scrollLeft: { configurable: true, value: 0, writable: true },
      scrollWidth: { configurable: true, value: 300 },
    });
    table.table.cursor.scrollRef.current = scroller;
    table.handlers.onRowMouseDown();
    table.table.columnPan.handleColumnPanPointerDown({
      button: 0,
      clientX: 10,
      pointerId: 1,
      pointerType: "mouse",
      target: scroller,
    });
    table.table.columnPan.handleColumnPanPointerEnd({ pointerId: 1 });
    table.handlers.onRowFocus(notes[0]);
    flushStagedWrites();
    expect(table.table.cursor.activeNoteId()).toBe(1);

    table.onReorder(1, 999, "after");
    table.onReorder(999, 1, "after");
    await settle();
    expect(reorderNotes).not.toHaveBeenCalled();

    table.onToggleColumn("collection");
    flushStagedWrites();
    expect(table.visibleColumnKeys).toContain("serial");

    table.handlers.onToggleSelection(1);
    table.handlers.onToggleSelection(3);
    flushStagedWrites();
    expect(
      screen.getByRole("region", { name: "Selection actions" }),
    ).toHaveTextContent("Select a continuous range to reorder");
    rendered.unmount();
  });

  test("prunes a selected id missing from ordered notes", async () => {
    expect.hasAssertions();
    setupApi();
    const rendered = renderAt("/catalog/collections/1/view");
    await waitLoaded();
    const table = captured.table;
    if (!table?.handlers) {
      throw new Error("Expected table properties");
    }
    table.handlers.onToggleSelection(999);
    flushStagedWrites();
    await settle();
    expect(screen.queryByText(/selected$/)).toBeNull();
    rendered.unmount();
  });

  test("guards removing the last data column", async () => {
    expect.hasAssertions();
    setupApi();
    localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({
        sortDirection: "asc",
        sortKey: "serial",
        visibleColumnKeys: ["serial"],
      }),
    );
    const rendered = renderAt("/catalog/collections/1/view");
    await waitLoaded();
    const table = captured.table;
    if (!table?.onToggleColumn) {
      throw new Error("Expected table properties");
    }
    table.onToggleColumn("serial");
    flushStagedWrites();
    expect(table.visibleColumnKeys).toStrictEqual(["serial"]);
    rendered.unmount();
  });

  test("ignores a reorder that resolves after changing collection", async () => {
    expect.hasAssertions();
    setupApi();
    const pending = Promise.withResolvers<{
      readonly notes: readonly DomainTypes.Note[];
    }>();
    vi.mocked(reorderNotes).mockImplementationOnce(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderAt("/catalog/collections/1/view");
    await waitLoaded();
    const table = captured.table;
    if (!table?.onReorder || !navigation.navigate) {
      throw new Error("Expected table and navigation");
    }
    table.onReorder(1, 2, "after");
    await settle();
    navigation.navigate("/catalog/collections/2/view");
    await waitLoaded();
    pending.resolve({ notes });
    await settle();
    expect(screen.getByTestId("row-ids")).toHaveTextContent("9");
    rendered.unmount();
  });

  test("returns from save reorder when no collection id remains", async () => {
    expect.hasAssertions();
    setupApi();
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    const rendered = renderAt("/catalog/collections/new/edit#new");
    await settle();
    const editor = captured.editor;
    if (!editor) {
      throw new Error("Expected editor overlay");
    }
    screen.getByRole("button", { name: "Save note 1" }).click();
    flushStagedWrites();
    screen.getByRole("button", { name: "Save note 2" }).click();
    flushStagedWrites();
    await settle();
    const table = captured.table;
    if (!table?.onReorder) {
      throw new Error("Expected table properties");
    }
    table.onReorder(1, 2, "after");
    await settle();
    expect(reorderNotes).not.toHaveBeenCalled();
    rendered.unmount();
  });

  test("ignores missing-note opens and drops unordered notes on delete", async () => {
    expect.hasAssertions();
    setupApi();
    vi.mocked(getNotes).mockResolvedValueOnce({
      notes: [
        makeNote({
          collection_id: 1,
          denomination: "Unordered",
          display_order: undefined,
          id: 1,
        }),
        makeNote({
          collection_id: 1,
          denomination: "Second",
          display_order: 2,
          id: 2,
        }),
      ],
    });
    const rendered = renderAt("/catalog/collections/1/view");
    await waitLoaded();
    const table = captured.table;
    if (!table?.handlers) {
      throw new Error("Expected table properties");
    }
    table.handlers.onDeleteNote(1);
    await settle();
    const dialog = screen.getByRole("dialog", { name: "Delete Unordered?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await settle();
    expect(screen.getByTestId("row-ids")).toHaveTextContent("2");
    rendered.unmount();
  });

  test("guards empty tag changes and empty clear-all requests", async () => {
    expect.hasAssertions();
    setupApi();
    const rendered = renderAt("/catalog/collections/1/view");
    await waitLoaded();
    const table = captured.table;
    if (!table?.handlers) {
      throw new Error("Expected table properties");
    }
    table.handlers.onToggleSelection(1);
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Tags…" }));
    await settle();
    const tags = captured.tags;
    if (!tags) {
      throw new Error("Expected tag panel");
    }
    tags.onApply({ add: [], remove: [] });
    tags.onClearAll([]);
    await settle();
    expect(updateNotesTags).not.toHaveBeenCalled();
    rendered.unmount();
  });

  test("guards saving ownership and repaint without a collection", async () => {
    expect.hasAssertions();
    setupApi();
    const pending = Promise.withResolvers<{
      readonly notes: readonly DomainTypes.Note[];
    }>();
    vi.mocked(updateNotesOwned).mockImplementationOnce(async () => {
      await Promise.resolve();
      return pending.promise;
    });
    const rendered = renderAt("/catalog/collections/1/view");
    await waitLoaded();
    const table = captured.table;
    if (!table?.handlers || !navigation.navigate) {
      throw new Error("Expected table and navigation");
    }
    table.handlers.onToggleSelection(1);
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Ownership…" }));
    flushStagedWrites();
    const ownership = captured.ownership;
    if (!ownership) {
      throw new Error("Expected ownership panel");
    }
    ownership.onApply(true);
    flushStagedWrites();
    ownership.onApply(true);
    await settle();
    expect(updateNotesOwned).toHaveBeenCalledTimes(1);
    const getNotesCalls = vi.mocked(getNotes).mock.calls.length;
    navigation.navigate("/catalog/collections/new/edit");
    await settle();
    pending.resolve({ notes });
    await settle();
    expect(vi.mocked(getNotes).mock.calls.length).toBe(getNotesCalls);
    rendered.unmount();
  });

  test("guards add-before and slideshow create on a new collection", async () => {
    expect.hasAssertions();
    setupApi();
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    const first = renderAt("/catalog/collections/new/edit#edit/1");
    await settle();
    expect(captured.editor).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Add before" }));
    flushStagedWrites();
    expect(screen.getByTestId("location")).toHaveTextContent("#edit/1");
    first.unmount();

    setupApi();
    const second = renderAt(
      "/catalog/collections/new/edit#slideshow/1?overlay=edit",
    );
    await settle();
    expect(captured.editor).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Add before" }));
    flushStagedWrites();
    expect(screen.getByTestId("location")).toHaveTextContent("#slideshow/1");
    second.unmount();
  });

  test("ignores deleting an editor note after the edit route is gone", async () => {
    expect.hasAssertions();
    setupApi();
    const rendered = renderAt("/catalog/collections/1/view#edit/1");
    await waitLoaded();
    const editor = captured.editor;
    if (!editor?.onDelete || !navigation.navigate) {
      throw new Error("Expected editor overlay and navigation");
    }
    navigation.navigate("/catalog/collections/2/view");
    await waitLoaded();
    await editor.onDelete();
    await settle();
    expect(deleteNote).not.toHaveBeenCalled();
    rendered.unmount();
  });
});
