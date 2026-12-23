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
  } = sidebarDomSupport;

describe("sidebar reorder failures", () => {
  const FAILURE = "Couldn't save the new order — it was restored.";

  test("a failed move reports it and returns focus to the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderCollections).mockRejectedValue(
        new Error("The server is unreachable."),
      );
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.click(
          screen.getByRole("button", { name: "Move Default down" }),
        );

        // One failed request, one message (findByRole refuses a second match),
        // And focus lands on the moved row's link rather than a dead button.
        await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
          FAILURE,
        );

        await waitFor(() => {
          expect(screen.getByRole("link", { name: "Default" })).toHaveFocus();
        });

        expect(collectionLabels(container)).toStrictEqual([
          "All notes",
          "Default",
          "Archive",
          "New collection",
          "Import / Export",
        ]);
      }
    });
  });

  test("a failed shift+↑/↓ jump reports it and keeps focus on the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderCollections).mockRejectedValue(
        new Error("The server is unreachable."),
      );
      await renderSidebar(CATALOG_ROUTES.collection(2));

      await user.keyboard("{b}"); // Archive
      await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );

      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Archive" })).toHaveFocus();
      });
    });
  });

  test("a failed showcase drop reports it and returns focus to the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(reorderShowcases).mockRejectedValue(
        new Error("The server is unreachable."),
      );
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        summerRow = requireElement(
          screen.getByRole("link", { name: "Summer" }).closest(".sidebar-row"),
        ),
        viennaRow = requireElement(
          screen.getByRole("link", { name: "Vienna" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      act(() => {
        summerRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );

      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Summer" })).toHaveFocus();
      });

      expect(showcaseLabels(container)).toStrictEqual([
        "Summer",
        "Vienna",
        "New showcase",
      ]);
    });
  });

  test("a late failure leaves focus where the collector moved it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const rejectMove = mockPendingCollectionReorderFailure(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        deferRow = requireElement(
          screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
        ),
        archiveRow = requireElement(
          screen.getByRole("link", { name: "Archive" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      dragCollectionReorder(deferRow, archiveRow, dataTransfer);

      // The request hangs; the collector moves on to the page. The rejection
      // Must report without yanking focus back into the rail.
      screen.getByTestId("page-anchor").focus();
      act(() => {
        rejectMove(new Error("The server is unreachable."));
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );
      expect(screen.getByTestId("page-anchor")).toHaveFocus();
      expect(collectionLabels(container)).toStrictEqual([
        "All notes",
        "Default",
        "Archive",
        "New collection",
        "Import / Export",
      ]);
    });
  });

  test("a reorder skipped while one is in flight reports nothing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        rejectMove = mockPendingCollectionReorderFailure();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(screen.getByRole("button", { name: "Move Archive up" }));
      // The first request is still in flight, so this second move is skipped
      // And must not report a failure of its own.
      await user.click(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      expect(reorderCollections).toHaveBeenCalledTimes(1);

      act(() => {
        rejectMove(new Error("The server is unreachable."));
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        FAILURE,
      );
      expect(reorderCollections).toHaveBeenCalledTimes(1);
    });
  });

  test("a successful move raises no message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderCollections).mockResolvedValue({
        collections: [
          makeCollection({ id: 2, name: "Archive" }),
          makeCollection({ id: 1, name: "Default" }),
        ],
      });
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.click(
          screen.getByRole("button", { name: "Move Archive up" }),
        );

        await waitFor(() => {
          expect(collectionLabels(container)).toStrictEqual([
            "All notes",
            "Archive",
            "Default",
            "New collection",
            "Import / Export",
          ]);
        });

        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        // The LocationProbe's <output> is the only status role here; no toast
        // Card joined it.
        expect(container.querySelector(".toast")).toBeNull();
      }
    });
  });
});
