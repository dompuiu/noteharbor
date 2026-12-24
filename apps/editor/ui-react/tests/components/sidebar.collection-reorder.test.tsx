import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import sidebarDomSupport from "./sidebar.dom.support";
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
    THIRD_COLLECTION_ID,
    collectionLabels,
    getCollections,
    makeCollection,
    renderSidebar,
    reorderCollections,
    requireElement,
    setupTest,
  } = sidebarSupport,
  { dragEvent, makeDataTransfer, mockPendingCollectionReorder } =
    sidebarDomSupport,
  ALPHABETICAL_LABELS = [
    "All notes",
    "Archive",
    "Default",
    "New collection",
    "Import / Export",
  ],
  ORIGINAL_LABELS = [
    "All notes",
    "Default",
    "Archive",
    "New collection",
    "Import / Export",
  ],
  archiveFirstCollections = [
    makeCollection({ id: 2, name: "Archive" }),
    makeCollection({ id: 1, name: "Default" }),
  ],
  clickMoveButton = async function clickMoveButton(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name }));
  },
  getSidebarRow = function getSidebarRow(label: string): Element {
    return requireElement(
      screen.getByRole("link", { name: label }).closest(".sidebar-row"),
    );
  },
  dispatchDragStart = function dispatchDragStart(
    row: LockedElement,
    dataTransfer: ReturnType<typeof makeDataTransfer>,
  ): void {
    act(() => {
      row.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
  },
  dispatchRowDragEvent = function dispatchRowDragEvent(
    row: LockedElement,
    type: string,
    dataTransfer: ReturnType<typeof makeDataTransfer>,
  ): void {
    act(() => {
      row.dispatchEvent(dragEvent(type, { clientY: 400, dataTransfer }));
    });
  },
  mockArchiveFirstOrder = function mockArchiveFirstOrder(): void {
    vi.mocked(reorderCollections).mockResolvedValue({
      collections: archiveFirstCollections,
    });
  },
  waitForArchiveLink = async function waitForArchiveLink(): Promise<void> {
    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Archive" })).toBeInTheDocument();
    });
  },
  mockShiftReorder = function mockShiftReorder(): void {
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
        makeCollection({ id: 3, name: "Winter", note_count: 4 }),
      ],
    });
    vi.mocked(reorderCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
        makeCollection({ id: 3, name: "Winter", note_count: 4 }),
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
      ],
    });
  },
  moveButtonsScenario = async function moveButtonsScenario(): Promise<void> {
    const user = userEvent.setup();
    mockArchiveFirstOrder();
    {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await clickMoveButton(user, "Move Archive up");

      await waitFor(() => {
        expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
      });
      await waitFor(() => {
        expect(collectionLabels(container)).toStrictEqual(ALPHABETICAL_LABELS);
      });
    }
  },
  pendingReorderScenario =
    async function pendingReorderScenario(): Promise<void> {
      const user = userEvent.setup(),
        resolveReorder = mockPendingCollectionReorder();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await clickMoveButton(user, "Move Archive up");
      await clickMoveButton(user, "Move Default down");

      expect(reorderCollections).toHaveBeenCalledTimes(1);
      expect(reorderCollections).toHaveBeenCalledWith([2, 1]);

      act(() => {
        resolveReorder({ collections: archiveFirstCollections });
      });

      await waitForArchiveLink();
    },
  shiftJumpScenario = async function shiftJumpScenario(): Promise<void> {
    const user = userEvent.setup();
    mockShiftReorder();
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.keyboard("{b}"); // Default
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

    await waitFor(() => {
      expect(reorderCollections).toHaveBeenCalledWith([
        2,
        THIRD_COLLECTION_ID,
        1,
      ]);
    });
    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Default" })).toHaveFocus();
    });
  },
  dropReorderScenario = async function dropReorderScenario(): Promise<void> {
    mockArchiveFirstOrder();
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      deferRow = getSidebarRow("Default"),
      archiveRow = getSidebarRow("Archive"),
      dataTransfer = makeDataTransfer();

    dispatchDragStart(deferRow, dataTransfer);
    dispatchRowDragEvent(archiveRow, "dragover", dataTransfer);
    dispatchRowDragEvent(archiveRow, "drop", dataTransfer);

    await waitFor(() => {
      expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
    });
    await waitFor(() => {
      expect(collectionLabels(container)).toStrictEqual(ALPHABETICAL_LABELS);
    });
  },
  failedReorderScenario =
    async function failedReorderScenario(): Promise<void> {
      vi.mocked(reorderCollections).mockRejectedValue(new Error("offline"));
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        deferRow = getSidebarRow("Default"),
        archiveRow = getSidebarRow("Archive"),
        dataTransfer = makeDataTransfer();

      dispatchDragStart(deferRow, dataTransfer);
      dispatchRowDragEvent(archiveRow, "drop", dataTransfer);

      await waitFor(() => {
        expect(reorderCollections).toHaveBeenCalled();
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "Couldn't save the new order — it was restored.",
      );
      expect(collectionLabels(container)).toStrictEqual(ORIGINAL_LABELS);
    },
  registerButtonTests = function registerButtonTests(): void {
    test("the move buttons hand the provider the swapped order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, moveButtonsScenario);
    });

    test("a second reorder is ignored while a request is in flight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pendingReorderScenario);
    });

    test("shift+↓ jumps the focused row to the bottom of the group", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftJumpScenario);
    });
  },
  registerDropTests = function registerDropTests(): void {
    test("dropping one collection onto another hands the provider the new order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dropReorderScenario);
    });

    test("a failed reorder leaves the visible order untouched", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedReorderScenario);
    });
  };

describe("sidebar collection reordering", () => {
  registerButtonTests();
  registerDropTests();
});
