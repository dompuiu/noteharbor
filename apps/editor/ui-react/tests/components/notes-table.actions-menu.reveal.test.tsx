import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import actionsMenuRevealSupport from "./notes-table.actions-menu.reveal-support";
import actionsMenuSupport from "./notes-table.actions-menu.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    REVEALED_SCROLL_LEFT,
    ROW_HEIGHT,
    actionsButton,
    buildVirtualItems,
    currentHash,
    expectArrowMovesFocusToRow,
    focusRowAndPressO,
    openMenu,
    renderTable,
    setupTest,
  } = actionsMenuSupport,
  {
    expectRevealScrollKeepsMenuOpen,
    scrollingRevealScroller,
    widthConstrainedRevealFixture,
  } = actionsMenuRevealSupport,
  runORevealsButton = async function runORevealsButton(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    {
      const button = actionsButton("BBBB"),
        reveal = vi.fn<() => void>();
      // `jsdom` does not implement scrolling; hand the button its own spy so the
      // Test can prove the reveal targets this row's actions button.
      button.scrollIntoView = reveal;

      await focusRowAndPressO(user, "BBBB");

      await screen.findByRole("menu", { name: "Actions for BBBB" });

      expect(reveal).toHaveBeenCalledTimes(1);
    }
  },
  runClickRevealsButton =
    async function runClickRevealsButton(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      {
        const button = actionsButton("AAAA"),
          reveal = vi.fn<() => void>();
        button.scrollIntoView = reveal;

        await user.click(button);

        await screen.findByRole("menu", { name: "Actions for AAAA" });

        expect(reveal).toHaveBeenCalledTimes(1);
      }
    },
  runRevealLeavesSpace = async function runRevealLeavesSpace(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    {
      const { scroller } = widthConstrainedRevealFixture();

      await focusRowAndPressO(user, "BBBB");
      await screen.findByRole("menu", { name: "Actions for BBBB" });

      // The extra 32px keeps the button clear of the floating scrollbar.
      expect(scroller.scrollLeft).toBe(REVEALED_SCROLL_LEFT);
    }
  },
  runOReopensAfterEscape =
    async function runOReopensAfterEscape(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await focusRowAndPressO(user, "AAAA");
      await screen.findByRole("menu", { name: "Actions for AAAA" });

      await user.keyboard("{Escape}");

      expect(actionsButton("AAAA")).toHaveFocus();

      await user.keyboard("o");

      await expect(
        screen.findByRole("menu", { name: "Actions for AAAA" }),
      ).resolves.toBeInTheDocument();
    },
  runOutsideOrScrollCloses =
    async function runOutsideOrScrollCloses(): Promise<void> {
      const user = userEvent.setup();
      renderTable();

      await openMenu(user, "AAAA");
      await user.click(document.body);

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();

      await openMenu(user, "AAAA");
      dispatchEvent(new Event("scroll"));
      await waitFor(() => {
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      });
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

describe("row actions reveal o", () => {
  test("o brings the actions button into view before opening its menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runORevealsButton);
  });
});

describe("row actions reveal click", () => {
  test("clicking the actions button also brings it into view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runClickRevealsButton);
  });
});

describe("row actions reveal spacing", () => {
  test("the reveal leaves space between the button and the table's edge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRevealLeavesSpace);
  });
});

describe("row actions reveal own scroll", () => {
  test("the reveal's own scroll does not close the menu it just opened", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      {
        const scroller = scrollingRevealScroller();

        await focusRowAndPressO(user, "BBBB");
        await expectRevealScrollKeepsMenuOpen(scroller);
      }
    });
  });
});

describe("row actions reveal reopen", () => {
  test("o reopens the menu after Escape returns focus to the actions button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOReopensAfterEscape);
  });
});

describe("row actions reveal enter", () => {
  test("enter on the actions button opens the menu instead of the slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      actionsButton("AAAA").focus();
      await user.keyboard("{Enter}");

      await expect(
        screen.findByRole("menu", { name: "Actions for AAAA" }),
      ).resolves.toBeInTheDocument();
      expect(currentHash()).not.toContain("slideshow");
    });
  });
});

describe("row actions reveal arrow", () => {
  test("arrow keys from the actions button move to the next or previous row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      await expectArrowMovesFocusToRow(user, "{ArrowDown}", "CCCC");
      await expectArrowMovesFocusToRow(user, "{ArrowUp}", "AAAA");
    });
  });
});

describe("row actions reveal outside scroll", () => {
  test("clicking outside or scrolling the table closes the menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOutsideOrScrollCloses);
  });
});
