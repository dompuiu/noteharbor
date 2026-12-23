import { act, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import reorderSupport from "./app.showcase-reorder.support";
import runWithSetupModule from "./support/run-with-setup";

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      createCatalogEntry: vi.fn(),
      createCategory: vi.fn(),
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      createShowcaseNode: vi.fn(),
      deleteCategory: vi.fn(),
      deleteCollection: vi.fn(),
      deleteNode: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      replaceCatalogEntryWithNote: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../src/components/notes-table", (): { default: () => JSX.Element } => {
  const returnValue = {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  };
  return returnValue;
});

vi.mock(
  "../src/components/collection-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Collection screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/import-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Import and export screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/note-edit-form",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Note editor screen</div>,
    };
    return returnValue;
  },
);

const {
    CATEGORY_NODE_ID,
    REORDERED_CHILD_IDS,
    SHOWCASE_ROUTES,
    canvasOrder,
    cellFor,
    dragEvent,
    makeTestDataTransfer,
    openSummer,
    renderAt,
    setupTest,
  } = reorderSupport,
  { reorderNodes } = apiModule;

describe("showcase child reordering", () => {
  test("dragging a grouping past its notes persists the order immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();

      const source = cellFor("Open grouping Sub"),
        target = cellFor("1990 · 5"),
        dataTransfer = makeTestDataTransfer();

      act(() => {
        source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("dragover", { clientX: 5, clientY: 0, dataTransfer }),
        );
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("drop", { clientX: 5, clientY: 0, dataTransfer }),
        );
      });

      await waitFor(() => {
        expect(reorderNodes).toHaveBeenCalledWith(
          1,
          CATEGORY_NODE_ID,
          REORDERED_CHILD_IDS,
        );
      });

      expect(canvasOrder()).toStrictEqual([
        "2020 · 1",
        "1990 · 5",
        "Open grouping Sub",
      ]);
    });
  });

  test("a drag that lands a card back where it started persists nothing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();

      const source = cellFor("Open grouping Sub"),
        target = cellFor("2020 · 1"),
        dataTransfer = makeTestDataTransfer();

      act(() => {
        source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("dragover", { clientX: -5, clientY: 0, dataTransfer }),
        );
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("drop", { clientX: -5, clientY: 0, dataTransfer }),
        );
      });

      expect(reorderNodes).not.toHaveBeenCalled();
      expect(canvasOrder()).toStrictEqual([
        "Open grouping Sub",
        "2020 · 1",
        "1990 · 5",
      ]);
    });
  });
});
