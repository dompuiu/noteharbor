import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { UserEvent } from "@testing-library/user-event";
import { NotesTable } from "./NotesTable";
import { makeCollection, makeNote } from "../test/fixtures";
import type { Note } from "../types/domain";

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  getTags: vi.fn(),
  reorderNotes: vi.fn(),
  updateNotesOwned: vi.fn(),
  updateNotesTags: vi.fn(),
}));

const ROW_HEIGHT = 43,
  CHAR_WIDTH_PX = 7,
  THIRD_NOTE_ID = 3,
  SELECTED_NOTE_COUNT = 3,
  collections = [
    makeCollection({ id: 1, name: "Test" }),
    makeCollection({ id: 2, name: "Other" }),
  ],
  note = function note(id: number, denomination: string, owned = false): Note {
    return makeNote({ id, display_order: id, denomination, owned });
  },
  renderTable = function renderTable() {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NotesTable
          collection={collections[0]}
          collectionId={1}
          collections={collections}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  selectRows = async function selectRows(
    user: UserEvent,
    denominations: string[],
  ): Promise<void> {
    await screen.findByText(denominations[0]);

    for (const denomination of denominations) {
      await user.click(
        screen.getByRole("checkbox", { name: `Select ${denomination}` }),
      );
    }
  },
  openOwnershipPanel = async function openOwnershipPanel(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(screen.getByRole("button", { name: "Ownership…" }));
    return screen.findByRole("dialog", { name: "Ownership" });
  },
  chooseOwnership = async function chooseOwnership(
    user: UserEvent,
    panel: HTMLElement,
    label: string,
    count: number,
  ): Promise<void> {
    await user.click(within(panel).getByRole("radio", { name: label }));
    await user.click(
      within(panel).getByRole("button", {
        name: `Apply to ${count} note${count === 1 ? "" : "s"}`,
      }),
    );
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

import { getNotes, updateNotesOwned } from "../lib/api";

let notesDb: Note[] = [];

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    font: "",
    measureText: (text: string) => ({ width: text.length * CHAR_WIDTH_PX }),
  } as unknown as CanvasRenderingContext2D);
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

  notesDb = [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")];

  vi.mocked(getNotes).mockImplementation(async () => ({ notes: [...notesDb] }));
  vi.mocked(updateNotesOwned).mockImplementation(
    async (collectionId: number, ids: number[], owned: boolean) => {
      notesDb = notesDb.map((entry) =>
        ids.includes(entry.id) ? { ...entry, owned } : entry,
      );

      return {
        notes: ids.flatMap((id) => notesDb.filter((entry) => entry.id === id)),
      };
    },
  );
});

describe("bulk ownership from the selection bar", () => {
  test("one Ownership… action opens a panel and writes only after Apply", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();

    await user.click(
      await screen.findByRole("checkbox", { name: "Select all visible rows" }),
    );

    {
      const bar = screen.getByRole("region", { name: "Selection actions" });

      expect(within(bar).getByText("3 selected")).toBeInTheDocument();
      // The pair of write-on-click buttons is gone: one panel stages the state.
      expect(
        within(bar).queryByRole("button", { name: "Mark owned" }),
      ).not.toBeInTheDocument();
      expect(
        within(bar).queryByRole("button", { name: "Mark unowned" }),
      ).not.toBeInTheDocument();

      {
        const ownershipButton = within(bar).getByRole("button", {
          name: "Ownership…",
        });

        expect(ownershipButton).toHaveAttribute("aria-haspopup", "dialog");
        expect(ownershipButton).toHaveAttribute("aria-expanded", "false");

        {
          const panel = await openOwnershipPanel(user);

          expect(ownershipButton).toHaveAttribute("aria-expanded", "true");
          expect(updateNotesOwned).not.toHaveBeenCalled();

          await chooseOwnership(user, panel, "Owned", SELECTED_NOTE_COUNT);
        }
      }
    }

    await waitFor(() => {
      expect(updateNotesOwned).toHaveBeenCalledWith(
        1,
        [1, 2, THIRD_NOTE_ID],
        true,
      );
    });

    expect(
      await screen.findByText("Marked 3 notes as owned"),
    ).toBeInTheDocument();
    expect(getNotes).toHaveBeenCalledTimes(2);
    expect(notesDb.every((entry) => entry.owned)).toBe(true);
    expect(
      screen.queryByRole("dialog", { name: "Ownership" }),
    ).not.toBeInTheDocument();
  });

  test("Unowned writes only the selected rows, in table order", async () => {
    expect.hasAssertions();

    notesDb = [
      note(1, "AAAA", true),
      note(2, "BBBB", true),
      note(THIRD_NOTE_ID, "CCCC", true),
    ];
    const user = userEvent.setup();
    renderTable();

    await selectRows(user, ["AAAA", "CCCC"]);

    {
      const panel = await openOwnershipPanel(user);

      expect(
        within(panel).getByText("2 of 2 currently owned"),
      ).toBeInTheDocument();

      await chooseOwnership(user, panel, "Unowned", 2);
    }

    await waitFor(() => {
      expect(updateNotesOwned).toHaveBeenCalledWith(
        1,
        [1, THIRD_NOTE_ID],
        false,
      );
    });

    expect(notesDb.map((entry) => entry.owned)).toEqual([false, true, false]);
  });

  test("Escape closes the panel without writing", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();

    await selectRows(user, ["AAAA"]);

    {
      const panel = await openOwnershipPanel(user);

      expect(within(panel).getByRole("radio", { name: "Owned" })).toHaveFocus();
    }

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Ownership" }),
    ).not.toBeInTheDocument();
    expect(updateNotesOwned).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Ownership…" })).toHaveFocus();
    });
  });

  test("a failed write keeps the panel and names the failure", async () => {
    expect.hasAssertions();

    vi.mocked(updateNotesOwned).mockRejectedValueOnce(
      new Error("Ownership could not be saved."),
    );
    const user = userEvent.setup();
    renderTable();

    await selectRows(user, ["AAAA"]);

    {
      const panel = await openOwnershipPanel(user);
      await chooseOwnership(user, panel, "Owned", 1);

      expect(
        await within(panel).findByText("Ownership could not be saved."),
      ).toBeInTheDocument();
    }

    expect(screen.getByRole("dialog", { name: "Ownership" })).toHaveFocus();
    expect(
      screen.getByRole("region", { name: "Selection actions" }),
    ).toBeInTheDocument();

    // The failed write keeps the panel dismissible: Escape still reaches it.
    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Ownership" }),
    ).not.toBeInTheDocument();
    expect(updateNotesOwned).toHaveBeenCalledTimes(1);
  });
});
