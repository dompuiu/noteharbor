import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";

const { getCollections } = apiModule,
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
