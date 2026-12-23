import { MemoryRouter, useLocation } from "react-router-dom";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { makeCollection, makeNote } = fixturesModule,
  { deleteNote, getNote, getNotes, getTags } = apiModule;

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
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

const ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  NOTE_COUNT = 3,
  ROW_ACTION_COUNT = 8,
  REVEAL_SCROLL_LEFT = 800,
  SCROLLBAR_CLEARANCE = 32,
  REVEALED_SCROLL_LEFT = REVEAL_SCROLL_LEFT + SCROLLBAR_CLEARANCE,
  POSITION_LABELS: Record<string, string> = {
    after: "After a note...",
  },
  note = function note(
    id: number,
    denomination: string,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id, ...overrides });
  },
  requireElement = function requireElement<T>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  notesState: { database: DomainTypes.Note[] } = { database: [] },
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
    notesState.database = [
      note(1, "AAAA", {
        catalog_number: "Fr. 1",
        url: "https://example.test/aaaa",
      }),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesState.database.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id: number) => {
      await Promise.resolve();
      const returnValue = {
        note: requireElement(
          notesState.database.find((entry) => entry.id === id),
          `note ${id}`,
        ),
      };
      return returnValue;
    });
    vi.mocked(deleteNote).mockImplementation(async (id: number) => {
      await Promise.resolve();
      const removed = requireElement(
        notesState.database.find((entry) => entry.id === id),
        `note ${id}`,
      );

      notesState.database = notesState.database.filter(
        (entry) => entry.id !== id,
      );
      return { note: removed };
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <LocationProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("route-hash").textContent;
  },
  actionsButton = function actionsButton(denomination: string): HTMLElement {
    return screen.getByRole("button", {
      name: `Actions for ${denomination}`,
    });
  },
  openMenu = async function openMenu(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(actionsButton(denomination));
    return screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });
  },
  expectCreateAfter = function expectCreateAfter(denomination: string): void {
    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toHaveValue(POSITION_LABELS.after);
    expect(
      document.querySelector(".position-picker-item.is-selected"),
    ).toHaveTextContent(denomination);
  },
  clickMenuItem = async function clickMenuItem(
    user: UserEvent,
    denomination: string,
    itemName: string,
  ): Promise<void> {
    const menu = await openMenu(user, denomination);
    await user.click(within(menu).getByRole("menuitem", { name: itemName }));
  },
  openMenuViaKeyboard = async function openMenuViaKeyboard(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    actionsButton(denomination).focus();
    await user.keyboard("{Enter}");
    return screen.findByRole("menu", {
      name: `Actions for ${denomination}`,
    });
  },
  focusRowAndPressO = async function focusRowAndPressO(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    requireElement(
      screen.getByText(denomination).closest<HTMLElement>("tr"),
      `${denomination} row`,
    ).focus();
    await user.keyboard("o");
  },
  expectOpenSourceForUrlRow = async function expectOpenSourceForUrlRow(
    user: UserEvent,
  ): Promise<void> {
    const withUrl = await openMenu(user, "AAAA"),
      source = within(withUrl).getByRole("menuitem", { name: "Open source" });

    expect(source).toHaveAttribute("href", "https://example.test/aaaa");
    expect(source).toHaveAttribute("target", "_blank");
  },
  expectNoOpenSourceForRow = async function expectNoOpenSourceForRow(
    user: UserEvent,
  ): Promise<void> {
    const withoutUrl = await openMenu(user, "BBBB");

    expect(
      within(withoutUrl).queryByRole("menuitem", { name: "Open source" }),
    ).not.toBeInTheDocument();
  },
  expectFirstMenuItemsFocus = async function expectFirstMenuItemsFocus(
    user: UserEvent,
    items: readonly LockedHTMLElement[],
  ): Promise<void> {
    expect(items[0]).toHaveFocus();

    await user.keyboard("{ArrowDown}");

    expect(items[1]).toHaveFocus();

    await user.keyboard("{ArrowUp}");

    expect(items[0]).toHaveFocus();
  },
  expectEndHomeMenuFocus = async function expectEndHomeMenuFocus(
    user: UserEvent,
    items: readonly LockedHTMLElement[],
  ): Promise<void> {
    await user.keyboard("{End}");

    expect(items.at(-1)).toHaveFocus();

    await user.keyboard("{Home}");

    expect(items[0]).toHaveFocus();

    await user.keyboard("{ArrowDown}");

    expect(items[1]).toHaveFocus();
  },
  widthConstrainedRevealFixture = function widthConstrainedRevealFixture(): {
    scroller: HTMLElement;
  } {
    const button = actionsButton("BBBB"),
      scroller = requireElement(
        button.closest<HTMLElement>(".table-scroll-x"),
        "table scroller",
      ),
      scrollerBox = {
        bottom: 600,
        height: 600,
        left: 0,
        right: 400,
        top: 0,
        width: 400,
        x: 0,
        y: 0,
      };
    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 400,
      },
      scrollWidth: {
        configurable: true,
        value: 1200,
      },
    });
    scroller.getBoundingClientRect = function getBoundingClientRect(): DOMRect {
      return {
        ...scrollerBox,
        toJSON: () => ({}),
      };
    };
    button.getBoundingClientRect = (): DOMRect => {
      const returnValue: DOMRect = {
        ...scrollerBox,
        left: 370,
        right: 400,
        toJSON: () => ({}),
        width: 30,
        x: 370,
      };
      return returnValue;
    };
    button.scrollIntoView = vi.fn(() => {
      scroller.scrollLeft = REVEAL_SCROLL_LEFT;
    });
    return { scroller };
  },
  scrollingRevealScroller = function scrollingRevealScroller(): HTMLElement {
    const button = actionsButton("BBBB"),
      scroller = requireElement(
        button.closest<HTMLElement>(".table-scroll-x"),
        "table scroller",
      );
    button.scrollIntoView = vi.fn(() => {
      scroller.scrollLeft = 120;
    });
    return scroller;
  },
  expectRevealScrollKeepsMenuOpen =
    async function expectRevealScrollKeepsMenuOpen(
      scroller: LockedHTMLElement,
    ): Promise<void> {
      const menu = await screen.findByRole("menu", {
        name: "Actions for BBBB",
      });
      act(() => {
        scroller.dispatchEvent(new Event("scroll"));
      });

      expect(screen.getByRole("menu", { name: "Actions for BBBB" })).toBe(menu);
      expect(
        within(menu).getByRole("menuitem", { name: "Open" }),
      ).toHaveFocus();

      act(() => {
        scroller.dispatchEvent(new Event("scroll"));
      });
      await waitFor(() => {
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      });
    },
  expectArrowMovesFocusToRow = async function expectArrowMovesFocusToRow(
    user: UserEvent,
    key: string,
    denomination: string,
  ): Promise<void> {
    actionsButton("BBBB").focus();
    await user.keyboard(key);

    expect(
      requireElement(screen.getByText(denomination).closest("tr"), "row"),
    ).toHaveFocus();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  },
  registerRowMenuActions1 = function registerRowMenuActions1(): void {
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

    test("the Open action opens the note slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        {
          const menu = await openMenu(user, "AAAA");

          await user.click(
            within(menu).getByRole("menuitem", { name: "Open" }),
          );
        }

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1");
        });
      });
    });

    test("the Edit action opens the note editor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        {
          const menu = await openMenu(user, "BBBB");

          await user.click(
            within(menu).getByRole("menuitem", { name: "Edit" }),
          );
        }

        await expect(
          screen.findByLabelText("Denomination"),
        ).resolves.toBeInTheDocument();
        expect(currentHash()).toContain("edit/2");
      });
    });

    test("the Copy details action copies the note's fields", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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

        expect(writeText.mock.calls[0][0].split("\t")).toStrictEqual([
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
        ]);
      });
    });

    test("insert note below positions the new note after this one", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });

    test("insert note below on the last row inserts after it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });
  },
  registerRowMenuActions2 = function registerRowMenuActions2(): void {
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
  },
  registerRowMenuActions3 = function registerRowMenuActions3(): void {
    test("o brings the actions button into view before opening its menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });

    test("clicking the actions button also brings it into view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });

    test("the reveal leaves space between the button and the table's edge", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });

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

    test("o reopens the menu after Escape returns focus to the actions button", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });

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

    test("clicking outside or scrolling the table closes the menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
      });
    });
  };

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
  registerRowMenuActions1();
  registerRowMenuActions2();
  registerRowMenuActions3();
});
