import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import actionsMenuSupport from "./notes-table.actions-menu.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
  ROW_HEIGHT,
  actionsButton,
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
  test("delete still asks for confirmation before removing the note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await clickMenuItem(user, "CCCC", "Delete");

      {
        const dialog = await screen.findByRole("dialog");

        expect(
          within(dialog).getByRole("heading", { name: "Delete CCCC?" }),
        ).toBeInTheDocument();

        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(screen.queryByText("CCCC")).not.toBeInTheDocument();
      });
    });
  });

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

  test("escape closes the menu and returns focus to the actions button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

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

  test("focus moving from the menu back to its button leaves the menu open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("arrow keys move between menu items and Enter activates one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("the actions button announces its o shortcut", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("AAAA");

      expect(actionsButton("AAAA")).toHaveAttribute("aria-keyshortcuts", "o");
    });
  });

  test("o opens the focused row's actions menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      requireElement(
        screen.getByText("BBBB").closest<HTMLElement>("tr"),
        "BBBB row",
      ).focus();
      await user.keyboard("o");

      {
        const menu = await screen.findByRole("menu", {
          name: "Actions for BBBB",
        });

        expect(
          within(menu).getByRole("menuitem", { name: "Open" }),
        ).toHaveFocus();
      }

      expect(currentHash()).not.toContain("slideshow");
    });
  });
});
