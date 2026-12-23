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
    sidebarDomSupport;

describe("sidebar collection reordering", () => {
  test("the move buttons hand the provider the swapped order", async () => {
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
          expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
        });
        await waitFor(() => {
          expect(collectionLabels(container)).toStrictEqual([
            "All notes",
            "Archive",
            "Default",
            "New collection",
            "Import / Export",
          ]);
        });
      }
    });
  });

  test("a second reorder is ignored while a request is in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        resolveReorder = mockPendingCollectionReorder();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(screen.getByRole("button", { name: "Move Archive up" }));
      await user.click(
        screen.getByRole("button", { name: "Move Default down" }),
      );

      expect(reorderCollections).toHaveBeenCalledTimes(1);
      expect(reorderCollections).toHaveBeenCalledWith([2, 1]);

      act(() => {
        resolveReorder({
          collections: [
            makeCollection({ id: 2, name: "Archive" }),
            makeCollection({ id: 1, name: "Default" }),
          ],
        });
      });

      await waitFor(() => {
        expect(
          screen.getByRole("link", { name: "Archive" }),
        ).toBeInTheDocument();
      });
    });
  });

  test("shift+↓ jumps the focused row to the bottom of the group", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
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
    });
  });

  test("dropping one collection onto another hands the provider the new order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(reorderCollections).mockResolvedValue({
        collections: [
          makeCollection({ id: 2, name: "Archive" }),
          makeCollection({ id: 1, name: "Default" }),
        ],
      });
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        deferRow = requireElement(
          screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
        ),
        archiveRow = requireElement(
          screen.getByRole("link", { name: "Archive" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      act(() => {
        deferRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        archiveRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });
      act(() => {
        archiveRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });

      await waitFor(() => {
        expect(reorderCollections).toHaveBeenCalledWith([2, 1]);
      });
      await waitFor(() => {
        expect(collectionLabels(container)).toStrictEqual([
          "All notes",
          "Archive",
          "Default",
          "New collection",
          "Import / Export",
        ]);
      });
    });
  });

  test("a failed reorder leaves the visible order untouched", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(reorderCollections).mockRejectedValue(new Error("offline"));
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        deferRow = requireElement(
          screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
        ),
        archiveRow = requireElement(
          screen.getByRole("link", { name: "Archive" }).closest(".sidebar-row"),
        ),
        dataTransfer = makeDataTransfer();

      act(() => {
        deferRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        archiveRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });

      await waitFor(() => {
        expect(reorderCollections).toHaveBeenCalled();
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "Couldn't save the new order — it was restored.",
      );
      expect(collectionLabels(container)).toStrictEqual([
        "All notes",
        "Default",
        "Archive",
        "New collection",
        "Import / Export",
      ]);
    });
  });
});
