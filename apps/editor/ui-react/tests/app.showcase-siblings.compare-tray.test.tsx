import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";
import userEvent from "@testing-library/user-event";

const { getNoteSiblings, updateNode } = apiModule,
  { CURRENT_NOTE_NODE_ID, IN_SHOWCASE_SIBLING, setupTest } = siblingSupport,
  { chip, expectSiblingErrorRetryFlow, openShowcase, openTray } =
    siblingTraySupport;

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
  test("replaces in place with the selected sibling and undoes it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray, user } = await openTray();

      await user.click(
        within(tray).getByRole("button", {
          name: "Select Pick 23b · 1919 · 2 lei",
        }),
      );
      await user.click(
        within(tray).getByRole("button", { name: "Replace note" }),
      );

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
          note_id: 201,
        });
      });

      await expect(
        screen.findByRole("button", { name: "Pick 23b · 1919 · 2 lei" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByText(
          "Replaced Pick 22a · 1917 · 1 leu with Pick 23b · 1919 · 2 lei.",
        ),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Undo" }));

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
          note_id: 101,
        });
      });
    });
  });

  test("browse all notes closes the tray and opens the existing picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray, user } = await openTray();

      await user.click(
        within(tray).getByRole("button", { name: "Browse all notes…" }),
      );

      expect(
        screen.queryByRole("dialog", { name: "Pick 22a · 1917 · 1 leu" }),
      ).not.toBeInTheDocument();
      await expect(
        screen.findByRole("heading", {
          name: "Replace “Pick 22a · 1917 · 1 leu” with a note",
        }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("the item menu keeps Replace with a note… and adds Siblings (3)…", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await openShowcase();

      await user.click(
        screen.getByRole("button", {
          name: "Actions for 1 leu Pick 22a 1917",
        }),
      );
      {
        const menu = screen.getByRole("menu", {
          name: "Actions for 1 leu Pick 22a 1917",
        });

        expect(
          within(menu).getByRole("menuitem", {
            name: "Replace with a note…",
          }),
        ).toBeInTheDocument();

        await user.click(
          within(menu).getByRole("menuitem", { name: "Siblings (3)…" }),
        );
      }

      await expect(
        screen.findByRole("dialog", { name: "Pick 22a · 1917 · 1 leu" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("shows an inline error and retries the sibling fetch", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNoteSiblings).mockRejectedValueOnce(
        new Error("Siblings are offline."),
      );
      await openShowcase();
      const user = userEvent.setup();

      await user.click(chip());
      await expectSiblingErrorRetryFlow(user);

      expect(getNoteSiblings).toHaveBeenCalledTimes(2);
    });
  });

  test("all siblings already in the showcase leaves focus on the tray", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNoteSiblings).mockResolvedValue([IN_SHOWCASE_SIBLING]);

      const { tray } = await openTray();

      await waitFor(() => {
        expect(
          within(tray).getByRole("button", {
            name: "Pick 24c · 1920 · 5 lei is in this showcase",
          }),
        ).toBeDisabled();
      });

      expect(tray).toHaveFocus();
    });
  });
});
