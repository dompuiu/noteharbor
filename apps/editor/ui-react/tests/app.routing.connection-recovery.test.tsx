import { act, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import connectionModule from "../src/lib/connection";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { getCollections, getHealth } = apiModule,
  { reportConnectionFailure } = connectionModule,
  { CATALOG_ROUTES, connectionError, renderAt, setupTest } = routingSupport;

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

describe("connection state", () => {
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
        expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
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
});
