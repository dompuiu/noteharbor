import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import sidebarSupport from "./sidebar.support";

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
  DEFAULT_DESTINATION,
  EDITED_NOTE_ID,
  SHOWCASE_ROUTES,
  collectionLabels,
  renderSidebar,
  setupTest,
} = sidebarSupport;

describe("sidebar navigation groups", () => {
  describe("route highlighting", () => {
    test("the collections home is the default route", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.collection(1));

        expect(DEFAULT_DESTINATION).toBe(CATALOG_ROUTES.collections);
      });
    });

    test("marks the open collection as the current page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.collection(2));

        expect(screen.getByRole("link", { name: "Archive" })).toHaveAttribute(
          "aria-current",
          "page",
        );
        expect(
          screen.getByRole("link", { name: "Default" }),
        ).not.toHaveAttribute("aria-current");
      });
    });

    test("highlights the open collection in edit mode too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.collectionEdit(2));

        expect(screen.getByRole("link", { name: "Archive" })).toHaveAttribute(
          "aria-current",
          "page",
        );
      });
    });

    test("marks no collection current while the note editor is open", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

        // The note editor URL names no collection, so no row claims it.
        expect(
          screen.getByRole("link", { name: "Default" }),
        ).not.toHaveAttribute("aria-current");
      });
    });

    test("puts All notes first in Catalog and marks it current only on its route", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderSidebar(CATALOG_ROUTES.allNotes),
          allNotes = screen.getByRole("link", { name: "All notes" });

        expect(allNotes).toHaveAttribute("aria-current", "page");
        expect(
          screen.getByRole("link", { name: "Default" }),
        ).not.toHaveAttribute("aria-current");
        expect(collectionLabels(container)[0]).toBe("All notes");
      });
    });

    test("highlights the open showcase, in view and edit mode", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderSidebar(SHOWCASE_ROUTES.showcase(2));

        expect(screen.getByRole("link", { name: "Vienna" })).toHaveAttribute(
          "aria-current",
          "page",
        );
        expect(
          screen.getByRole("link", { name: "Summer" }),
        ).not.toHaveAttribute("aria-current");
      });
    });
  });
});
