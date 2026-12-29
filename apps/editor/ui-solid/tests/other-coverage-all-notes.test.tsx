/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, vitest/max-expects, eslint/arrow-body-style, eslint/no-magic-numbers, eslint/no-await-in-loop, eslint/no-use-before-define, vitest/padding-around-all, eslint/prefer-destructuring, vitest/no-conditional-in-test, unicorn-js/consistent-arrow-return-style, typescript/no-unnecessary-type-assertion -- All-notes branch tests capture table and slideshow props behind lightweight mocks. */
import {
  createRouter,
  defineRoutes,
  memoryHistory,
  useLocation,
} from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import AllNotesScreen from "../src/components/all-notes-screen";
import allNotesColumnsModule from "../src/lib/all-notes-columns";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";
import toastModule from "../src/components/toast";

const captured = vi.hoisted(() => {
  return {
    table: undefined as
      | {
          readonly handlers?: {
            readonly onOpenNote: (noteId: number) => void;
          };
          readonly onFirstRow?: () => void;
          readonly onToggleColumn?: (key: string) => void;
          readonly visibleColumnKeys?: readonly string[];
        }
      | undefined,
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
vi.mock("../src/components/notes-table-view", () => {
  return {
    default: (properties: Record<string, unknown>): JSX.Element => {
      captured.table = properties as unknown as typeof captured.table;
      return (
        <div data-testid="mock-table">
          <button
            onClick={(): void => {
              (
                captured.table as unknown as {
                  readonly onFirstRow?: () => void;
                }
              ).onFirstRow?.();
            }}
            type="button"
          >
            Focus first row
          </button>
        </div>
      );
    },
  };
});
vi.mock("../src/components/slideshow", () => {
  return {
    default: (properties: {
      readonly onEdit?: (noteId: number) => void;
    }): JSX.Element => (
      <div data-testid="mock-slideshow">
        <button
          onClick={(): void => {
            properties.onEdit?.(999);
          }}
          type="button"
        >
          Edit missing note
        </button>
      </div>
    ),
  };
});
vi.mock("../src/components/note-edit-form", () => {
  return {
    default: (): JSX.Element => <div data-testid="mock-editor" />,
  };
});

const { getAllNotes, getCollections } = apiModule,
  { CollectionsProvider } = collectionsModule,
  { ToastProvider } = toastModule,
  { makeCollection, makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  { allNotesTableStateStorageKey } = allNotesColumnsModule,
  note = makeNote({
    catalog_number: "Fr. 1",
    collection_id: 1,
    collection_name: "Default",
    denomination: "One Leu",
    display_order: 1,
    id: 1,
    serial: "SER-1",
  }),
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
  Page = function Page(): JSX.Element {
    return (
      <>
        <LocationProbe />
        <ToastProvider>
          <CollectionsProvider>
            <AllNotesScreen />
          </CollectionsProvider>
        </ToastProvider>
      </>
    );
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
  renderScreen = function renderScreen(
    path = "/catalog/all-notes",
  ): ReturnType<typeof render> {
    const Router = createRouter({
      history: memoryHistory(path),
      routes: defineRoutes([{ component: Page, path: "*" }]),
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
    captured.table = undefined;
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default", note_count: 1 })],
    });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [note] });
  },
  waitLoaded = async function waitLoaded(): Promise<void> {
    await settle();
    await waitFor(() => {
      expect(screen.queryByText("Loading notes…")).toBeNull();
    });
  };

describe("all notes screen branches", () => {
  test("ignores missing note opens, forwards first-row focus, and guards column toggles", async () => {
    expect.hasAssertions();
    setupApi();
    localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortDirection: "asc",
        sortKey: undefined,
        visibleColumnKeys: ["serial"],
      }),
    );
    const rendered = renderScreen();
    await waitLoaded();
    const table = captured.table;
    if (!table) {
      throw new Error("Expected table props");
    }
    table.handlers?.onOpenNote(999);
    flushStagedWrites();
    expect(screen.getByTestId("location")).not.toHaveTextContent("#slideshow");
    screen.getByRole("button", { name: "Focus first row" }).click();
    flushStagedWrites();
    table.onToggleColumn?.("serial");
    flushStagedWrites();
    expect(table.visibleColumnKeys).toContain("serial");
    table.onToggleColumn?.("collection");
    flushStagedWrites();
    expect(table.visibleColumnKeys).toContain("serial");
    rendered.unmount();
  });

  test("ignores an edit request for a note missing from the slideshow notes", async () => {
    expect.hasAssertions();
    setupApi();
    const rendered = renderScreen("/catalog/all-notes#slideshow/1");
    await waitLoaded();
    expect(screen.getByTestId("mock-slideshow")).toBeInTheDocument();
    screen.getByRole("button", { name: "Edit missing note" }).click();
    flushStagedWrites();
    expect(screen.queryByTestId("mock-editor")).toBeNull();
    rendered.unmount();
  });
});
