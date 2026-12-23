import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { getCollections, getHealth } = apiModule,
  {
    CATALOG_ROUTES,
    connectionError,
    renderAt,
    renderAtInStrictMode,
    setupTest,
  } = routingSupport;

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
  test("a missing editor server reports the server problem", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getCollections).mockRejectedValue(connectionError("server"));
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
      vi.mocked(getCollections).mockRejectedValue(connectionError("database"));
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByText("Can't reach the database."),
      ).resolves.toBeInTheDocument();
    });
  });

  test("an unexpected load failure reports a generic problem", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getCollections).mockRejectedValue(connectionError("generic"));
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
      vi.mocked(getCollections).mockRejectedValue(connectionError("server"));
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
});
