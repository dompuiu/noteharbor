import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";

const { getCollections } = apiModule,
  { makeCollection } = fixturesModule,
  { CATALOG_ROUTES, EDITED_NOTE_ID, currentPath, renderAt, setupTest } =
    routingSupport,
  collectionsHomeResolvesFirst =
    async function collectionsHomeResolvesFirst(): Promise<void> {
      renderAt(CATALOG_ROUTES.collections);

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    },
  servesCollectionViewCatalog =
    async function servesCollectionViewCatalog(): Promise<void> {
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe("/catalog/collections/1/view");
    },
  servesCollectionEditCanvas =
    async function servesCollectionEditCanvas(): Promise<void> {
      renderAt(CATALOG_ROUTES.collectionEdit(1));

      await expect(
        screen.findByText("Collection edit screen"),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe("/catalog/collections/1/edit");
    },
  retiredCatalogBanknotesAddress =
    async function retiredCatalogBanknotesAddress(): Promise<void> {
      renderAt("/catalog/banknotes");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    },
  servesImportExportCatalog =
    async function servesImportExportCatalog(): Promise<void> {
      renderAt(CATALOG_ROUTES.importExport);

      await expect(
        screen.findByText("Import and export screen"),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe("/catalog/import-export");
    },
  servesNoteEditorCatalog =
    async function servesNoteEditorCatalog(): Promise<void> {
      renderAt(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toHaveAttribute("data-note-id", String(EDITED_NOTE_ID));
      expect(currentPath()).toBe("/catalog/notes/7/edit");
    },
  landsFirstCollection = async function landsFirstCollection(): Promise<void> {
    renderAt("/");

    await waitFor(() => {
      expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
    });

    await expect(
      screen.findByText("Collection view screen"),
    ).resolves.toBeInTheDocument();
  },
  landsTopSidebarCollection =
    async function landsTopSidebarCollection(): Promise<void> {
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
    },
  unknownPathLandsFirst =
    async function unknownPathLandsFirst(): Promise<void> {
      renderAt("/catalog/banknotes3");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    },
  registerCatalogRoutePrefixesA =
    function registerCatalogRoutePrefixesA(): void {
      test("the collections home resolves to the first collection view", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, collectionsHomeResolvesFirst);
      });

      test("serves a collection view at /catalog/collections/:id/view", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, servesCollectionViewCatalog);
      });

      test("serves a collection edit canvas at /catalog/collections/:id/edit", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, servesCollectionEditCanvas);
      });
    },
  registerCatalogRoutePrefixesB =
    function registerCatalogRoutePrefixesB(): void {
      test("the retired /catalog/banknotes address lands on the first collection", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, retiredCatalogBanknotesAddress);
      });

      test("serves import and export at /catalog/import-export", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, servesImportExportCatalog);
      });

      test("serves the note editor at /catalog/notes/:id/edit", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, servesNoteEditorCatalog);
      });
    };

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.noteEditForm;
});

describe("catalog route prefixes", () => {
  registerCatalogRoutePrefixesA();
  registerCatalogRoutePrefixesB();
});

describe("root redirect", () => {
  test("/ lands on the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, landsFirstCollection);
  });

  test("/ lands on the top sidebar collection when several exist", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, landsTopSidebarCollection);
  });
});

describe("unknown routes", () => {
  test("an unknown path lands on the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, unknownPathLandsFirst);
  });
});
