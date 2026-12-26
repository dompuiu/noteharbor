import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import actionsMenuSupport from "./notes-table.actions-menu.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    ROW_HEIGHT,
    actionsButton,
    buildVirtualItems,
    clickMenuItem,
    currentHash,
    expectEndHomeMenuFocus,
    expectFirstMenuItemsFocus,
    expectNoOpenSourceForRow,
    expectOpenSourceForUrlRow,
    openMenu,
    openMenuViaKeyboard,
    renderTable,
    requireElement,
    setupTest,
  } = actionsMenuSupport,
  confirmDeleteDialog = async function confirmDeleteDialog(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByRole("heading", { name: "Delete CCCC?" }),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  runDeleteConfirmation =
    async function runDeleteConfirmation(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await clickMenuItem(user, "CCCC", "Delete");

      await confirmDeleteDialog(user);

      await waitFor(() => {
        expect(screen.queryByText("CCCC")).not.toBeInTheDocument();
      });
    },
  runEscapeReturnsFocus =
    async function runEscapeReturnsFocus(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "AAAA");

        expect(
          within(menu).getByRole("menuitem", { name: "Open" }),
        ).toHaveFocus();
      }

      await user.keyboard("{Escape}");

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(actionsButton("AAAA")).toHaveFocus();
      expect(actionsButton("AAAA")).toHaveAttribute("aria-expanded", "false");
    },
  runFocusBackKeepsOpen =
    async function runFocusBackKeepsOpen(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "AAAA");

        fireEvent.focusOut(menu, { relatedTarget: actionsButton("AAAA") });

        expect(screen.getByRole("menu", { name: "Actions for AAAA" })).toBe(
          menu,
        );
      }

      expect(actionsButton("AAAA")).toHaveAttribute("aria-expanded", "true");
    },
  runArrowKeysActivate = async function runArrowKeysActivate(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    {
      const menu = await openMenuViaKeyboard(user, "BBBB"),
        items = within(menu).getAllByRole("menuitem");

      await expectFirstMenuItemsFocus(user, items);
      await expectEndHomeMenuFocus(user, items);

      await user.keyboard("{Enter}");

      await expect(
        screen.findByLabelText("Denomination"),
      ).resolves.toBeInTheDocument();
    }
  },
  expectActionsMenuFocus = async function expectActionsMenuFocus(
    denomination: string,
  ): Promise<void> {
    const menu = await screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });

    expect(within(menu).getByRole("menuitem", { name: "Open" })).toHaveFocus();
  },
  runOOpensFocusedMenu = async function runOOpensFocusedMenu(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    requireElement(
      screen.getByText("BBBB").closest<HTMLElement>("tr"),
      "BBBB row",
    ).focus();
    await user.keyboard("o");

    await expectActionsMenuFocus("BBBB");

    expect(currentHash()).not.toContain("slideshow");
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

describe("row actions keyboard delete", () => {
  test("delete still asks for confirmation before removing the note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeleteConfirmation);
  });
});

describe("row actions keyboard open source", () => {
  test("open source is offered only when the note has a URL", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      await expectOpenSourceForUrlRow(user);
      await user.keyboard("{Escape}");
      await expectNoOpenSourceForRow(user);
    });
  });
});

describe("row actions keyboard escape button", () => {
  test("escape closes the menu and returns focus to the actions button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEscapeReturnsFocus);
  });
});

describe("row actions keyboard escape on button", () => {
  test("escape on the actions button closes an open menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openMenu(user, "AAAA");

      // Moving focus back to the button keeps the menu open (see the next
      // Test); Escape there must close it, as it does for the other two menus.
      actionsButton("AAAA").focus();
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(actionsButton("AAAA")).toHaveFocus();
      expect(actionsButton("AAAA")).toHaveAttribute("aria-expanded", "false");
    });
  });
});

describe("row actions keyboard focus return", () => {
  test("focus moving from the menu back to its button leaves the menu open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFocusBackKeepsOpen);
  });
});

describe("row actions keyboard arrow keys", () => {
  test("arrow keys move between menu items and Enter activates one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runArrowKeysActivate);
  });
});

describe("row actions keyboard o shortcut", () => {
  test("the actions button announces its o shortcut", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("AAAA");

      expect(actionsButton("AAAA")).toHaveAttribute("aria-keyshortcuts", "o");
    });
  });
});

describe("row actions keyboard o opens menu", () => {
  test("o opens the focused row's actions menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOOpensFocusedMenu);
  });
});
