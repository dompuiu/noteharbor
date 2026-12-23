import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import reorderSupport from "./app.showcase-reorder.support";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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
  REORDERABLE_CARD_COUNT,
  SHOWCASE_ROUTES,
  expectTabbingAvoidsDragHandle,
  openSummer,
  renderAt,
  setupTest,
} = reorderSupport;

describe("showcase child reordering", () => {
  test("every card sits in a draggable cell with an actions menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();

      const cells = document.querySelectorAll(
        ".showcase-screen .showcase-reorder-cell",
      );

      expect(cells).toHaveLength(REORDERABLE_CARD_COUNT);

      for (const cell of cells) {
        expect(cell).toHaveAttribute("draggable", "true");
      }

      expect(
        screen.getByRole("button", { name: "Actions for Sub" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Actions for 1 2020" }),
      ).toBeInTheDocument();
    });
  });

  test("tabbing through the canvas never lands on the drag grip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();
      await expectTabbingAvoidsDragHandle(user);
    });
  });
});
