import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import runWithSetupModule from "./support/run-with-setup";
import showcaseKeyboardInteractions from "./app.showcase-keyboard.interactions";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";

// The keyboard tests drive the real shell (sidebar + routes) with the web API
// Mocked. A showcase is one editable view now, so the shortcuts only move focus,
// Open cards, and open the same merged Add dialog a click would.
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
      getAllNotes: vi.fn(),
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

const { SHOWCASE_ROUTES, PAGE_DOWN_CARD_INDEX, renderAt, setupTest } =
    showcaseKeyboardSupport,
  { firstContentCards, setupManyNotesView } = showcaseKeyboardInteractions;

describe("moving card focus", () => {
  test("the arrow keys walk the cards in grid order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note, sub } = await firstContentCards();

      fireEvent.keyDown(document.body, { key: "ArrowDown" });

      expect(note).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "ArrowDown" });

      expect(sub).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "ArrowUp" });

      expect(note).toHaveFocus();
    });
  });

  test("h/j/k/l move the focus like the arrow keys", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note, sub } = await firstContentCards();

      fireEvent.keyDown(document.body, { key: "j" });

      expect(note).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "l" });

      expect(sub).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "k" });

      expect(note).toHaveFocus();
    });
  });

  test("the Home and End keys focus the first card and the last add tile", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note } = await firstContentCards();

      fireEvent.keyDown(document.body, { key: "End" });

      expect(
        screen.getByRole("button", { name: "New category" }),
      ).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "Home" });

      expect(note).toHaveFocus();
    });
  });

  test("page down and page up move by a screen of rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const cards = await setupManyNotesView();
      act(() => {
        cards[0].focus();
      });

      fireEvent.keyDown(document.body, { key: "PageDown" });

      expect(cards[PAGE_DOWN_CARD_INDEX]).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "PageUp" });

      expect(cards[0]).toHaveFocus();
    });
  });
});
