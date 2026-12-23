import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import sidebarCollectionSupport from "./sidebar.collection.support";
import sidebarSupport from "./sidebar.support";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      getCollections: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

const {
    CATALOG_ROUTES,
    collectionAddButton,
    createCollection,
    renderSidebar,
    renderSidebarWithUser,
    requireElement,
    setupTest,
  } = sidebarSupport,
  {
    expectCatalogSidebarLabels,
    expectDraggableSidebarRows,
    expectLongCollectionName,
    expectPendingCollectionDraft,
    mockLongCollectionName,
    openNewCollectionDraft,
  } = sidebarCollectionSupport;

describe("sidebar collection rows", () => {
  test("`+ New collection` stages a draft without posting and opens its edit route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user } = await renderSidebarWithUser();

      await openNewCollectionDraft(user);
      expectPendingCollectionDraft();
      expectCatalogSidebarLabels([
        "All notes",
        "Default",
        "Archive",
        "Collection",
        "New collection",
        "Import / Export",
      ]);
    });
  });

  test("leaving the draft route discards the pending collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(collectionAddButton());
      await screen.findByRole("link", {
        name: "Unsaved collection: Collection",
      });

      await user.click(screen.getByRole("link", { name: "Default" }));

      await waitFor(() => {
        expect(
          screen.queryByRole("link", {
            name: "Unsaved collection: Collection",
          }),
        ).not.toBeInTheDocument();
      });

      // The row does not disappear wordlessly.
      await expect(
        screen.findByText("Collection draft discarded."),
      ).resolves.toBeInTheDocument();
      expect(createCollection).not.toHaveBeenCalled();
    });
  });
});

describe("sidebar collection reordering", () => {
  test("saved rows are always draggable and grow a grip without a toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expectDraggableSidebarRows(container);
    });
  });

  test("a pending collection draft is never draggable or a drop target", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(collectionAddButton());
      {
        const draft = await screen.findByRole("link", {
          name: "Unsaved collection: Collection",
        });

        expect(draft.closest(".sidebar-row")).toBeNull();
        expect(draft.getAttribute("draggable")).toBe("false");
      }

      expect(
        screen.queryByRole("button", { name: "Move Collection up" }),
      ).not.toBeInTheDocument();
      expect(
        requireElement(
          container.querySelector(
            '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
          ),
        ).querySelectorAll(".sidebar-ic--grip"),
      ).toHaveLength(2);
    });
  });

  test("a very long name keeps its full text in the title while it truncates", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const longName = mockLongCollectionName(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expectLongCollectionName(longName, container);
    });
  });

  test("grips take the icon slot so every icon shares one column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // Every reorderable row carries both the item icon and the grip; CSS
        // Shows one or the other in the same 22px box, so nothing shifts.
        catalogGroup = requireElement(
          container.querySelector(
            '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
          ),
        );

      expect(catalogGroup.querySelectorAll(".sidebar-row")).toHaveLength(2);

      for (const row of catalogGroup.querySelectorAll(".sidebar-row")) {
        expect(row.querySelector(".sidebar-ic--item")).not.toBeNull();
        expect(row.querySelector(".sidebar-ic--grip")).not.toBeNull();
      }

      // Plain rows keep their own icons and gain no wrapper or slot.
      expect(
        screen
          .getByRole("button", { name: "New collection" })
          .closest(".sidebar-row"),
      ).toBeNull();
      expect(
        screen
          .getByRole("link", { name: "Import / Export" })
          .closest(".sidebar-row"),
      ).toBeNull();
    });
  });

  test("the first row cannot move up and the last cannot move down", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        screen.getByRole("button", { name: "Move Default up" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Move Archive down" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Move Default down" }),
      ).not.toBeDisabled();
    });
  });
});
