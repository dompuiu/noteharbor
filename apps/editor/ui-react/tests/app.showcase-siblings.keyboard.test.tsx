import { act, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";

const { updateNode } = apiModule,
  { CURRENT_NOTE_NODE_ID, setupTest } = siblingSupport,
  {
    expectSelectedSiblingWalk,
    openTray,
    pressKeyAndExpectFocus,
    selectFirstSiblingAndFocusReplace,
    waitForFirstSiblingFocus,
  } = siblingTraySupport;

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
      duplicateNode: vi.fn(),
      getAllNotes: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getNoteSiblings: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
      replaceCatalogEntryWithNote: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
      updateNote: vi.fn(),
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

describe("the compare tray", () => {
  describe("keyboard selection in the compare tray", () => {
    test("opens with focus on the first available sibling", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray } = await openTray();

        await waitForFirstSiblingFocus(tray);
      });
    });

    test("arrows walk the available siblings, skip in-showcase cards, and reach the pinned note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          owned = within(tray).getByRole("button", {
            name: "Select Pick 23b · 1919 · 2 lei",
          }),
          seen = within(tray).getByRole("button", {
            name: "Select Pick 25d · 1921 · 10 lei",
          }),
          currentPhoto = within(tray).getByRole("button", {
            name: "View images of the current note",
          });

        await waitFor(() => {
          expect(owned).toHaveFocus();
        });

        // The in-showcase sibling sits between these two and is not a stop.
        await pressKeyAndExpectFocus(user, "{ArrowRight}", seen);
        await pressKeyAndExpectFocus(user, "{j}", seen);
        await pressKeyAndExpectFocus(user, "{ArrowLeft}", owned);
        // Left from the first sibling reaches the pinned Note for comparison.
        await pressKeyAndExpectFocus(user, "{k}", currentPhoto);
        await pressKeyAndExpectFocus(user, "{End}", seen);
        await pressKeyAndExpectFocus(user, "{Home}", currentPhoto);
      });
    });

    test("arrows enter the filmstrip from the footer at the walking end", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          cancel = within(tray).getByRole("button", { name: "Cancel" }),
          currentPhoto = within(tray).getByRole("button", {
            name: "View images of the current note",
          }),
          last = within(tray).getByRole("button", {
            name: "Select Pick 25d · 1921 · 10 lei",
          });

        await waitForFirstSiblingFocus(tray);

        act(() => {
          cancel.focus();
        });
        await user.keyboard("{ArrowLeft}");

        expect(last).toHaveFocus();

        act(() => {
          cancel.focus();
        });
        await user.keyboard("{ArrowDown}");

        expect(currentPhoto).toHaveFocus();
      });
    });

    test("enter selects the focused sibling, then Replace note commits it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          replace = await selectFirstSiblingAndFocusReplace(tray, user);

        // Arrows from the footer return to the selected card without losing the
        // Pick, then keep walking from there.
        await user.keyboard("{ArrowRight}");
        await expectSelectedSiblingWalk(tray, user);
        await user.keyboard("{Enter}");

        expect(replace).toBeEnabled();

        await waitFor(() => {
          expect(replace).toHaveFocus();
        });
        await user.keyboard("{Enter}");

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
            note_id: 201,
          });
        });
      });
    });

    test("space selects the focused sibling too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          replace = within(tray).getByRole("button", { name: "Replace note" });

        await waitForFirstSiblingFocus(tray);

        await user.keyboard(" ");

        expect(replace).toBeEnabled();

        await waitFor(() => {
          expect(replace).toHaveFocus();
        });
      });
    });
  });
});
