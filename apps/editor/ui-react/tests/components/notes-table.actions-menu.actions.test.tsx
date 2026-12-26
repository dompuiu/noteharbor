import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import actionsMenuSupport from "./notes-table.actions-menu.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    ROW_HEIGHT,
    buildVirtualItems,
    currentHash,
    expectCreateAfter,
    openMenu,
    renderTable,
    setupTest,
  } = actionsMenuSupport,
  COPIED_FIELDS = [
    "AAAA",
    "",
    "Fr. 1",
    "",
    "",
    "",
    "",
    "https://example.test/aaaa",
    "",
    "",
  ],
  runCopyDetails = async function runCopyDetails(): Promise<void> {
    const user = userEvent.setup(),
      writeText = vi.spyOn(navigator.clipboard, "writeText");
    renderTable();
    {
      const menu = await openMenu(user, "AAAA");

      await user.click(
        within(menu).getByRole("menuitem", { name: "Copy details" }),
      );
    }

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });

    expect(writeText.mock.calls[0][0].split("\t")).toStrictEqual(COPIED_FIELDS);
  },
  runInsertBelow = async function runInsertBelow(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "AAAA");

      await user.click(
        within(menu).getByRole("menuitem", { name: "Insert note below" }),
      );
    }

    await waitFor(() => {
      expect(currentHash()).toContain("after=1");
    });
    expectCreateAfter("AAAA");
  },
  runInsertAfterLast = async function runInsertAfterLast(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "CCCC");

      await user.click(
        within(menu).getByRole("menuitem", { name: "Insert note below" }),
      );
    }

    await waitFor(() => {
      expect(currentHash()).toContain("after=3");
    });
    expectCreateAfter("CCCC");
  };

interface CollectionMock {
  readonly collections: readonly {
    readonly id: number;
    readonly is_default: number;
    readonly name: string;
  }[];
}

interface CollectionModule {
  readonly default: {
    readonly useCollections: () => CollectionMock;
  };
}

interface VirtualItemMock {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

interface VirtualizerMock {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => VirtualItemMock[];
  readonly measureElement: () => void;
  readonly scrollToIndex: () => void;
  readonly scrollToOffset: () => void;
}

interface VirtualizerModule {
  readonly default: (input: { readonly count: number }) => VirtualizerMock;
}

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/collections", (): CollectionModule => {
  const returnValue = {
    default: {
      useCollections: (): CollectionMock => {
        const value = {
          collections: [{ id: 1, is_default: 1, name: "Test" }],
        };
        return value;
      },
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", (): VirtualizerModule => {
  const returnValue = {
    default: ({ count }: { readonly count: number }): VirtualizerMock => {
      const value = {
        getTotalSize: (): number => count * ROW_HEIGHT,
        getVirtualItems: (): VirtualItemMock[] => {
          const items = buildVirtualItems(count, ROW_HEIGHT);
          return items;
        },
        measureElement: (): void => undefined,
        scrollToIndex: (): void => undefined,
        scrollToOffset: (): void => undefined,
      };
      return value;
    },
  };
  return returnValue;
});

describe("row actions menu open action", () => {
  test("the Open action opens the note slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "AAAA");

        await user.click(within(menu).getByRole("menuitem", { name: "Open" }));
      }

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
      });
    });
  });
});

describe("row actions menu edit action", () => {
  test("the Edit action opens the note editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "BBBB");

        await user.click(within(menu).getByRole("menuitem", { name: "Edit" }));
      }

      await expect(
        screen.findByLabelText("Denomination"),
      ).resolves.toBeInTheDocument();
      expect(currentHash()).toContain("edit/2");
    });
  });
});

describe("row actions menu copy details", () => {
  test("the Copy details action copies the note's fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCopyDetails);
  });
});

describe("row actions menu insert below", () => {
  test("insert note below positions the new note after this one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runInsertBelow);
  });
});

describe("row actions menu insert after last", () => {
  test("insert note below on the last row inserts after it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runInsertAfterLast);
  });
});
