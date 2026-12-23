import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";

const { getNoteSiblings } = apiModule,
  {
    CURRENT,
    CURRENT_NOTE_ID,
    CURRENT_NOTE_NODE_ID,
    IN_SHOWCASE_SIBLING_NODE_ID,
    OTHER_NOTE_ID,
    OWNED_SIBLING,
    SEEN_SIBLING,
    categoryNode,
    note,
    noteNode,
    setupTest,
    siblingTree,
  } = siblingSupport,
  { cardButton, chip, openShowcase, openTray } = siblingTraySupport;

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

describe("the sibling chip", () => {
  test("reads 3 siblings and sits outside the card's primary button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase();

      expect(chip()).toHaveTextContent("3 siblings");
      expect(cardButton()).not.toContainElement(chip());
    });
  });

  test("reads 1 sibling in the singular", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase(siblingTree(1));

      expect(
        screen.getByRole("button", { name: /^Show 1 sibling note/ }),
      ).toHaveTextContent("1 sibling");
    });
  });

  test("is absent when the count is zero or missing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const currentNoteNode = noteNode(CURRENT_NOTE_NODE_ID, CURRENT, {
          siblingCount: 0,
        }),
        otherNoteNode = noteNode(
          IN_SHOWCASE_SIBLING_NODE_ID,
          note(OTHER_NOTE_ID),
          {
            position: 2,
          },
        );

      await openShowcase([categoryNode([currentNoteNode, otherNoteNode])]);

      expect(
        screen.queryByRole("button", { name: /sibling notes? with the same/ }),
      ).not.toBeInTheDocument();
    });
  });
});

describe("the compare tray", () => {
  test("opens from the chip with the current note and fresh siblings", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray();

      expect(getNoteSiblings).toHaveBeenCalledWith(CURRENT_NOTE_ID);
      expect(
        within(tray).getByText(
          "3 siblings · 2 available · 1 already in this showcase",
        ),
      ).toBeInTheDocument();
      expect(within(tray).getAllByText("Alpha").length).toBeGreaterThan(0);
      expect(within(tray).getByText("A.1")).toBeInTheDocument();
      expect(within(tray).getByText("66 EPQ PMG")).toBeInTheDocument();
    });
  });

  test("lists the current note and the available sibling choices", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray();

      expect(within(tray).getByText("Current note")).toBeInTheDocument();
      expect(
        within(tray).getByRole("button", {
          name: "Select Pick 23b · 1919 · 2 lei",
        }),
      ).toBeInTheDocument();
      expect(
        within(tray).getByRole("button", {
          name: "Select Pick 25d · 1921 · 10 lei",
        }),
      ).toBeInTheDocument();
    });
  });

  test("the header count comes from the fetched list, not the tree", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNoteSiblings).mockResolvedValue([
        OWNED_SIBLING,
        SEEN_SIBLING,
      ]);

      const { tray } = await openTray();

      expect(
        within(tray).getByText("2 siblings · 2 available"),
      ).toBeInTheDocument();
    });
  });

  test("marks a sibling already in this showcase and disables it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray(),
        here = within(tray).getByRole("button", {
          name: "Pick 24c · 1920 · 5 lei is in this showcase",
        });

      expect(here).toBeDisabled();
      expect(here).toHaveTextContent("In this showcase");
    });
  });
});
