import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StrictMode } from "react";
import userEvent from "@testing-library/user-event";

var { getCollections, getHealth, getShowcases, reorderCollections } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  { makeCollection } = fixturesModule,
  { reportConnectionFailure } = connectionModule;

// The routing tests assert where each path lands, not what the screens render,
// So the screens are stubbed out. The collections mock drives the shell's
// Connection state and the empty-library state; health serves the retry button
// And the route/focus probes.
vi.mock("./lib/api", () => ({
  default: {
    createCatalogEntry: vi.fn(),
    createCategory: vi.fn(),
    createCollection: vi.fn(),
    createShowcase: vi.fn(),
    createShowcaseNode: vi.fn(),
    deleteCategory: vi.fn(),
    deleteCollection: vi.fn(),
    deleteNode: vi.fn(),
    getCategories: vi.fn(),
    getCollections: vi.fn(),
    getHealth: vi.fn(),
    getShowcaseTree: vi.fn(),
    getShowcases: vi.fn(),
    renameCollection: vi.fn(),
    reorderCollections: vi.fn(),
    updateCatalogEntry: vi.fn(),
    updateNode: vi.fn(),
  },
}));

vi.mock("./components/CollectionScreen", () => ({
  default: ({ mode }: { mode: string }) => (
    <div>{`Collection ${mode} screen`}</div>
  ),
}));

vi.mock("./components/ImportScreen", () => ({
  default: () => <div>Import and export screen</div>,
}));

vi.mock("./components/NoteEditForm", () => ({
  default: ({
    noteId,
    selectedCollectionId,
  }: {
    noteId?: number;
    selectedCollectionId?: number;
  }) => {
    let resolvedDataNoteId;
    if (noteId == undefined) {
      resolvedDataNoteId = "new";
    } else {
      resolvedDataNoteId = String(noteId);
    }
    return (
      <div
        data-note-id={resolvedDataNoteId}
        data-selected-collection-id={String(selectedCollectionId)}
      >
        Note editor screen
      </div>
    );
  },
}));

import type { CollectionsPayload } from "./types/api";
import apiModule from "./lib/api";
import appModule from "./App";
import collectionsModule from "./lib/collections";
import connectionModule from "./lib/connection";
import fixturesModule from "./test/fixtures";
import routesModule from "./lib/routes";
import showcasesModule from "./lib/showcases";

const EDITED_NOTE_ID = 7,
  LocationProbe = function LocationProbe() {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  renderAt = function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <CollectionsProvider>
          <ShowcasesProvider>
            <ShellContent />
          </ShowcasesProvider>
        </CollectionsProvider>
      </MemoryRouter>,
    );
  },
  // Mirrors main.jsx, which mounts the app inside StrictMode. StrictMode runs the
  // Mount effect, its cleanup, then the effect again, which is exactly what used
  // To strand the shell in the "Connecting..." state.
  renderAtInStrictMode = function renderAtInStrictMode(path: string) {
    return render(
      <StrictMode>
        <MemoryRouter initialEntries={[path]}>
          <LocationProbe />
          <CollectionsProvider>
            <ShowcasesProvider>
              <ShellContent />
            </ShowcasesProvider>
          </CollectionsProvider>
        </MemoryRouter>
      </StrictMode>,
    );
  },
  currentPath = function currentPath() {
    return screen.getByTestId("pathname").textContent;
  },
  connectionError = function connectionError(
    reason: string,
  ): Error & { reason: string } {
    const error = new Error("Request failed.");
    return Object.assign(error, { reason });
  };

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.mocked(getHealth).mockResolvedValue({ connected: true });
  vi.mocked(getCollections).mockResolvedValue({
    collections: [makeCollection({ id: 1, name: "Default" })],
  });
  vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
});

describe("Catalog route prefixes", () => {
  test("the collections home resolves to the first collection view", async () => {
    expect.hasAssertions();

    renderAt(CATALOG_ROUTES.collections);

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
    });

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
  });

  test("serves a collection view at /catalog/collections/:id/view", async () => {
    expect.hasAssertions();

    renderAt(CATALOG_ROUTES.collection(1));

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
    expect(currentPath()).toBe("/catalog/collections/1/view");
  });

  test("serves a collection edit canvas at /catalog/collections/:id/edit", async () => {
    expect.hasAssertions();

    renderAt(CATALOG_ROUTES.collectionEdit(1));

    expect(
      await screen.findByText("Collection edit screen"),
    ).toBeInTheDocument();
    expect(currentPath()).toBe("/catalog/collections/1/edit");
  });

  test("the retired /catalog/banknotes address lands on the first collection", async () => {
    expect.hasAssertions();

    renderAt("/catalog/banknotes");

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
    });

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
  });

  test("serves import and export at /catalog/import-export", async () => {
    expect.hasAssertions();

    renderAt(CATALOG_ROUTES.importExport);

    expect(
      await screen.findByText("Import and export screen"),
    ).toBeInTheDocument();
    expect(currentPath()).toBe("/catalog/import-export");
  });

  test("serves the note editor at /catalog/notes/:id/edit", async () => {
    expect.hasAssertions();

    renderAt(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

    expect(await screen.findByText("Note editor screen")).toHaveAttribute(
      "data-note-id",
      String(EDITED_NOTE_ID),
    );
    expect(currentPath()).toBe("/catalog/notes/7/edit");
  });
});

describe("Root redirect", () => {
  test("/ lands on the first collection", async () => {
    expect.hasAssertions();

    renderAt("/");

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
    });

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
  });

  test("/ lands on the top sidebar collection when several exist", async () => {
    expect.hasAssertions();

    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 2, name: "Archive" }),
        makeCollection({ id: 1, name: "Default" }),
      ],
    });
    renderAt("/");

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(2));
    });

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
  });
});

describe("Unknown routes", () => {
  test("an unknown path lands on the first collection", async () => {
    expect.hasAssertions();

    renderAt("/catalog/banknotes3");

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
    });

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
  });
});

describe("Retired destinations", () => {
  test("/portfolio/categories falls through to the first collection", async () => {
    expect.hasAssertions();

    renderAt("/portfolio/categories");

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
    });

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
  });

  test("/portfolio/groupings falls through to the first collection", async () => {
    expect.hasAssertions();

    renderAt("/portfolio/groupings");

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
    });

    expect(
      await screen.findByText("Collection view screen"),
    ).toBeInTheDocument();
  });

  test("renders the sidebar navigation on every route", async () => {
    expect.hasAssertions();

    renderAt(CATALOG_ROUTES.collection(1));

    expect(
      await screen.findByRole("navigation", { name: "Sections" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Default" })).toBeInTheDocument();
  });
});

describe("Empty library", () => {
  test("an empty library shows the empty-library prompt on the collections home", async () => {
    expect.hasAssertions();

    vi.mocked(getCollections).mockResolvedValue({ collections: [] });
    renderAt(CATALOG_ROUTES.collections);

    expect(await screen.findByText(/No collections yet/)).toBeInTheDocument();
    expect(currentPath()).toBe(CATALOG_ROUTES.collections);
  });

  test("the note editor shows the empty-library prompt, not a dead form", async () => {
    expect.hasAssertions();

    vi.mocked(getCollections).mockResolvedValue({ collections: [] });
    renderAt(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

    expect(await screen.findByText(/No collections yet/)).toBeInTheDocument();
    expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
  });
});

let registerConnectionFailureTests = function registerConnectionFailureTests() {
    test("a missing editor server reports the server problem", async () => {
      expect.hasAssertions();

      vi.mocked(getCollections).mockRejectedValue(connectionError("server"));
      renderAt(CATALOG_ROUTES.collection(1));

      expect(
        await screen.findByText("Can't reach the editor server."),
      ).toBeInTheDocument();
      expect(
        screen.queryByText("Collection view screen"),
      ).not.toBeInTheDocument();
    });

    test("a database that does not answer reports the database problem", async () => {
      expect.hasAssertions();

      vi.mocked(getCollections).mockRejectedValue(connectionError("database"));
      renderAt(CATALOG_ROUTES.collection(1));

      expect(
        await screen.findByText("Can't reach the database."),
      ).toBeInTheDocument();
    });

    test("an unexpected load failure reports a generic problem", async () => {
      expect.hasAssertions();

      vi.mocked(getCollections).mockRejectedValue(connectionError("generic"));
      renderAt(CATALOG_ROUTES.collection(1));

      expect(
        await screen.findByText("Can't check the connection."),
      ).toBeInTheDocument();
    });

    test("renders the page without waiting for a separate health probe", async () => {
      expect.hasAssertions();

      // The load never settles: the page must still paint (and no probe run),
      // Which is the regression that gating the shell on /api/health introduced.
      vi.mocked(getCollections).mockReturnValue(
        new Promise<CollectionsPayload>(() => {}),
      );
      renderAt(CATALOG_ROUTES.collection(1));

      expect(
        await screen.findByText("Collection view screen"),
      ).toBeInTheDocument();
      expect(getHealth).not.toHaveBeenCalled();
    });

    test("retrying after the server returns loads the page", async () => {
      expect.hasAssertions();

      const user = userEvent.setup();
      vi.mocked(getCollections).mockRejectedValueOnce(
        connectionError("server"),
      );
      vi.mocked(getHealth).mockResolvedValue({ connected: true });
      renderAt(CATALOG_ROUTES.collection(1));

      await user.click(
        await screen.findByRole("button", { name: "Try again" }),
      );

      expect(
        await screen.findByText("Collection view screen"),
      ).toBeInTheDocument();
    });

    test("a retry that still cannot reach the database keeps that problem", async () => {
      expect.hasAssertions();

      const user = userEvent.setup();
      vi.mocked(getCollections).mockRejectedValue(connectionError("server"));
      vi.mocked(getHealth).mockResolvedValue({
        connected: false,
        reason: "database",
      });
      renderAt(CATALOG_ROUTES.collection(1));

      await user.click(
        await screen.findByRole("button", { name: "Try again" }),
      );

      expect(
        await screen.findByText("Can't reach the database."),
      ).toBeInTheDocument();
    });

    test("paints the page under StrictMode without a health probe", async () => {
      expect.hasAssertions();

      vi.mocked(getCollections).mockReturnValue(
        new Promise<CollectionsPayload>(() => {}),
      );
      renderAtInStrictMode(CATALOG_ROUTES.collection(1));

      expect(
        await screen.findByText("Collection view screen"),
      ).toBeInTheDocument();
      expect(getHealth).not.toHaveBeenCalled();
    });
  },
  registerConnectionRecoveryTests = function registerConnectionRecoveryTests() {
    test("a failure reported by a screen after boot replaces the page with the card", async () => {
      expect.hasAssertions();

      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Collection view screen");

      act(() => {
        reportConnectionFailure("server");
      });

      expect(
        await screen.findByText("Can't reach the editor server."),
      ).toBeInTheDocument();
      expect(
        screen.queryByText("Collection view screen"),
      ).not.toBeInTheDocument();
    });

    test("a route change probes health and surfaces a dead server", async () => {
      expect.hasAssertions();

      const user = userEvent.setup();
      renderAt(CATALOG_ROUTES.importExport);
      await screen.findByText("Import and export screen");

      vi.mocked(getHealth).mockResolvedValue({
        connected: false,
        reason: "server",
      });
      await user.click(screen.getByRole("link", { name: "Default" }));

      expect(
        await screen.findByText("Can't reach the editor server."),
      ).toBeInTheDocument();
    });

    test("regaining focus probes health and surfaces a dead database", async () => {
      expect.hasAssertions();

      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Collection view screen");

      vi.mocked(getHealth).mockResolvedValue({
        connected: false,
        reason: "database",
      });
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });

      expect(
        await screen.findByText("Can't reach the database."),
      ).toBeInTheDocument();
    });

    test("a focus probe that finds the server back reloads the page", async () => {
      expect.hasAssertions();

      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Collection view screen");

      act(() => {
        reportConnectionFailure("server");
      });
      await screen.findByText("Can't reach the editor server.");

      vi.mocked(getHealth).mockResolvedValue({ connected: true });
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });

      expect(
        await screen.findByText("Collection view screen"),
      ).toBeInTheDocument();
    });

    test("a route change in a healthy shell does not refetch collections", async () => {
      expect.hasAssertions();

      const user = userEvent.setup();
      renderAt(CATALOG_ROUTES.importExport);
      await screen.findByText("Import and export screen");

      {
        const loadsBefore = vi.mocked(getCollections).mock.calls.length;
        await user.click(screen.getByRole("link", { name: "Default" }));

        expect(
          await screen.findByText("Collection view screen"),
        ).toBeInTheDocument();
        expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
      }
    });

    test("a focus probe in a healthy shell does not refetch collections", async () => {
      expect.hasAssertions();

      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Collection view screen");

      const loadsBefore = vi.mocked(getCollections).mock.calls.length;
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });

      expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
    });

    test("a healthy probe clears a card pinned by a generic load failure", async () => {
      expect.hasAssertions();

      vi.mocked(getCollections).mockRejectedValueOnce(
        connectionError("generic"),
      );
      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Can't check the connection.");

      vi.mocked(getHealth).mockResolvedValue({ connected: true });
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });

      expect(
        await screen.findByText("Collection view screen"),
      ).toBeInTheDocument();
    });
  };

describe("Connection state", () => {
  registerConnectionFailureTests();
  registerConnectionRecoveryTests();
});

describe("Shell chrome", () => {
  test("a failed sidebar reorder reaches the shell's single toast host", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default" }),
        makeCollection({ id: 2, name: "Archive" }),
      ],
    });
    vi.mocked(reorderCollections).mockRejectedValue(
      new Error("The server is unreachable."),
    );

    renderAt(CATALOG_ROUTES.collection(1));

    await screen.findByRole("link", { name: "Archive" });
    await user.click(screen.getByRole("button", { name: "Move Archive up" }));

    // One card, from the shell's host: findByRole refuses a second.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save the new order — it was restored.",
    );
  });
});
