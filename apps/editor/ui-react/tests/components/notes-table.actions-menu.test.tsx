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
  currentHash,
  openMenu,
  renderTable,
  setupTest,
} = actionsMenuSupport;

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

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => {
        collections: { id: number; is_default: number; name: string }[];
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; is_default: number; name: string }[];
        } => {
          const returnValue = {
            collections: [{ id: 1, is_default: 1, name: "Test" }],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: () => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: () => void;
        scrollToOffset: () => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
            const returnValue = Array.from({ length: count }, (_, index) => {
              const returnValue = {
                end: (index + 1) * ROW_HEIGHT,
                index,
                key: index,
                size: ROW_HEIGHT,
                start: index * ROW_HEIGHT,
              };
              return returnValue;
            });
            return returnValue;
          },
          measureElement: (): void => {},
          scrollToIndex: (): void => {},
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("row actions menu", () => {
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

  test("rows avoid inline action buttons", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("lists the row actions in order and marks the button expanded", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "AAAA");

        expect(
          within(menu)
            .getAllByRole("menuitem")
            .map((item: LockedHTMLElement) => item.textContent),
        ).toStrictEqual([
          "Open",
          "Edit",
          "Copy details",
          "Insert note below",
          "Open source",
          "Move up",
          "Move down",
          "Delete",
        ]);
      }

      expect(actionsButton("AAAA")).toHaveAttribute("aria-expanded", "true");
      // Opening the menu is not a row activation.
      expect(currentHash()).not.toContain("slideshow");
    });
  });

  test("pairs each action with a decorative icon", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "AAAA"),
          icons = within(menu)
            .getAllByRole("menuitem")
            .map((item: LockedHTMLElement) =>
              item.querySelector("svg.row-actions-menu-icon"),
            ),
          iconGlyphs = new Set(
            icons.map((icon: LockedElement | null) => icon?.outerHTML),
          );

        expect(icons).toHaveLength(ROW_ACTION_COUNT);

        for (const icon of icons) {
          expect(icon).not.toBeNull();
          expect(icon).toHaveAttribute("aria-hidden", "true");
        }

        // Each action gets its own glyph rather than a repeated placeholder.
        expect(iconGlyphs.size).toBe(ROW_ACTION_COUNT);
      }
    });
  });
});
