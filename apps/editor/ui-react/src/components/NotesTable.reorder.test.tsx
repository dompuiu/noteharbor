import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { makeCollection, makeNote } from "../test/fixtures";
import { MemoryRouter } from "react-router-dom";
import type { MockInstance } from "vitest";
import type { Note } from "../types/domain";
import type { NotesPayload } from "../types/api";
import { NotesTable } from "./NotesTable";
import { chooseFilterField } from "../test/filterBar";
import userEvent from "@testing-library/user-event";

let getBoundingClientRectSpy: MockInstance<(this: HTMLElement) => DOMRect>;

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  reorderNotes: vi.fn(),
}));

const ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  FIFTH_NOTE_ID = 5,
  SHELL_TOP = 100,
  SCROLLER_TOP = 148,
  TABLE_BOTTOM = 700,
  INITIAL_SCROLL_TOP = 100,
  DRAG_IMAGE_OFFSET = 24,
  note = function note(id: number, denomination: string): Note {
    return makeNote({ denomination, display_order: id, id });
  },
  sampleNotes = function sampleNotes(): Note[] {
    return [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")];
  },
  sampleFiveNotes = function sampleFiveNotes(): Note[] {
    return [
      ...sampleNotes(),
      note(FOURTH_NOTE_ID, "DDDD"),
      note(FIFTH_NOTE_ID, "EEEE"),
    ];
  },
  dragEvent = function dragEvent(
    type: string,
    props: Record<string, unknown>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, props);
    return event;
  },
  makeDataTransfer = function makeDataTransfer() {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn(),
      setDragImage: vi.fn(),
    };
  },
  bounds = function bounds(top: number, bottom: number): DOMRect {
    return {
      bottom,
      height: bottom - top,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top,
      width: 1000,
      x: 0,
      y: top,
    };
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  requireNote = function requireNote(
    byId: Map<number, Note>,
    id: number,
  ): Note {
    const found = byId.get(id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  nextResolver = function nextResolver(resolvers: (() => void)[]): () => void {
    const resolver = resolvers.shift();
    if (!resolver) {
      throw new Error("No queued resolver");
    }
    return resolver;
  },
  reorderedPayload = function reorderedPayload(
    byId: Map<number, Note>,
    ids: number[],
  ): NotesPayload {
    return {
      notes: ids.map((id, index) => ({
        ...requireNote(byId, id),
        display_order: index + 1,
      })),
    };
  },
  renderTable = function renderTable() {
    return render(
      <MemoryRouter>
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
  rowsInOrder = function rowsInOrder(
    container: HTMLElement,
  ): HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        "tbody tr.table-row-link",
      ),
    ];
  },
  rowFor = function rowFor(
    container: HTMLElement,
    denomination: string,
  ): HTMLTableRowElement {
    const row = rowsInOrder(container).find((candidate) =>
      candidate.textContent.includes(denomination),
    );
    if (!row) {
      throw new Error(`Missing row for ${denomination}`);
    }
    return row;
  },
  rowDenominations = function rowDenominations(
    container: HTMLElement,
  ): string[] {
    return rowsInOrder(container).map(
      (row) => /[A-E]{4}/.exec(row.textContent)?.[0] ?? "",
    );
  },
  focusRow = async function focusRow(
    container: HTMLElement,
    denomination: string,
  ): Promise<HTMLTableRowElement> {
    const row = rowFor(container, denomination);

    expect(row).not.toBeNull();

    await act(async () => {
      row.focus();
    });
    return row;
  },
  // The server echoes the reordered notes back in these tests, so the rows stay
  // Mounted and focus can follow the moved row.
  echoReorderedNotes = function echoReorderedNotes(
    notes: Note[],
    { failOnCall = 0 }: { failOnCall?: number } = {},
  ) {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let call = 0;

    vi.mocked(reorderNotes).mockImplementation((ids) => {
      call += 1;

      if (call === failOnCall) {
        return Promise.reject(new Error("Order could not be saved"));
      }

      return Promise.resolve(reorderedPayload(byId, ids));
    });
  };

vi.mock("../lib/useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * ROW_HEIGHT,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        end: (index + 1) * ROW_HEIGHT,
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
      })),
    measureElement: () => {},
    scrollToIndex: () => {},
    scrollToOffset: () => {},
  }),
}));

import { deleteNote, getNotes, reorderNotes } from "../lib/api";

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  getBoundingClientRectSpy = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue({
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
  vi.mocked(getNotes).mockResolvedValue({
    notes: sampleNotes(),
  });
  vi.mocked(reorderNotes).mockResolvedValue({ notes: [] });
});

describe("NotesTable row reordering", () => {
  test("tabbing from a row skips the pointer-only drag handle", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByLabelText("Reorder AAAA");
    {
      const row = rowFor(container, "AAAA");
      act(() => row.focus());
    }
    await user.tab();

    // The handle sits first in the row, so Tab must step over it straight to
    // The selection checkbox; keyboard focus never lands on a control the
    // Keys cannot operate.
    expect(screen.getByLabelText("Select AAAA")).toHaveFocus();
  });

  test("hovering the gap between rows keeps the drop placeholder steady", async () => {
    expect.hasAssertions();

    const { container } = renderTable(),
      handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC");

    expect(targetRow).not.toBeNull();

    {
      const dataTransfer = makeDataTransfer();

      await act(async () => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });

      // Hover the lower half of the target row: the placeholder should be
      // Inserted into the gap right below it.
      await act(async () => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });

      {
        const placeholder = requireElement(
          container.querySelector(".table-drop-placeholder-row"),
        );

        expect(placeholder).not.toBeNull();

        // The placeholder now sits under the pointer. Leaving the row for the
        // Placeholder must NOT clear the target, otherwise the placeholder
        // Unmounts and remounts in a loop (the flicker this fixes).
        await act(async () => {
          targetRow.dispatchEvent(
            dragEvent("dragleave", {
              clientY: 400,
              dataTransfer,
              relatedTarget: placeholder,
            }),
          );
        });

        expect(
          container.querySelector(".table-drop-placeholder-row"),
        ).not.toBeNull();

        // Releasing over the placeholder still commits the reorder.
        await act(async () => {
          placeholder.dispatchEvent(
            dragEvent("drop", { clientY: 400, dataTransfer }),
          );
        });
      }
    }

    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith([2, THIRD_NOTE_ID, 1], 1);
    });
  });

  test("a drag over the filter rail leaves the rows where they are", async () => {
    expect.hasAssertions();

    const { container } = renderTable(),
      handle = await screen.findByLabelText("Reorder AAAA"),
      shell = requireElement(container.querySelector(".table-shell")),
      scroller = requireElement(container.querySelector(".table-scroll-x"));

    // The rail is 48px tall, so the scrollport starts that far below the
    // Card's top edge. This is the geometry that used to make the rail a
    // Scroll hot zone.
    getBoundingClientRectSpy.mockImplementation(function mockedRect(
      this: HTMLElement,
    ) {
      if (this === shell) {
        return bounds(SHELL_TOP, TABLE_BOTTOM);
      }
      if (this === scroller) {
        return bounds(SCROLLER_TOP, TABLE_BOTTOM);
      }
      return bounds(0, ROW_HEIGHT);
    });

    scroller.scrollTop = INITIAL_SCROLL_TOP;
    {
      const dataTransfer = makeDataTransfer();

      await act(async () => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });

      // The pointer is in the rail's band: inside the old top hot zone but
      // Above the rows, so nothing should move.
      await act(async () => {
        shell.dispatchEvent(
          dragEvent("dragover", { clientY: 120, dataTransfer }),
        );
      });

      expect(scroller.scrollTop).toBe(INITIAL_SCROLL_TOP);

      // A drag just inside the scrollport's own top edge still scrolls.
      await act(async () => {
        shell.dispatchEvent(
          dragEvent("dragover", { clientY: 160, dataTransfer }),
        );
      });

      expect(scroller.scrollTop).toBeLessThan(INITIAL_SCROLL_TOP);

      // Cancel the drag so the preview clone does not outlive the test.
      await act(async () => {
        handle.dispatchEvent(dragEvent("dragend", { dataTransfer }));
      });
    }
  });

  test("a failed reorder restores the old order and says why", async () => {
    expect.hasAssertions();

    vi.mocked(reorderNotes).mockRejectedValue(
      new Error("Order could not be saved"),
    );
    const { container } = renderTable(),
      handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC");

    expect(targetRow).not.toBeNull();

    {
      const dataTransfer = makeDataTransfer();

      await act(async () => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      await act(async () => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });
      await act(async () => {
        targetRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });
    }

    await waitFor(() => {
      expect(screen.getByText("Order could not be saved")).toBeInTheDocument();
    });

    // The optimistic order is rolled back, so the collector never keeps a
    // Position the server rejected.
    {
      const rows = [
        ...container.querySelectorAll("tbody tr.table-row-link"),
      ].map((row) => row.textContent);

      expect(rows[0]).toContain("AAAA");
      expect(rows[1]).toContain("BBBB");
      expect(rows[2]).toContain("CCCC");
    }
  });

  test("the drag grip names both ways to reorder", async () => {
    expect.hasAssertions();

    renderTable();

    const handle = await screen.findByLabelText("Reorder AAAA");

    expect(handle).toHaveAttribute(
      "title",
      "Drag to reorder · Alt+Up/Down to move",
    );
  });

  test("the drag preview is a table wrapping the cloned row", async () => {
    expect.hasAssertions();

    renderTable();

    const handle = await screen.findByLabelText("Reorder AAAA"),
      dataTransfer = makeDataTransfer();

    await act(async () => {
      handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });

    {
      const preview = document.querySelector(".table-drag-preview");

      expect(preview?.tagName).toBe("TABLE");
      expect(preview?.getAttribute("aria-hidden")).toBe("true");
      expect(preview?.querySelector("colgroup")).not.toBeNull();
      expect(preview?.querySelectorAll("tbody tr")).toHaveLength(1);
      expect(preview?.textContent).toContain("AAAA");
      expect(dataTransfer.setDragImage).toHaveBeenCalledWith(
        preview,
        DRAG_IMAGE_OFFSET,
        DRAG_IMAGE_OFFSET,
      );
    }

    await act(async () => {
      handle.dispatchEvent(dragEvent("dragend", { dataTransfer }));
    });

    expect(document.querySelector(".table-drag-preview")).toBeNull();
  });

  test("a committed drag announces its landed position and offers undo", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      {
        const handle = await screen.findByLabelText("Reorder AAAA"),
          targetRow = rowFor(container, "CCCC"),
          dataTransfer = makeDataTransfer();

        await act(async () => {
          handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
        });
        await act(async () => {
          targetRow.dispatchEvent(
            dragEvent("dragover", { clientY: 400, dataTransfer }),
          );
        });
        await act(async () => {
          targetRow.dispatchEvent(
            dragEvent("drop", { clientY: 400, dataTransfer }),
          );
        });
      }

      await waitFor(() => {
        expect(container.querySelector(".table-announcer")).toHaveTextContent(
          "Moved to position 3 of 3",
        );
      });
      {
        const announcer = container.querySelector(".table-announcer");

        expect(announcer).toHaveAttribute("aria-live", "polite");
        expect(announcer).toHaveAttribute("aria-atomic", "true");
      }

      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 3",
      );

      await user.click(screen.getByRole("button", { name: "Undo" }));

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenLastCalledWith([1, 2, THIRD_NOTE_ID], 1);
      });

      expect(rowDenominations(container)).toEqual(["AAAA", "BBBB", "CCCC"]);
    }
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument();
    });
  });

  test("a committed keyboard move announces the same position and offers undo", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      await waitFor(() => {
        expect(container.querySelector(".table-announcer")).toHaveTextContent(
          "Moved to position 2 of 3",
        );
      });

      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );
    }

    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  });

  test("a second reorder replaces the one undo target", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith([2, 1, THIRD_NOTE_ID], 1);
      });
      await screen.findByRole("button", { name: "Undo" });

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenLastCalledWith([2, THIRD_NOTE_ID, 1], 1);
      });
      await waitFor(() => {
        expect(
          container.querySelector(".table-footer-status"),
        ).toHaveTextContent("Moved to position 3");
      });

      await user.click(screen.getByRole("button", { name: "Undo" }));

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenLastCalledWith([2, 1, THIRD_NOTE_ID], 1);
      });

      expect(rowDenominations(container)).toEqual(["BBBB", "AAAA", "CCCC"]);
    }
  });

  test("a failed save leaves the previous undo offer alone", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes, { failOnCall: 2 });
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await screen.findByRole("button", { name: "Undo" });

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      await waitFor(() => {
        expect(
          screen.getByText("Order could not be saved"),
        ).toBeInTheDocument();
      });
      // The rejected move rolled back to the order the previous undo belongs
      // To, so that offer is still the one the server can honour.
      await waitFor(() => {
        expect(rowDenominations(container)).toEqual(["BBBB", "AAAA", "CCCC"]);
      });

      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );
    }

    await user.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() => {
      expect(reorderNotes).toHaveBeenLastCalledWith([1, 2, THIRD_NOTE_ID], 1);
    });
  });

  test("changing the sort hides undo instead of saving an order it cannot show", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");
    }
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await screen.findByRole("button", { name: "Undo" });

    await user.click(screen.getByRole("button", { name: "Company" }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument();
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("a failed undo keeps the offer and restores the committed order", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes, { failOnCall: 2 });
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await screen.findByRole("button", { name: "Undo" });

      await user.click(screen.getByRole("button", { name: "Undo" }));

      await waitFor(() => {
        expect(
          screen.getByText("Order could not be saved"),
        ).toBeInTheDocument();
      });
      await waitFor(() => {
        expect(rowDenominations(container)).toEqual(["BBBB", "AAAA", "CCCC"]);
      });

      // The undo did not land, so the offer it came from is still valid.
      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );
    }

    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  });

  test("deleting a row withdraws the undo offer", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");
    }
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await screen.findByRole("button", { name: "Undo" });

    await user.click(screen.getByLabelText("Select CCCC"));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    {
      const dialog = await screen.findByRole("dialog");

      // The list that lands after the delete no longer has the committed ids.
      vi.mocked(getNotes).mockResolvedValue({
        notes: [note(2, "BBBB"), note(1, "AAAA")],
      });
      await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    }

    await waitFor(() => {
      expect(deleteNote).toHaveBeenCalledWith(THIRD_NOTE_ID, 1);
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument();
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("undo is not offered while an order save is in flight", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes(),
      byId = new Map(notes.map((item) => [item.id, item]));
    let saveCount = 0,
      resolveSecondSave: () => void = () => {
        throw new Error("second save was never started");
      };
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation((ids) => {
      saveCount += 1;
      const response = reorderedPayload(byId, ids);

      if (saveCount === 1) {
        return Promise.resolve(response);
      }

      return new Promise((resolve) => {
        resolveSecondSave = () => resolve(response);
      });
    });
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");
    }
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await screen.findByRole("button", { name: "Undo" });

    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledTimes(2);
    });

    expect(screen.getByText("Saving manual order...")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();

    await act(async () => {
      resolveSecondSave();
    });
    await screen.findByRole("button", { name: "Undo" });
  });

  test("dropping a row moves the keyboard cursor to its new place", async () => {
    expect.hasAssertions();

    // The server echoes the reordered notes back; the rows stay mounted.
    vi.mocked(reorderNotes).mockResolvedValue({
      notes: [note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC"), note(1, "AAAA")],
    });
    const { container } = renderTable(),
      handle = await screen.findByLabelText("Reorder AAAA"),
      targetRow = rowFor(container, "CCCC");

    expect(targetRow).not.toBeNull();

    {
      const dataTransfer = makeDataTransfer();

      // Real drags start with a mouse press on the handle, which must not
      // Select the row by itself — selection happens on drop below.
      await act(async () => {
        handle.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      await act(async () => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });

      await act(async () => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });

      await act(async () => {
        targetRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });
    }

    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith([2, THIRD_NOTE_ID, 1], 1);
    });

    {
      const movedRow = rowFor(container, "AAAA");
      await waitFor(() => {
        expect(movedRow).toHaveFocus();
      });

      expect(movedRow).toHaveClass("table-row-link--active");
    }
  });

  test("Alt+Down saves the new order and focus follows the moved row", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      {
        const firstRow = await focusRow(container, "AAAA");

        expect(firstRow).toHaveAttribute(
          "aria-keyshortcuts",
          "Alt+ArrowUp Alt+ArrowDown",
        );
      }

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(rowDenominations(container)).toEqual(["BBBB", "AAAA", "CCCC"]);
      expect(rowFor(container, "AAAA")).toHaveFocus();
      expect(rowFor(container, "AAAA")).toHaveClass("table-row-link--active");

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith([2, 1, THIRD_NOTE_ID], 1);
      });

      expect(reorderNotes).toHaveBeenCalledTimes(1);
      expect(rowFor(container, "AAAA")).toHaveFocus();
    }
  });

  test("Alt+Up saves the new order and keeps the cursor on the moved row", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("CCCC");
    await focusRow(container, "CCCC");

    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");

    expect(rowDenominations(container)).toEqual(["AAAA", "CCCC", "BBBB"]);
    expect(rowFor(container, "CCCC")).toHaveFocus();

    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith([1, THIRD_NOTE_ID, 2], 1);
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("a gapped selection refuses the keyboard move and announces why", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      // BBBB and DDDD have CCCC between them: no unambiguous whole-selection
      // Move, so the shortcut refuses instead of moving only one of them.
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select DDDD"));
      await focusRow(container, "BBBB");

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(rowDenominations(container)).toEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "DDDD",
        "EEEE",
      ]);
      expect(reorderNotes).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(container.querySelector(".table-announcer")).toHaveTextContent(
          "Select a continuous range to reorder",
        );
      });
    }
  });

  test("the run moves past a neighbour as one block", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select CCCC"));
      await focusRow(container, "CCCC");

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(rowDenominations(container)).toEqual([
        "AAAA",
        "DDDD",
        "BBBB",
        "CCCC",
        "EEEE",
      ]);
      expect(rowFor(container, "CCCC")).toHaveFocus();
    }
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(
        [1, FOURTH_NOTE_ID, 2, THIRD_NOTE_ID, FIFTH_NOTE_ID],
        1,
      );
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("a run at either edge is a no-op with no request", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await focusRow(container, "AAAA");
    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");

    await focusRow(container, "CCCC");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toEqual(["AAAA", "BBBB", "CCCC"]);
  });

  test("a filtered view refuses the move and announces why", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await chooseFilterField(user, "Denomination");
    await user.type(
      screen.getByRole("searchbox", { name: "Filter Denomination" }),
      "AAAA{Enter}",
    );
    await focusRow(container, "AAAA");

    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toEqual(["AAAA"]);

    await waitFor(() => {
      expect(container.querySelector(".table-announcer")).toHaveTextContent(
        "Clear filters to reorder",
      );
    });
  });

  test("a non-default sort refuses the move and announces the sort hint", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByRole("button", { name: "Company" }));
    await focusRow(container, "AAAA");

    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toEqual(["AAAA", "BBBB", "CCCC"]);

    await waitFor(() => {
      expect(container.querySelector(".table-announcer")).toHaveTextContent(
        "Sort by # ascending to reorder",
      );
    });
  });

  test("a failed keyboard save rolls the order back and says why", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    let rejectSave: (error: Error) => void = () => {
      throw new Error("save was never started");
    };
    vi.mocked(reorderNotes).mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectSave = reject;
        }),
    );
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      // The optimistic move lands at once...
      expect(rowDenominations(container)).toEqual(["BBBB", "AAAA", "CCCC"]);

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith([2, 1, THIRD_NOTE_ID], 1);
      });

      expect(rowDenominations(container)).toEqual(["BBBB", "AAAA", "CCCC"]);

      // ...and the rejection restores the order from before the move.
      await act(async () => {
        rejectSave(new Error("Order could not be saved"));
      });

      await waitFor(() => {
        expect(
          screen.getByText("Order could not be saved"),
        ).toBeInTheDocument();
      });

      expect(rowDenominations(container)).toEqual(["AAAA", "BBBB", "CCCC"]);
      expect(rowFor(container, "AAAA")).toHaveFocus();
    }
  });

  test("Shift+Up/Down still leaves the order alone", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("BBBB");
    await focusRow(container, "BBBB");

    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toEqual(["AAAA", "BBBB", "CCCC"]);
    expect(rowFor(container, "BBBB")).toHaveFocus();
  });

  test("the row menu hides the move items when the view cannot reorder", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByRole("button", { name: "Company" }));
    await user.click(screen.getByRole("button", { name: "Actions for AAAA" }));

    {
      const menu = await screen.findByRole("menu", {
        name: "Actions for AAAA",
      });

      expect(
        within(menu).queryByRole("menuitem", { name: "Move up" }),
      ).not.toBeInTheDocument();
      expect(
        within(menu).queryByRole("menuitem", { name: "Move down" }),
      ).not.toBeInTheDocument();
    }
  });

  test("the row menu disables the edge moves and moves only its row", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      );

      let menu = await screen.findByRole("menu", {
        name: "Actions for AAAA",
      });

      expect(
        within(menu).getByRole("menuitem", { name: "Move up" }),
      ).toBeDisabled();
      expect(
        within(menu).getByRole("menuitem", { name: "Move down" }),
      ).toBeEnabled();

      await user.keyboard("{Escape}");

      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select CCCC"));
      await user.click(
        screen.getByRole("button", { name: "Actions for CCCC" }),
      );

      menu = await screen.findByRole("menu", {
        name: "Actions for CCCC",
      });
      // The menu is row-scoped even with a multi-selection: no count, and only
      // CCCC moves.
      {
        const moveDown = within(menu).getByRole("menuitem", {
          name: "Move down",
        });

        await user.click(moveDown);
      }

      expect(rowDenominations(container)).toEqual([
        "AAAA",
        "BBBB",
        "DDDD",
        "CCCC",
        "EEEE",
      ]);
    }

    expect(screen.getByLabelText("Select BBBB")).toBeChecked();
    expect(screen.getByLabelText("Select CCCC")).toBeChecked();

    // Moving CCCC alone leaves the selection gapped, so the bulk bar now
    // Refuses both whole-selection moves.
    {
      const bar = screen.getByRole("region", { name: "Selection actions" });

      expect(
        within(bar).getByRole("button", { name: "Move 2 selected notes up" }),
      ).toHaveAttribute("aria-disabled", "true");
      expect(
        within(bar).getByRole("button", { name: "Move 2 selected notes down" }),
      ).toHaveAttribute("aria-disabled", "true");
    }

    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(
        [1, 2, FOURTH_NOTE_ID, THIRD_NOTE_ID, FIFTH_NOTE_ID],
        1,
      );
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("the menu on a row outside the selection moves that row alone", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select CCCC"));
      await user.click(
        screen.getByRole("button", { name: "Actions for EEEE" }),
      );

      {
        const menu = await screen.findByRole("menu", {
          name: "Actions for EEEE",
        });
        // EEEE is not in the selection, so the count-free label is the contract:
        // The menu acts on the row it was opened from, not the far-away run.
        await user.click(
          within(menu).getByRole("menuitem", { name: "Move up" }),
        );
      }

      expect(rowDenominations(container)).toEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "EEEE",
        "DDDD",
      ]);
    }
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(
        [1, 2, THIRD_NOTE_ID, FIFTH_NOTE_ID, FOURTH_NOTE_ID],
        1,
      );
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("the bulk bar moves a contiguous selection as one block", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select CCCC"));

      {
        const bar = screen.getByRole("region", { name: "Selection actions" }),
          moveDown = within(bar).getByRole("button", {
            name: "Move 2 selected notes down",
          });

        expect(moveDown).toBeEnabled();

        await user.click(moveDown);

        expect(rowDenominations(container)).toEqual([
          "AAAA",
          "DDDD",
          "BBBB",
          "CCCC",
          "EEEE",
        ]);
        expect(screen.getByLabelText("Select BBBB")).toBeChecked();
        expect(screen.getByLabelText("Select CCCC")).toBeChecked();
        expect(moveDown).toHaveFocus();
      }
    }
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(
        [1, FOURTH_NOTE_ID, 2, THIRD_NOTE_ID, FIFTH_NOTE_ID],
        1,
      );
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("the bulk move stays mounted and focused while the save is in flight", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes(),
      byId = new Map(notes.map((item) => [item.id, item]));
    let resolveSave: () => void = () => {
      throw new Error("save was never started");
    };
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation(
      (ids) =>
        new Promise((resolve) => {
          resolveSave = () => resolve(reorderedPayload(byId, ids));
        }),
    );
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select CCCC"));

      {
        const bar = screen.getByRole("region", { name: "Selection actions" }),
          moveDown = within(bar).getByRole("button", {
            name: "Move 2 selected notes down",
          });

        await user.click(moveDown);

        // The arrow keeps its node and its focus; it reports the save instead of
        // Vanishing or accepting a second press.
        await waitFor(() => {
          expect(moveDown).toHaveAttribute("aria-disabled", "true");
        });

        expect(moveDown).toHaveAttribute("title", "Saving manual order…");
        expect(moveDown).toHaveFocus();

        await act(async () => {
          resolveSave();
        });

        await waitFor(() => {
          expect(moveDown).not.toHaveAttribute("aria-disabled");
        });
      }

      expect(rowDenominations(container)).toEqual([
        "AAAA",
        "DDDD",
        "BBBB",
        "CCCC",
        "EEEE",
      ]);
    }
  });

  test("the bulk bar refuses a gapped selection", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select AAAA"));
      await user.click(screen.getByLabelText("Select CCCC"));

      {
        const bar = screen.getByRole("region", { name: "Selection actions" }),
          moveUp = within(bar).getByRole("button", {
            name: "Move 2 selected notes up",
          }),
          moveDown = within(bar).getByRole("button", {
            name: "Move 2 selected notes down",
          });

        expect(moveUp).toHaveAttribute("aria-disabled", "true");
        expect(moveDown).toHaveAttribute("aria-disabled", "true");
        expect(moveUp).toHaveAccessibleDescription(
          "Select a continuous range to reorder",
        );
        expect(moveUp).toHaveAttribute(
          "title",
          "Select a continuous range to reorder",
        );
      }

      expect(reorderNotes).not.toHaveBeenCalled();
      expect(rowDenominations(container)).toEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "DDDD",
        "EEEE",
      ]);
    }
  });

  test("the bulk bar disables the move that is already at the edge", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByLabelText("Select AAAA"));
    await user.click(screen.getByLabelText("Select BBBB"));

    {
      const bar = screen.getByRole("region", { name: "Selection actions" }),
        moveUp = within(bar).getByRole("button", {
          name: "Move 2 selected notes up",
        });

      expect(moveUp).toHaveAttribute("aria-disabled", "true");
      expect(moveUp).toHaveAttribute(
        "title",
        "The selection is already at the top",
      );
      expect(moveUp).toHaveAccessibleDescription(
        "The selection is already at the top",
      );
    }

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toEqual(["AAAA", "BBBB", "CCCC"]);
  });

  test("the bulk bar disables the move at the bottom edge", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select DDDD"));
      await user.click(screen.getByLabelText("Select EEEE"));

      {
        const bar = screen.getByRole("region", { name: "Selection actions" }),
          moveDown = within(bar).getByRole("button", {
            name: "Move 2 selected notes down",
          });

        expect(moveDown).toHaveAttribute("aria-disabled", "true");
        expect(moveDown).toHaveAccessibleDescription(
          "The selection is already at the bottom",
        );
      }

      expect(reorderNotes).not.toHaveBeenCalled();
      expect(rowDenominations(container)).toEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "DDDD",
        "EEEE",
      ]);
    }
  });

  test("the bulk bar hides its move buttons when the view cannot reorder", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByRole("button", { name: "Company" }));
    await user.click(screen.getByLabelText("Select AAAA"));

    {
      const bar = screen.getByRole("region", { name: "Selection actions" });

      expect(
        within(bar).queryByRole("button", { name: /^Move 1 selected note/ }),
      ).not.toBeInTheDocument();
    }
  });

  test("an open row menu keeps its keys instead of reordering the row", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByRole("button", { name: "Actions for AAAA" }));
    await screen.findByRole("menu", { name: "Actions for AAAA" });

    // Even with focus back on the trigger, the open panel owns the arrows.
    {
      const trigger = screen.getByRole("button", { name: "Actions for AAAA" });
      await act(async () => {
        trigger.focus();
      });
    }
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toEqual(["AAAA", "BBBB", "CCCC"]);
  });

  test("a burst of key presses saves once after the last move", async () => {
    expect.hasAssertions();

    const notes = sampleFiveNotes();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes);
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      {
        const row = await focusRow(container, "AAAA");

        // Fire the repeats synchronously, before the debounce window closes: one
        // Request must carry the whole burst.
        await act(async () => {
          fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
          fireEvent.keyDown(row, { altKey: true, key: "ArrowDown" });
        });
      }

      expect(rowDenominations(container)).toEqual([
        "BBBB",
        "CCCC",
        "AAAA",
        "DDDD",
        "EEEE",
      ]);
    }
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(
        [2, THIRD_NOTE_ID, 1, FOURTH_NOTE_ID, FIFTH_NOTE_ID],
        1,
      );
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  });

  test("a move queued behind an in-flight save still lands", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      notes = [
        note(1, "AAAA"),
        note(2, "BBBB"),
        note(THIRD_NOTE_ID, "CCCC"),
        note(FOURTH_NOTE_ID, "DDDD"),
      ],
      byId = new Map(notes.map((item) => [item.id, item])),
      resolvers: (() => void)[] = [];
    vi.mocked(getNotes).mockResolvedValue({ notes });
    vi.mocked(reorderNotes).mockImplementation(
      (ids) =>
        new Promise((resolve) => {
          resolvers.push(() => resolve(reorderedPayload(byId, ids)));
        }),
    );
    {
      const { container } = renderTable();

      await screen.findByText("AAAA");
      await focusRow(container, "AAAA");

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith(
          [2, 1, THIRD_NOTE_ID, FOURTH_NOTE_ID],
          1,
        );
      });
      // The first save is still open; this repeat queues behind it instead of
      // Being dropped by the save-in-flight gate.
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(rowDenominations(container)).toEqual([
        "BBBB",
        "CCCC",
        "AAAA",
        "DDDD",
      ]);
      expect(reorderNotes).toHaveBeenCalledTimes(1);

      await act(async () => {
        nextResolver(resolvers)();
      });

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith(
          [2, THIRD_NOTE_ID, 1, FOURTH_NOTE_ID],
          1,
        );
      });

      await act(async () => {
        nextResolver(resolvers)();
      });

      await waitFor(() => {
        expect(
          screen.queryByText("Saving manual order..."),
        ).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(rowDenominations(container)).toEqual([
          "BBBB",
          "CCCC",
          "AAAA",
          "DDDD",
        ]);
      });
    }

    expect(reorderNotes).toHaveBeenCalledTimes(2);
  });
});
