import { act, screen } from "@testing-library/react";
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
    renderSidebar,
    reorderCollections,
    requireElement,
    setupTest,
  } = sidebarSupport,
  { dragEvent, makeDataTransfer } = sidebarDomSupport;

describe("sidebar collection reordering", () => {
  describe("collection drag lifecycle", () => {
    test("the pointer leaving the rail does not end a drag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );
        // The dock holds the open layout for the whole gesture, so the drop
        // Targets and grips never vanish under the pointer.
        expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();

        // Dispatched natively — it does not bubble, so only a real dock exit
        // Delivers it, with the true outside target attached.
        act(() => {
          requireElement(
            container.querySelector(".sidebar-dock"),
          ).dispatchEvent(
            new MouseEvent("mouseleave", { relatedTarget: document.body }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );
        expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();
      });
    });

    test("blur does not end a drag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        // Focus moves out to the page, as a click on the table would do.
        act(() => {
          screen.getByTestId("page-anchor").focus();
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );
        expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();
      });
    });

    test("escape ends an active drag but keeps the rail usable", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          true,
        );

        await user.keyboard("{Escape}");

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          false,
        );
        expect(container.querySelector(".sidebar-dock--open")).toBeNull();
        // A drag with no keyboard cursor must not eject focus onto the page.
        expect(document.activeElement).not.toBe(
          screen.getByTestId("page-anchor"),
        );
        expect(reorderCollections).not.toHaveBeenCalled();
      });
    });

    test("a click outside the rail ends an active drag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
          defaultRow = requireElement(
            screen
              .getByRole("link", { name: "Default" })
              .closest(".sidebar-row"),
          );

        act(() => {
          defaultRow.dispatchEvent(
            dragEvent("dragstart", { dataTransfer: makeDataTransfer() }),
          );
        });

        act(() => {
          document.body.dispatchEvent(
            new Event("pointerdown", { bubbles: true }),
          );
        });

        expect(defaultRow.classList.contains("sidebar-row--dragging")).toBe(
          false,
        );
        expect(container.querySelector(".sidebar-dock--open")).toBeNull();
      });
    });
  });
});
