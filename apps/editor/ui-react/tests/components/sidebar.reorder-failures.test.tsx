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
    collectionLabels,
    makeCollection,
    renderSidebar,
    reorderCollections,
    reorderShowcases,
    requireElement,
    setupTest,
    showcaseLabels,
  } = sidebarSupport,
  {
    dragCollectionReorder,
    dragEvent,
    makeDataTransfer,
    mockPendingCollectionReorderFailure,
  } = sidebarDomSupport,
  FAILURE = "Couldn't save the new order — it was restored.",
  ORIGINAL_LABELS = [
    "All notes",
    "Default",
    "Archive",
    "New collection",
    "Import / Export",
  ],
  ALPHABETICAL_LABELS = [
    "All notes",
    "Archive",
    "Default",
    "New collection",
    "Import / Export",
  ],
  SHOWCASE_LABELS = ["Summer", "Vienna", "New showcase"],
  mockCollectionFailure = function mockCollectionFailure(): void {
    vi.mocked(reorderCollections).mockRejectedValue(
      new Error("The server is unreachable."),
    );
  },
  mockArchiveFirstOrder = function mockArchiveFirstOrder(): void {
    vi.mocked(reorderCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 2, name: "Archive" }),
        makeCollection({ id: 1, name: "Default" }),
      ],
    });
  },
  clickMoveButton = async function clickMoveButton(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name }));
  },
  checkFailureAlert = async function checkFailureAlert(): Promise<void> {
    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      FAILURE,
    );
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
  failedMoveScenario = async function failedMoveScenario(): Promise<void> {
    const user = userEvent.setup();
    mockCollectionFailure();
    {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await clickMoveButton(user, "Move Default down");

      // One failed request, one message (findByRole refuses a second match),
      // And focus lands on the moved row's link rather than a dead button.
      await checkFailureAlert();

      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Default" })).toHaveFocus();
      });

      expect(collectionLabels(container)).toStrictEqual(ORIGINAL_LABELS);
    }
  },
  failedShiftScenario = async function failedShiftScenario(): Promise<void> {
    const user = userEvent.setup();
    mockCollectionFailure();
    await renderSidebar(CATALOG_ROUTES.collection(2));

    await user.keyboard("{b}"); // Archive
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

    await checkFailureAlert();

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Archive" })).toHaveFocus();
    });
  },
  failedDropScenario = async function failedDropScenario(): Promise<void> {
    vi.mocked(reorderShowcases).mockRejectedValue(
      new Error("The server is unreachable."),
    );
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      summerRow = getSidebarRow("Summer"),
      viennaRow = getSidebarRow("Vienna"),
      dataTransfer = makeDataTransfer();

    dispatchDragStart(summerRow, dataTransfer);
    dispatchRowDragEvent(viennaRow, "dragover", dataTransfer);
    dispatchRowDragEvent(viennaRow, "drop", dataTransfer);

    await checkFailureAlert();
    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Summer" })).toHaveFocus();
    });

    expect(showcaseLabels(container)).toStrictEqual(SHOWCASE_LABELS);
  },
  lateFailureScenario = async function lateFailureScenario(): Promise<void> {
    const rejectMove = mockPendingCollectionReorderFailure(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      deferRow = getSidebarRow("Default"),
      archiveRow = getSidebarRow("Archive"),
      dataTransfer = makeDataTransfer();

    dragCollectionReorder(deferRow, archiveRow, dataTransfer);

    // The request hangs; the rejection reports without yanking focus back.
    screen.getByTestId("page-anchor").focus();
    act(() => {
      rejectMove(new Error("The server is unreachable."));
    });

    await checkFailureAlert();

    expect(screen.getByTestId("page-anchor")).toHaveFocus();
    expect(collectionLabels(container)).toStrictEqual(ORIGINAL_LABELS);
  },
  skippedReorderScenario =
    async function skippedReorderScenario(): Promise<void> {
      const user = userEvent.setup(),
        rejectMove = mockPendingCollectionReorderFailure();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await clickMoveButton(user, "Move Archive up");
      // The first request is still in flight, so this second move is skipped.
      await clickMoveButton(user, "Move Default down");

      expect(reorderCollections).toHaveBeenCalledTimes(1);

      act(() => {
        rejectMove(new Error("The server is unreachable."));
      });

      await checkFailureAlert();

      expect(reorderCollections).toHaveBeenCalledTimes(1);
    },
  successfulMoveScenario =
    async function successfulMoveScenario(): Promise<void> {
      const user = userEvent.setup();
      mockArchiveFirstOrder();
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await clickMoveButton(user, "Move Archive up");

        await waitFor(() => {
          expect(collectionLabels(container)).toStrictEqual(
            ALPHABETICAL_LABELS,
          );
        });

        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        // The LocationProbe's <output> is the only status role here; no toast
        // Card joined it.
        expect(container.querySelector(".toast")).toBeNull();
      }
    },
  registerMoveFailureTests = function registerMoveFailureTests(): void {
    test("a failed move reports it and returns focus to the row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedMoveScenario);
    });

    test("a failed shift+↑/↓ jump reports it and keeps focus on the row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedShiftScenario);
    });

    test("a failed showcase drop reports it and returns focus to the row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedDropScenario);
    });
  },
  registerLateFailureTests = function registerLateFailureTests(): void {
    test("a late failure leaves focus where the collector moved it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, lateFailureScenario);
    });

    test("a reorder skipped while one is in flight reports nothing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, skippedReorderScenario);
    });

    test("a successful move raises no message", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, successfulMoveScenario);
    });
  };

describe("sidebar reorder failures", () => {
  registerMoveFailureTests();
  registerLateFailureTests();
});
