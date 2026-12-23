import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

var { openSub, renderAt, setupTest } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  { getShowcaseTree } = apiModule;

// The read-only presentation tests drive the real shell (sidebar + routes) with
// The web API mocked. The other screens are stubbed so the assertions land on
// The browse canvas, not on their unrelated data loads.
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
      deleteShowcase: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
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
  (): {
    default: ({
      noteId,
      selectedCollectionId,
      onCancel,
      onSaveSuccess,
    }: {
      readonly noteId?: number;
      readonly selectedCollectionId?: number;
      readonly onCancel?: () => void;
      readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
    }) => JSX.Element;
  } => {
    const returnValue = {
      default: ({
        noteId,
        selectedCollectionId,
        onCancel,
        onSaveSuccess,
      }: {
        readonly noteId?: number;
        readonly selectedCollectionId?: number;
        readonly onCancel?: () => void;
        readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
      }): JSX.Element => {
        const returnValue = (
          <div data-collection-id={selectedCollectionId} data-note-id={noteId}>
            Note editor screen
            <button type="button" onClick={onCancel}>
              Close
            </button>
            <button
              type="button"
              onClick={() => onSaveSuccess?.({ intent: "return", note: {} })}
            >
              Save and return
            </button>
          </div>
        );
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("browsing a showcase read-only", () => {
  test("lands on expanded Categories with their contents inline", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      // One view keeps empty categories visible so they can be filled.
      expect(
        screen.getByRole("heading", { name: "Vienna" }),
      ).toBeInTheDocument();
      // A category always shows its contents: the child grouping and note are
      // Visible without opening anything.
      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "1917 · 1 leu" }),
      ).toBeInTheDocument();
    });
  });

  test("a Category shows its direct children in manual order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const noteCard = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        }),
        groupingCard = screen.getByRole("button", {
          name: "Open grouping Sub",
        }),
        section = screen.getByRole("region", { name: "Category Summer" }),
        cards = within(section).getAllByRole("button");

      expect(cards.indexOf(noteCard)).toBeLessThan(cards.indexOf(groupingCard));
    });
  });

  test("opening a Grouping shows its direct children", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSub();

      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("an empty showcase shows its message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByText("This showcase is empty."),
      ).resolves.toBeInTheDocument();
    });
  });

  test("an empty category stays visible so it can be filled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Vienna" }),
      ).resolves.toBeInTheDocument();

      const section = screen.getByRole("region", { name: "Category Vienna" });

      expect(
        within(section).getByRole("button", {
          name: "Add a note or placeholder",
        }),
      ).toBeInTheDocument();
    });
  });
});
