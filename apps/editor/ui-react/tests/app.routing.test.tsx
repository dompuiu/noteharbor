import { type JSX, StrictMode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type ApiTypes from "../src/types/api";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import connectionModule from "../src/lib/connection";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";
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
vi.mock("../src/lib/api", () => {
  const returnValue = {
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
  };
  return returnValue;
});

vi.mock(
  "../src/components/collection-screen",
  (): { default: ({ mode }: { readonly mode: string }) => JSX.Element } => {
    const returnValue = {
      default: ({ mode }: { readonly mode: string }): JSX.Element => {
        const returnValue = <div>{`Collection ${mode} screen`}</div>;
        return returnValue;
      },
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/import-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Import and export screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/note-edit-form",
  (): {
    default: ({
      noteId,
      selectedCollectionId,
    }: {
      readonly noteId?: number;
      readonly selectedCollectionId?: number;
    }) => JSX.Element;
  } => {
    const returnValue = {
      default: ({
        noteId,
        selectedCollectionId,
      }: {
        readonly noteId?: number;
        readonly selectedCollectionId?: number;
      }): JSX.Element => {
        let resolvedDataNoteId = "new";
        if (noteId !== undefined) {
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
    };
    return returnValue;
  },
);

const EDITED_NOTE_ID = 7,
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  RoutedShellContent = function RoutedShellContent(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  RoutedShell = function RoutedShell({
    path,
  }: {
    readonly path: string;
  }): JSX.Element {
    return (
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <RoutedShellContent />
      </MemoryRouter>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(<RoutedShell path={path} />);
  },
  // Mirrors main.jsx, which mounts the app inside StrictMode. StrictMode runs the
  // Mount effect, its cleanup, then the effect again, which is exactly what used
  // To strand the shell in the "Connecting..." state.
  renderAtInStrictMode = function renderAtInStrictMode(
    path: string,
  ): ReturnType<typeof render> {
    return render(
      <StrictMode>
        <RoutedShell path={path} />
      </StrictMode>,
    );
  },
  currentPath = function currentPath(): string {
    return screen.getByTestId("pathname").textContent;
  },
  connectionError = function connectionError(
    reason: string,
  ): Error & { reason: string } {
    const error = new Error("Request failed.");
    return Object.assign(error, { reason });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
  },
  registerConnectionFailureTests =
    function registerConnectionFailureTests(): void {
      test("a missing editor server reports the server problem", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getCollections).mockRejectedValue(
            connectionError("server"),
          );
          renderAt(CATALOG_ROUTES.collection(1));

          await expect(
            screen.findByText("Can't reach the editor server."),
          ).resolves.toBeInTheDocument();
          expect(
            screen.queryByText("Collection view screen"),
          ).not.toBeInTheDocument();
        });
      });

      test("a database that does not answer reports the database problem", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getCollections).mockRejectedValue(
            connectionError("database"),
          );
          renderAt(CATALOG_ROUTES.collection(1));

          await expect(
            screen.findByText("Can't reach the database."),
          ).resolves.toBeInTheDocument();
        });
      });

      test("an unexpected load failure reports a generic problem", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getCollections).mockRejectedValue(
            connectionError("generic"),
          );
          renderAt(CATALOG_ROUTES.collection(1));

          await expect(
            screen.findByText("Can't check the connection."),
          ).resolves.toBeInTheDocument();
        });
      });

      test("renders the page without waiting for a separate health probe", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          // The load never settles: the page must still paint (and no probe run),
          // Which is the regression that gating the shell on /api/health introduced.
          vi.mocked(getCollections).mockReturnValue(
            new Promise<ApiTypes.CollectionsPayload>(() => {}),
          );
          renderAt(CATALOG_ROUTES.collection(1));

          await expect(
            screen.findByText("Collection view screen"),
          ).resolves.toBeInTheDocument();
          expect(getHealth).not.toHaveBeenCalled();
        });
      });

      test("retrying after the server returns loads the page", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(getCollections).mockRejectedValueOnce(
            connectionError("server"),
          );
          vi.mocked(getHealth).mockResolvedValue({ connected: true });
          renderAt(CATALOG_ROUTES.collection(1));

          await user.click(
            await screen.findByRole("button", { name: "Try again" }),
          );

          await expect(
            screen.findByText("Collection view screen"),
          ).resolves.toBeInTheDocument();
        });
      });

      test("a retry that still cannot reach the database keeps that problem", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(getCollections).mockRejectedValue(
            connectionError("server"),
          );
          vi.mocked(getHealth).mockResolvedValue({
            connected: false,
            reason: "database",
          });
          renderAt(CATALOG_ROUTES.collection(1));

          await user.click(
            await screen.findByRole("button", { name: "Try again" }),
          );

          await expect(
            screen.findByText("Can't reach the database."),
          ).resolves.toBeInTheDocument();
        });
      });

      test("paints the page under StrictMode without a health probe", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getCollections).mockReturnValue(
            new Promise<ApiTypes.CollectionsPayload>(() => {}),
          );
          renderAtInStrictMode(CATALOG_ROUTES.collection(1));

          await expect(
            screen.findByText("Collection view screen"),
          ).resolves.toBeInTheDocument();
          expect(getHealth).not.toHaveBeenCalled();
        });
      });
    },
  registerConnectionRecoveryTests =
    function registerConnectionRecoveryTests(): void {
      test("a failure reported by a screen after boot replaces the page with the card", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderAt(CATALOG_ROUTES.collection(1));
          await screen.findByText("Collection view screen");

          act(() => {
            reportConnectionFailure("server");
          });

          await expect(
            screen.findByText("Can't reach the editor server."),
          ).resolves.toBeInTheDocument();
          expect(
            screen.queryByText("Collection view screen"),
          ).not.toBeInTheDocument();
        });
      });

      test("a route change probes health and surfaces a dead server", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          renderAt(CATALOG_ROUTES.importExport);
          await screen.findByText("Import and export screen");

          vi.mocked(getHealth).mockResolvedValue({
            connected: false,
            reason: "server",
          });
          await user.click(screen.getByRole("link", { name: "Default" }));

          await expect(
            screen.findByText("Can't reach the editor server."),
          ).resolves.toBeInTheDocument();
        });
      });

      test("regaining focus probes health and surfaces a dead database", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderAt(CATALOG_ROUTES.collection(1));
          await screen.findByText("Collection view screen");

          vi.mocked(getHealth).mockResolvedValue({
            connected: false,
            reason: "database",
          });
          act(() => {
            dispatchEvent(new Event("focus"));
          });

          await expect(
            screen.findByText("Can't reach the database."),
          ).resolves.toBeInTheDocument();
        });
      });

      test("a focus probe that finds the server back reloads the page", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderAt(CATALOG_ROUTES.collection(1));
          await screen.findByText("Collection view screen");

          act(() => {
            reportConnectionFailure("server");
          });
          await screen.findByText("Can't reach the editor server.");

          vi.mocked(getHealth).mockResolvedValue({ connected: true });
          act(() => {
            dispatchEvent(new Event("focus"));
          });

          await expect(
            screen.findByText("Collection view screen"),
          ).resolves.toBeInTheDocument();
        });
      });

      test("a route change in a healthy shell does not refetch collections", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          renderAt(CATALOG_ROUTES.importExport);
          await screen.findByText("Import and export screen");

          {
            const loadsBefore = vi.mocked(getCollections).mock.calls.length;
            await user.click(screen.getByRole("link", { name: "Default" }));

            await expect(
              screen.findByText("Collection view screen"),
            ).resolves.toBeInTheDocument();
            expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(
              loadsBefore,
            );
          }
        });
      });

      test("a focus probe in a healthy shell does not refetch collections", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          renderAt(CATALOG_ROUTES.collection(1));
          await screen.findByText("Collection view screen");

          const loadsBefore = vi.mocked(getCollections).mock.calls.length;
          act(() => {
            dispatchEvent(new Event("focus"));
          });

          expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
        });
      });

      test("a healthy probe clears a card pinned by a generic load failure", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getCollections).mockRejectedValueOnce(
            connectionError("generic"),
          );
          renderAt(CATALOG_ROUTES.collection(1));
          await screen.findByText("Can't check the connection.");

          vi.mocked(getHealth).mockResolvedValue({ connected: true });
          act(() => {
            dispatchEvent(new Event("focus"));
          });

          await expect(
            screen.findByText("Collection view screen"),
          ).resolves.toBeInTheDocument();
        });
      });
    };

describe("catalog route prefixes", () => {
  test("the collections home resolves to the first collection view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(CATALOG_ROUTES.collections);

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("serves a collection view at /catalog/collections/:id/view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe("/catalog/collections/1/view");
    });
  });

  test("serves a collection edit canvas at /catalog/collections/:id/edit", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(CATALOG_ROUTES.collectionEdit(1));

      await expect(
        screen.findByText("Collection edit screen"),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe("/catalog/collections/1/edit");
    });
  });

  test("the retired /catalog/banknotes address lands on the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/catalog/banknotes");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("serves import and export at /catalog/import-export", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(CATALOG_ROUTES.importExport);

      await expect(
        screen.findByText("Import and export screen"),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe("/catalog/import-export");
    });
  });

  test("serves the note editor at /catalog/notes/:id/edit", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toHaveAttribute("data-note-id", String(EDITED_NOTE_ID));
      expect(currentPath()).toBe("/catalog/notes/7/edit");
    });
  });
});

describe("root redirect", () => {
  test("/ lands on the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("/ lands on the top sidebar collection when several exist", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    });
  });
});

describe("unknown routes", () => {
  test("an unknown path lands on the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/catalog/banknotes3");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    });
  });
});

describe("retired destinations", () => {
  test("/portfolio/categories falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/portfolio/categories");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("/portfolio/groupings falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/portfolio/groupings");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("renders the sidebar navigation on every route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByRole("navigation", { name: "Sections" }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Default" })).toBeInTheDocument();
    });
  });
});

describe("empty library", () => {
  test("an empty library shows the empty-library prompt on the collections home", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getCollections).mockResolvedValue({ collections: [] });
      renderAt(CATALOG_ROUTES.collections);

      await expect(
        screen.findByText(/No collections yet/),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe(CATALOG_ROUTES.collections);
    });
  });

  test("the note editor shows the empty-library prompt, not a dead form", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getCollections).mockResolvedValue({ collections: [] });
      renderAt(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

      await expect(
        screen.findByText(/No collections yet/),
      ).resolves.toBeInTheDocument();
      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    });
  });
});

describe("connection state", () => {
  registerConnectionFailureTests();
  registerConnectionRecoveryTests();
});

describe("shell chrome", () => {
  test("a failed sidebar reorder reaches the shell's single toast host", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "Couldn't save the new order — it was restored.",
      );
    });
  });
});
