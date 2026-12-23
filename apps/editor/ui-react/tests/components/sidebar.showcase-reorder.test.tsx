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
    makeShowcase,
    renderSidebar,
    reorderShowcases,
    requireElement,
    setupTest,
    showcaseAddButton,
    showcaseLabels,
  } = sidebarSupport,
  { dragEvent, makeDataTransfer } = sidebarDomSupport;

describe("sidebar showcase reordering", () => {
  test("dropping one showcase onto another hands the provider the new order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(reorderShowcases).mockResolvedValue({
        showcases: [
          makeShowcase({ id: 2, name: "Vienna" }),
          makeShowcase({ id: 1, name: "Summer" }),
        ],
      });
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

      await waitFor(() => {
        expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
      });
      await waitFor(() => {
        expect(showcaseLabels(container)).toStrictEqual([
          "Vienna",
          "Summer",
          "New showcase",
        ]);
      });
    });
  });

  test("the move buttons hand the provider the swapped order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(reorderShowcases).mockResolvedValue({
        showcases: [
          makeShowcase({ id: 2, name: "Vienna" }),
          makeShowcase({ id: 1, name: "Summer" }),
        ],
      });
      {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

        await user.click(
          screen.getByRole("button", { name: "Move Vienna up" }),
        );

        await waitFor(() => {
          expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
        });
        await waitFor(() => {
          expect(showcaseLabels(container)).toStrictEqual([
            "Vienna",
            "Summer",
            "New showcase",
          ]);
        });
      }
    });
  });

  test("a drop that lands a showcase back where it started persists nothing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
        // A negative clientY is above the (all-zero) rect midpoint, so the
        // Placement is "before" — Summer stays immediately ahead of Vienna.
        viennaRow.dispatchEvent(
          dragEvent("dragover", { clientY: -5, dataTransfer }),
        );
      });
      act(() => {
        viennaRow.dispatchEvent(
          dragEvent("drop", { clientY: -5, dataTransfer }),
        );
      });

      expect(reorderShowcases).not.toHaveBeenCalled();
      expect(showcaseLabels(container)).toStrictEqual([
        "Summer",
        "Vienna",
        "New showcase",
      ]);
      // Nothing was asked of the server, so nothing is reported.
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(container.querySelector(".toast")).toBeNull();
    });
  });

  test("a newly created showcase appears as a normal draggable row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(showcaseAddButton());
      {
        const row = await screen.findByRole("link", { name: "Showcase" });

        expect(row.closest(".sidebar-row")).not.toBeNull();
        expect(row).not.toHaveClass("sidebar-link--pending");
      }
    });
  });
});
