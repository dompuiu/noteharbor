import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { getCollections, reorderCollections } = apiModule,
  { makeCollection } = fixturesModule,
  { CATALOG_ROUTES, EDITED_NOTE_ID, currentPath, renderAt, setupTest } =
    routingSupport;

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
