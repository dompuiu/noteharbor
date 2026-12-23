import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import runWithSetupModule from "./support/run-with-setup";
import showcaseKeyboardInteractions from "./app.showcase-keyboard.interactions";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";
import userEvent from "@testing-library/user-event";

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

const { SHOWCASE_ROUTES, renderAt, setupTest } = showcaseKeyboardSupport,
  { firstContentCards, openSummerAddDialog } = showcaseKeyboardInteractions;

describe("keyboard add and menus", () => {
  test("a opens the merged add dialog after the focused card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const sub = await screen.findByRole("button", {
        name: "Open grouping Sub",
      });

      act(() => {
        sub.focus();
      });
      fireEvent.keyDown(document.body, { key: "a" });

      {
        const dialog = await screen.findByRole("dialog", {
          name: "Add to “Summer”",
        });

        expect(dialog).toHaveTextContent("after the chosen item");
      }
    });
  });

  test("an open dialog disables the card shortcuts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note } = await firstContentCards();
      await openSummerAddDialog(note);

      fireEvent.keyDown(document.body, { key: "ArrowDown" });

      // Focus stayed in the dialog; the grid did not move.
      expect(note).not.toHaveFocus();
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });

  test("/ focuses the picker's filter field inside the add dialog", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });

      const summer = screen.getByRole("region", { name: "Category Summer" });
      await userEvent.click(
        within(summer).getByRole("button", {
          name: "Add a note or placeholder",
        }),
      );
      {
        const dialog = await screen.findByRole("dialog", {
            name: "Add to “Summer”",
          }),
          done = within(dialog).getByRole("button", {
            name: "Close add dialog",
          });
        act(() => {
          done.focus();
        });

        fireEvent.keyDown(done, { key: "/" });

        expect(
          within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
        ).toHaveFocus();
      }
    });
  });

  test("the item menu opens by keyboard and returns focus to its trigger", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const trigger = await screen.findByRole("button", {
        name: "Actions for Sub",
      });

      act(() => {
        trigger.focus();
      });
      await userEvent.keyboard("{Enter}");
      {
        const menu = await screen.findByRole("menu", {
          name: "Actions for Sub",
        });

        expect(within(menu).getAllByRole("menuitem").length).toBeGreaterThan(0);
      }

      await userEvent.keyboard("{Escape}");

      expect(trigger).toHaveFocus();
    });
  });
});
