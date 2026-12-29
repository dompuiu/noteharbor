/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports -- Sidebar reorder scenarios share repository, drag, and focus setup. */
import act from "../support/solid-act";
import { fireEvent, screen, waitFor } from "../support/solid-testing-library";
import { describe, expect, test, vi } from "vitest";
import deferred from "../support/deferred";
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
    makeShowcase,
    renderSidebar,
    reorderShowcases,
    requireElement,
    setupTest,
    showcaseAddButton,
    showcaseLabels,
  } = sidebarSupport,
  { dragEvent, makeDataTransfer } = sidebarDomSupport,
  REORDERED_LABELS = ["Vienna", "Summer", "New showcase"],
  ORIGINAL_LABELS = ["Summer", "Vienna", "New showcase"],
  MIDPOINT_Y = 400,
  ABOVE_MIDPOINT_Y = -5,
  mockReorderedShowcases = function mockReorderedShowcases(): void {
    vi.mocked(reorderShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 2, name: "Vienna" }),
        makeShowcase({ id: 1, name: "Summer" }),
      ],
    });
  },
  getSidebarRow = function getSidebarRow(label: string): Element {
    return requireElement(
      screen.getByRole("link", { name: label }).closest(".sidebar-row"),
    );
  },
  clickMoveButton = async function clickMoveButton(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name }));
  },
  dispatchDragStart = function dispatchDragStart(
    row: LockedElement,
    dataTransfer: ReturnType<typeof makeDataTransfer>,
  ): void {
    act(() => {
      row.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
  },
  dispatchDragEvent = function dispatchDragEvent(
    row: LockedElement,
    dataTransfer: ReturnType<typeof makeDataTransfer>,
    eventOptions: { readonly clientY: number; readonly type: string },
  ): void {
    act(() => {
      row.dispatchEvent(
        dragEvent(eventOptions.type, {
          clientY: eventOptions.clientY,
          dataTransfer,
        }),
      );
    });
  },
  dragBetweenShowcases = async function dragBetweenShowcases(
    clientY: number,
  ): Promise<{ readonly container: HTMLElement }> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      summerRow = getSidebarRow("Summer"),
      viennaRow = getSidebarRow("Vienna"),
      dataTransfer = makeDataTransfer();

    dispatchDragStart(summerRow, dataTransfer);
    dispatchDragEvent(viennaRow, dataTransfer, {
      clientY,
      type: "dragover",
    });
    dispatchDragEvent(viennaRow, dataTransfer, { clientY, type: "drop" });
    return { container };
  },
  dropReorderScenario = async function dropReorderScenario(): Promise<void> {
    mockReorderedShowcases();
    const { container } = await dragBetweenShowcases(MIDPOINT_Y);

    await waitFor(() => {
      expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
    });
    await waitFor(() => {
      expect(showcaseLabels(container)).toStrictEqual(REORDERED_LABELS);
    });
  },
  moveButtonScenario = async function moveButtonScenario(): Promise<void> {
    const user = userEvent.setup();
    mockReorderedShowcases();
    {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      await clickMoveButton(user, "Move Vienna up");

      await waitFor(() => {
        expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
      });
      await waitFor(() => {
        expect(showcaseLabels(container)).toStrictEqual(REORDERED_LABELS);
      });
    }
  },
  samePlaceScenario = async function samePlaceScenario(): Promise<void> {
    const { container } = await dragBetweenShowcases(ABOVE_MIDPOINT_Y);

    // A negative clientY is above the (all-zero) rect midpoint, so the
    // Placement is "before" — Summer stays immediately ahead of Vienna.
    expect(reorderShowcases).not.toHaveBeenCalled();
    expect(showcaseLabels(container)).toStrictEqual(ORIGINAL_LABELS);
    // Nothing was asked of the server, so nothing is reported.
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(container.querySelector(".toast")).toBeNull();
  },
  createdShowcaseScenario =
    async function createdShowcaseScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(showcaseAddButton());
      {
        const row = await screen.findByRole("link", { name: "Showcase" });

        expect(row.closest(".sidebar-row")).not.toBeNull();
        expect(row).not.toHaveClass("sidebar-link--pending");
      }
    },
  inFlightReorderScenario =
    async function inFlightReorderScenario(): Promise<void> {
      const pending = deferred<Awaited<ReturnType<typeof reorderShowcases>>>(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        button = screen.getByRole("button", { name: "Move Summer down" });

      vi.mocked(reorderShowcases).mockReturnValue(pending.promise);
      fireEvent.click(button);
      fireEvent.click(button);

      expect(reorderShowcases).toHaveBeenCalledTimes(1);

      pending.resolve({
        showcases: [
          makeShowcase({ id: 2, name: "Vienna" }),
          makeShowcase({ id: 1, name: "Summer" }),
        ],
      });
      await waitFor(() => {
        expect(showcaseLabels(container)).toStrictEqual(REORDERED_LABELS);
      });
    },
  failedReorderScenario =
    async function failedReorderScenario(): Promise<void> {
      vi.mocked(reorderShowcases).mockRejectedValue(new Error("offline"));
      const user = userEvent.setup();

      await renderSidebar(CATALOG_ROUTES.collection(1));
      await clickMoveButton(user, "Move Summer down");
      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "Couldn't save the new order — it was restored.",
        );
      });

      expect(screen.getByRole("link", { name: "Summer" })).toHaveFocus();
    },
  dragCancelScenario = async function dragCancelScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
      nav = screen.getByRole("navigation", { name: "Sections" }),
      dock = container.querySelector(".sidebar-dock");

    dispatchDragStart(getSidebarRow("Summer"), makeDataTransfer());

    expect(dock).toHaveClass("sidebar-dock--open");

    act(() => {
      nav.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, cancelable: true }),
      );
    });

    expect(dock).toHaveClass("sidebar-dock--open");

    act(() => {
      document.body.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, cancelable: true }),
      );
    });

    expect(dock).not.toHaveClass("sidebar-dock--open");
  },
  dragLeaveAndEndScenario =
    async function dragLeaveAndEndScenario(): Promise<void> {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        row = getSidebarRow("Summer"),
        child = requireElement(row.querySelector(".sidebar-link")),
        dock = container.querySelector(".sidebar-dock");

      dispatchDragStart(row, makeDataTransfer());

      expect(dock).toHaveClass("sidebar-dock--open");

      act(() => {
        row.dispatchEvent(
          dragEvent("dragleave", {
            relatedTarget: child,
          }),
        );
      });

      expect(dock).toHaveClass("sidebar-dock--open");

      act(() => {
        row.dispatchEvent(
          dragEvent("dragleave", {
            relatedTarget: document.body,
          }),
        );
      });

      expect(dock).toHaveClass("sidebar-dock--open");

      act(() => {
        row.dispatchEvent(dragEvent("dragend"));
      });

      expect(dock).not.toHaveClass("sidebar-dock--open");
    },
  registerDropTests = function registerDropTests(): void {
    test("dropping one showcase onto another hands the provider the new order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dropReorderScenario);
    });

    test("the move buttons hand the provider the swapped order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, moveButtonScenario);
    });
  },
  registerEdgeTests = function registerEdgeTests(): void {
    test("a drop that lands a showcase back where it started persists nothing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, samePlaceScenario);
    });

    test("a newly created showcase appears as a normal draggable row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, createdShowcaseScenario);
    });
  };

describe("sidebar showcase reordering", () => {
  registerDropTests();
  registerEdgeTests();
});

describe("sidebar reorder guards", () => {
  test("skips a second reorder while one request is in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, inFlightReorderScenario);
  });

  test("reports a failed request and restores focus to the moved row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, failedReorderScenario);
  });

  test("keeps the dock open during a drag and cancels it on an outside pointerdown", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, dragCancelScenario);
  });

  test("keeps the dock through an inner dragleave and closes it on drag end", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, dragLeaveAndEndScenario);
  });
});
