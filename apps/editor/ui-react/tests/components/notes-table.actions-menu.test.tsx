import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import actionsMenuSupport from "./notes-table.actions-menu.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    NOTE_COUNT,
    ROW_ACTION_COUNT,
    ROW_HEIGHT,
    actionsButton,
    buildVirtualItems,
    currentHash,
    openMenu,
    renderTable,
    setupTest,
  } = actionsMenuSupport,
  ROW_ACTION_LABELS = [
    "Open",
    "Edit",
    "Copy details",
    "Insert note below",
    "Open source",
    "Move up",
    "Move down",
    "Delete",
  ],
  runNoInlineActions = async function runNoInlineActions(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");

    expect(
      screen.queryByRole("button", { name: "Copy AAAA" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Insert note before AAAA" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit AAAA" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete AAAA" }),
    ).not.toBeInTheDocument();
  },
  runRowActionOrder = async function runRowActionOrder(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "AAAA");

      expect(
        within(menu)
          .getAllByRole("menuitem")
          .map((item: LockedHTMLElement) => item.textContent),
      ).toStrictEqual(ROW_ACTION_LABELS);
    }

    expect(actionsButton("AAAA")).toHaveAttribute("aria-expanded", "true");
    // Opening the menu is not a row activation.
    expect(currentHash()).not.toContain("slideshow");
  },
  expectAllIconsHidden = function expectAllIconsHidden(
    icons: readonly (LockedElement | null)[],
  ): void {
    for (const icon of icons) {
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute("aria-hidden", "true");
    }
  },
  setupMenuUser = function setupMenuUser(): ReturnType<typeof userEvent.setup> {
    const user = userEvent.setup();
    renderTable();
    return user;
  },
  collectRowActionIcons = async function collectRowActionIcons(): Promise<{
    readonly iconGlyphs: ReadonlySet<string | undefined>;
    readonly icons: readonly (LockedElement | null)[];
  }> {
    const user = setupMenuUser(),
      menu = await openMenu(user, "AAAA"),
      icons = within(menu)
        .getAllByRole("menuitem")
        .map((item: LockedHTMLElement) =>
          item.querySelector("svg.row-actions-menu-icon"),
        ),
      iconGlyphs = new Set(
        icons.map((icon: LockedElement | null) => icon?.outerHTML),
      );
    return { iconGlyphs, icons };
  },
  runActionIcons = async function runActionIcons(): Promise<void> {
    const { iconGlyphs, icons } = await collectRowActionIcons();

    expect(icons).toHaveLength(ROW_ACTION_COUNT);

    expectAllIconsHidden(icons);

    // Each action gets its own glyph rather than a repeated placeholder.
    expect(iconGlyphs.size).toBe(ROW_ACTION_COUNT);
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

describe("row actions menu button attrs", () => {
  test("each row exposes one actions button with menu attributes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("AAAA");

      expect(
        screen.getAllByRole("button", { name: /^Actions for / }),
      ).toHaveLength(NOTE_COUNT);
      expect(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      ).toHaveAttribute("aria-haspopup", "menu");
      expect(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      ).toHaveAttribute("aria-expanded", "false");
    });
  });
});

describe("row actions menu no inline actions", () => {
  test("rows avoid inline action buttons", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNoInlineActions);
  });
});

describe("row actions menu item order", () => {
  test("lists the row actions in order and marks the button expanded", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRowActionOrder);
  });
});

describe("row actions menu icons", () => {
  test("pairs each action with a decorative icon", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runActionIcons);
  });
});
