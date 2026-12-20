import { MemoryRouter, useLocation } from "react-router-dom";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { UserEvent } from "@testing-library/user-event";
import { NotesTable } from "./NotesTable";
import { makeCollection, makeNote } from "../test/fixtures";
import type { Note } from "../types/domain";

vi.mock("../lib/api", () => ({
  createNote: vi.fn(),
  deleteNote: vi.fn(),
  getNote: vi.fn(),
  getNotes: vi.fn(),
  getTags: vi.fn(),
  moveNote: vi.fn(),
  reorderNotes: vi.fn(),
  scrapePreview: vi.fn(),
  updateNote: vi.fn(),
}));

vi.mock("../lib/collections", () => ({
  useCollections: () => ({
    collections: [{ id: 1, is_default: 1, name: "Test" }],
  }),
}));

const ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  NOTE_COUNT = 3,
  ROW_ACTION_COUNT = 8,
  REVEAL_SCROLL_LEFT = 800,
  SCROLLBAR_CLEARANCE = 32,
  REVEALED_SCROLL_LEFT = REVEAL_SCROLL_LEFT + SCROLLBAR_CLEARANCE,
  POSITION_LABELS: Record<string, string> = {
    after: "After a note...",
    before: "Before a note...",
    end: "End of collection",
    keep: "Keep current position",
    start: "Start of collection",
  },
  note = function note(
    id: number,
    denomination: string,
    overrides: Partial<Note> = {},
  ): Note {
    return makeNote({ id, display_order: id, denomination, ...overrides });
  },
  requireElement = function requireElement<T>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (!element) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  LocationProbe = function LocationProbe() {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable() {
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
  currentHash = function currentHash() {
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
  expectCreateAfter = function expectCreateAfter(
    mode: string,
    denomination: string,
  ): void {
    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toHaveValue(POSITION_LABELS[mode]);
    expect(
      document.querySelector(".position-picker-item.is-selected"),
    ).toHaveTextContent(denomination);
  };

vi.mock("../lib/useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
        end: (index + 1) * ROW_HEIGHT,
      })),
    getTotalSize: () => count * ROW_HEIGHT,
    measureElement: () => {},
    scrollToIndex: () => {},
    scrollToOffset: () => {},
  }),
}));

import { deleteNote, getNote, getNotes, getTags } from "../lib/api";

let notesDb: Note[] = [];

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 1000,
    height: 600,
    top: 0,
    left: 0,
    right: 1000,
    bottom: 600,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  notesDb = [
    note(1, "AAAA", {
      catalog_number: "Fr. 1",
      url: "https://example.test/aaaa",
    }),
    note(2, "BBBB"),
    note(THIRD_NOTE_ID, "CCCC"),
  ];
  vi.mocked(getNotes).mockImplementation(async () => ({
    notes: notesDb.map((entry) => ({ ...entry })),
  }));
  vi.mocked(getNote).mockImplementation(async (id: number) => ({
    note: requireElement(
      notesDb.find((entry) => entry.id === id),
      `note ${id}`,
    ),
  }));
  vi.mocked(deleteNote).mockImplementation(async (id: number) => {
    const removed = requireElement(
      notesDb.find((entry) => entry.id === id),
      `note ${id}`,
    );

    notesDb = notesDb.filter((entry) => entry.id !== id);
    return { note: removed };
  });
  vi.mocked(getTags).mockResolvedValue({ tags: [] });
});

describe("Row actions menu", () => {
  test("each row exposes one actions button and no inline action buttons", async () => {
    expect.hasAssertions();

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

  test("lists the row actions in order and marks the button expanded", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "AAAA");

      expect(
        within(menu)
          .getAllByRole("menuitem")
          .map((item) => item.textContent),
      ).toEqual([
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

  test("pairs each action with a decorative icon", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "AAAA"),
        icons = within(menu)
          .getAllByRole("menuitem")
          .map((item) => item.querySelector("svg.row-actions-menu-icon"));

      expect(icons).toHaveLength(ROW_ACTION_COUNT);

      for (const icon of icons) {
        expect(icon).not.toBeNull();
        expect(icon).toHaveAttribute("aria-hidden", "true");
      }

      // Each action gets its own glyph rather than a repeated placeholder.
      expect(new Set(icons.map((icon) => icon?.innerHTML)).size).toBe(
        ROW_ACTION_COUNT,
      );
    }
  });

  test("Open opens the note slideshow", async () => {
    expect.hasAssertions();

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

  test("Edit opens the note editor", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "BBBB");

      await user.click(within(menu).getByRole("menuitem", { name: "Edit" }));
    }

    expect(await screen.findByLabelText("Denomination")).toBeInTheDocument();
    expect(currentHash()).toContain("edit/2");
  });

  test("Copy details copies the note's fields", async () => {
    expect.hasAssertions();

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

    expect(writeText.mock.calls[0][0].split("\t")).toEqual([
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

  test("Insert note below positions the new note after this one", async () => {
    expect.hasAssertions();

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
    expectCreateAfter("after", "AAAA");
  });

  test("Insert note below on the last row inserts after it", async () => {
    expect.hasAssertions();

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
    expectCreateAfter("after", "CCCC");
  });

  test("Delete still asks for confirmation before removing the note", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "CCCC");

      await user.click(within(menu).getByRole("menuitem", { name: "Delete" }));
    }

    {
      const dialog = await screen.findByRole("dialog");

      expect(
        within(dialog).getByRole("heading", { name: "Delete CCCC?" }),
      ).toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    }

    await waitFor(() => {
      expect(screen.queryByText("CCCC")).not.toBeInTheDocument();
    });
  });

  test("Open source is offered only when the note has a URL", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();

    {
      const withUrl = await openMenu(user, "AAAA"),
        source = within(withUrl).getByRole("menuitem", {
          name: "Open source",
        });

      expect(source).toHaveAttribute("href", "https://example.test/aaaa");
      expect(source).toHaveAttribute("target", "_blank");
    }

    await user.keyboard("{Escape}");

    {
      const withoutUrl = await openMenu(user, "BBBB");

      expect(
        within(withoutUrl).queryByRole("menuitem", { name: "Open source" }),
      ).not.toBeInTheDocument();
    }
  });

  test("Escape closes the menu and returns focus to the actions button", async () => {
    expect.hasAssertions();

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

  test("Escape on the actions button closes an open menu", async () => {
    expect.hasAssertions();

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

  test("focus moving from the menu back to its button leaves the menu open", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    {
      const menu = await openMenu(user, "AAAA");

      fireEvent.focusOut(menu, { relatedTarget: actionsButton("AAAA") });

      expect(screen.getByRole("menu", { name: "Actions for AAAA" })).toBe(menu);
    }

    expect(actionsButton("AAAA")).toHaveAttribute("aria-expanded", "true");
  });

  test("arrow keys move between menu items and Enter activates one", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    actionsButton("BBBB").focus();
    await user.keyboard("{Enter}");

    {
      const menu = await screen.findByRole("menu", {
          name: "Actions for BBBB",
        }),
        items = within(menu).getAllByRole("menuitem");

      expect(items[0]).toHaveFocus();

      await user.keyboard("{ArrowDown}");

      expect(items[1]).toHaveFocus();

      await user.keyboard("{ArrowUp}");

      expect(items[0]).toHaveFocus();

      await user.keyboard("{End}");

      expect(items.at(-1)).toHaveFocus();

      await user.keyboard("{Home}");

      expect(items[0]).toHaveFocus();

      await user.keyboard("{ArrowDown}");

      expect(items[1]).toHaveFocus();
    }

    await user.keyboard("{Enter}");

    expect(await screen.findByLabelText("Denomination")).toBeInTheDocument();
  });

  test("the actions button announces its o shortcut", async () => {
    expect.hasAssertions();

    renderTable();
    await screen.findByText("AAAA");

    expect(actionsButton("AAAA")).toHaveAttribute("aria-keyshortcuts", "o");
  });

  test("o opens the focused row's actions menu", async () => {
    expect.hasAssertions();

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

  test("o brings the actions button into view before opening its menu", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    {
      const button = actionsButton("BBBB"),
        reveal = vi.fn();
      // `jsdom` does not implement scrolling; hand the button its own spy so the
      // Test can prove the reveal targets this row's actions button.
      button.scrollIntoView = reveal;

      requireElement(
        screen.getByText("BBBB").closest<HTMLElement>("tr"),
        "BBBB row",
      ).focus();
      await user.keyboard("o");

      await screen.findByRole("menu", { name: "Actions for BBBB" });

      expect(reveal).toHaveBeenCalledTimes(1);
    }
  });

  test("clicking the actions button also brings it into view", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    {
      const button = actionsButton("AAAA"),
        reveal = vi.fn();
      button.scrollIntoView = reveal;

      await user.click(button);

      await screen.findByRole("menu", { name: "Actions for AAAA" });

      expect(reveal).toHaveBeenCalledTimes(1);
    }
  });

  test("the reveal leaves space between the button and the table's edge", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    {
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
      Object.defineProperty(scroller, "clientWidth", {
        configurable: true,
        value: 400,
      });
      Object.defineProperty(scroller, "scrollWidth", {
        configurable: true,
        value: 1200,
      });
      scroller.getBoundingClientRect = () =>
        ({ ...scrollerBox }) as unknown as DOMRect;
      // A minimal reveal leaves the button flush with the scrollport's edge.
      button.getBoundingClientRect = () =>
        ({
          ...scrollerBox,
          left: 370,
          right: 400,
          width: 30,
          x: 370,
        }) as unknown as DOMRect;
      button.scrollIntoView = vi.fn(() => {
        scroller.scrollLeft = REVEAL_SCROLL_LEFT;
      });

      requireElement(
        screen.getByText("BBBB").closest<HTMLElement>("tr"),
        "BBBB row",
      ).focus();
      await user.keyboard("o");
      await screen.findByRole("menu", { name: "Actions for BBBB" });

      // The extra 32px keeps the button clear of the floating scrollbar.
      expect(scroller.scrollLeft).toBe(REVEALED_SCROLL_LEFT);
    }
  });

  test("the reveal's own scroll does not close the menu it just opened", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    {
      const button = actionsButton("BBBB"),
        scroller = requireElement(
          button.closest<HTMLElement>(".table-scroll-x"),
          "table scroller",
        );
      // The button sits in the table's last, unpinned column: on a narrow
      // Window the reveal has to pan the table to reach it, and the browser
      // Dispatches that scroll after the reveal returns.
      button.scrollIntoView = vi.fn(() => {
        scroller.scrollLeft = 120;
      });

      requireElement(
        screen.getByText("BBBB").closest<HTMLElement>("tr"),
        "BBBB row",
      ).focus();
      await user.keyboard("o");

      {
        const menu = await screen.findByRole("menu", {
          name: "Actions for BBBB",
        });
        await act(async () => {
          scroller.dispatchEvent(new Event("scroll"));
        });

        expect(screen.getByRole("menu", { name: "Actions for BBBB" })).toBe(
          menu,
        );
        expect(
          within(menu).getByRole("menuitem", { name: "Open" }),
        ).toHaveFocus();
      }

      // The next scroll is the collector panning the table: the menu follows
      // The usual rule and closes.
      await act(async () => {
        scroller.dispatchEvent(new Event("scroll"));
      });
    }
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
  });

  test("o reopens the menu after Escape returns focus to the actions button", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    requireElement(
      screen.getByText("AAAA").closest<HTMLElement>("tr"),
      "AAAA row",
    ).focus();
    await user.keyboard("o");
    await screen.findByRole("menu", { name: "Actions for AAAA" });

    await user.keyboard("{Escape}");

    expect(actionsButton("AAAA")).toHaveFocus();

    await user.keyboard("o");

    expect(
      await screen.findByRole("menu", { name: "Actions for AAAA" }),
    ).toBeInTheDocument();
  });

  test("Enter on the actions button opens the menu instead of the slideshow", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    actionsButton("AAAA").focus();
    await user.keyboard("{Enter}");

    expect(
      await screen.findByRole("menu", { name: "Actions for AAAA" }),
    ).toBeInTheDocument();
    expect(currentHash()).not.toContain("slideshow");
  });

  test("arrow keys from the actions button move to the next or previous row", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();
    await screen.findByText("BBBB");

    actionsButton("BBBB").focus();
    await user.keyboard("{ArrowDown}");

    expect(
      requireElement(screen.getByText("CCCC").closest("tr"), "CCCC row"),
    ).toHaveFocus();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    actionsButton("BBBB").focus();
    await user.keyboard("{ArrowUp}");

    expect(
      requireElement(screen.getByText("AAAA").closest("tr"), "AAAA row"),
    ).toHaveFocus();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  test("clicking outside or scrolling the table closes the menu", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();

    await openMenu(user, "AAAA");
    await user.click(document.body);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await openMenu(user, "AAAA");
    window.dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
  });
});
