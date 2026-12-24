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
  } = sidebarCollectionSupport,
  draftOrderLabels = [
    "All notes",
    "Default",
    "Archive",
    "Collection",
    "New collection",
    "Import / Export",
  ],
  openDraftScenario = async function openDraftScenario(): Promise<void> {
    const { user } = await renderSidebarWithUser();

    await openNewCollectionDraft(user);
    expectPendingCollectionDraft();
    expectCatalogSidebarLabels(draftOrderLabels);
  },
  leaveNewCollectionDraft = async function leaveNewCollectionDraft(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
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
  },
  discardDraftScenario = async function discardDraftScenario(): Promise<void> {
    const user = userEvent.setup();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await leaveNewCollectionDraft(user);

    // The row does not disappear wordlessly.
    await expect(
      screen.findByText("Collection draft discarded."),
    ).resolves.toBeInTheDocument();
    expect(createCollection).not.toHaveBeenCalled();
  },
  draggableRowsScenario =
    async function draggableRowsScenario(): Promise<void> {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expectDraggableSidebarRows(container);
    },
  checkPendingDraftNotDraggable =
    async function checkPendingDraftNotDraggable(): Promise<void> {
      const draft = await screen.findByRole("link", {
        name: "Unsaved collection: Collection",
      });

      expect(draft.closest(".sidebar-row")).toBeNull();
      expect(draft.getAttribute("draggable")).toBe("false");
    },
  checkCatalogGripCount = function checkCatalogGripCount(
    container: LockedHTMLElement,
  ): void {
    const catalog = requireElement(
      container.querySelector(
        '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
      ),
    );

    expect(catalog.querySelectorAll(".sidebar-ic--grip")).toHaveLength(2);
  },
  pendingNotDraggableScenario =
    async function pendingNotDraggableScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(collectionAddButton());

      await checkPendingDraftNotDraggable();

      expect(
        screen.queryByRole("button", { name: "Move Collection up" }),
      ).not.toBeInTheDocument();

      checkCatalogGripCount(container);
    },
  longNameScenario = async function longNameScenario(): Promise<void> {
    const longName = mockLongCollectionName(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    expectLongCollectionName(longName, container);
  },
  checkCatalogRowIcons = function checkCatalogRowIcons(
    container: LockedHTMLElement,
  ): void {
    // Every reorderable row carries both the item icon and the grip; CSS
    // Shows one or the other in the same 22px box, so nothing shifts.
    const catalogGroup = requireElement(
      container.querySelector(
        '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
      ),
    );

    expect(catalogGroup.querySelectorAll(".sidebar-row")).toHaveLength(2);

    for (const row of catalogGroup.querySelectorAll(".sidebar-row")) {
      expect(row.querySelector(".sidebar-ic--item")).not.toBeNull();
      expect(row.querySelector(".sidebar-ic--grip")).not.toBeNull();
    }
  },
  checkPlainRowsUnwrapped = function checkPlainRowsUnwrapped(): void {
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
  },
  gripSlotScenario = async function gripSlotScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    checkCatalogRowIcons(container);
    checkPlainRowsUnwrapped();
  },
  moveBoundsScenario = async function moveBoundsScenario(): Promise<void> {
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
  },
  registerRowTests = function registerRowTests(): void {
    test("saved rows are always draggable and grow a grip without a toggle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, draggableRowsScenario);
    });

    test("a pending collection draft is never draggable or a drop target", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pendingNotDraggableScenario);
    });

    test("a very long name keeps its full text in the title while it truncates", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, longNameScenario);
    });
  },
  registerSlotTests = function registerSlotTests(): void {
    test("grips take the icon slot so every icon shares one column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, gripSlotScenario);
    });

    test("the first row cannot move up and the last cannot move down", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, moveBoundsScenario);
    });
  };

describe("sidebar collection rows", () => {
  test("`+ New collection` stages a draft without posting and opens its edit route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, openDraftScenario);
  });

  test("leaving the draft route discards the pending collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, discardDraftScenario);
  });
});

describe("sidebar collection reordering", () => {
  registerRowTests();
  registerSlotTests();
});
