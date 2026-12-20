import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { makeCollection, makeImage, makeNote } from "../test/fixtures";
import {
  noteRowRenderCount,
  noteRowRenders,
  resetNoteRowRenders,
} from "../test/noteRowRenderCounter";
import type { ComponentType } from "react";
import { MemoryRouter } from "react-router-dom";
import type { Note } from "../types/domain";
import { NotesTable } from "./NotesTable";
import { chooseFilterField } from "../test/filterBar";
import userEvent from "@testing-library/user-event";
import { virtualizerStats } from "../test/windowedVirtualizer";

// The shared budget harness: a windowed virtualizer (only the rows in the
// Viewport render) and a per-commit note-row render counter. The counter wraps
// The real memoized row, so a parent commit that leaves a row's props alone
// Does not count it.
vi.mock("../lib/useVirtualizer", async () => {
  const { makeWindowedVirtualizer } =
    await import("../test/windowedVirtualizer");

  return {
    useVirtualizer: makeWindowedVirtualizer({ overscan: 5, rowHeight: 45 }),
  };
});

vi.mock("./NoteRow", async (importOriginal) => {
  const actual = await importOriginal<{ NoteRow: unknown }>(),
    { trackNoteRows } = await import("../test/noteRowRenderCounter");

  return {
    NoteRow: trackNoteRows(
      actual.NoteRow as unknown as ComponentType<{ note: Note }>,
    ),
  };
});

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  reorderNotes: vi.fn(),
}));

import { getNotes } from "../lib/api";

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const ROW_HEIGHT = 45,
  VIEWPORT_HEIGHT = 600,
  RENDER_BUDGET_ROWS = 60,
  LARGE_TABLE_ROWS = 200,
  SHORT_TABLE_ROWS = 3,
  MAX_DEFERRED_RENDERS = 3,
  MAX_FIND_ROW_RENDERS = 12,
  PAN_SCROLL_LEFT = 100,
  SCROLL_START_ROW = 80,
  MIN_VISIBLE_ROWS = 14,
  MAX_WINDOW_ROWS = 22,
  DROP_TARGET_ROW_ID = 5,
  ZEBRA_ROW_INDEX = 17,
  note = function note(id: number, overrides: Partial<Note> = {}): Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      ...overrides,
    });
  },
  manyNotes = function manyNotes(count: number): Note[] {
    return Array.from({ length: count }, (_, index) => note(index + 1));
  },
  renderTable = function renderTable() {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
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
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element == undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  scrollerFor = function scrollerFor(container: HTMLElement): Element {
    return requireElement(
      container.querySelector(".table-scroll-x"),
      "table scroller",
    );
  },
  setScrollMetrics = function setScrollMetrics(
    scroller: Element,
    { height = VIEWPORT_HEIGHT }: { height?: number } = {},
  ) {
    Object.defineProperty(scroller, "clientHeight", {
      configurable: true,
      value: height,
    });
    Object.defineProperty(scroller, "scrollHeight", {
      configurable: true,
      value: height,
    });
    window.dispatchEvent(new Event("resize"));
  },
  flushFrame = async function flushFrame() {
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
  },
  scrollBy = async function scrollBy(scroller: Element, offset: number) {
    await act(async () => {
      scroller.scrollTop = offset;
      scroller.dispatchEvent(new Event("scroll"));
    });
    await flushFrame();
  },
  pointerEvent = function pointerEvent(
    type: string,
    props: Record<string, unknown>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, props);
    return event;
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
  // `jsdom` has no real horizontal overflow, so the pan helpers are told the
  // Scroller is 1600 wide inside a 1000 viewport.
  armHorizontalOverflow = function armHorizontalOverflow(
    scroller: Element,
  ): Element {
    Object.defineProperty(scroller, "scrollWidth", {
      configurable: true,
      value: 1600,
    });
    Object.defineProperty(scroller, "clientWidth", {
      configurable: true,
      value: 1000,
    });
    scroller.scrollLeft = 0;
    return scroller;
  };

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  virtualizerStats.renders = 0;
  resetNoteRowRenders();
  // A drag preview is a clone appended to the document body, outside React's
  // Tree, so it outlives the table that made it. Drop any before the next
  // Render so queries only ever see the mounted table.
  document
    .querySelectorAll(".table-drag-preview")
    .forEach((preview) => preview.remove());
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    bottom: VIEWPORT_HEIGHT,
    height: VIEWPORT_HEIGHT,
    left: 0,
    right: 1000,
    toJSON: () => ({}),
    top: 0,
    width: 1000,
    x: 0,
    y: 0,
  });
});

describe("NotesTable render budget", () => {
  // The budget from the performance spec, written down so a regression fails
  // Here instead of being felt as a stutter: one cursor move paints at most two
  // Note rows, a filter draft keystroke paints none, and a scroll tick commits
  // The table body exactly once. Break any of these and this block goes red.
  describe("performance guard rail", () => {
    test("a cursor move renders at most two note rows", async () => {
      expect.hasAssertions();

      vi.mocked(getNotes).mockResolvedValue({
        notes: manyNotes(RENDER_BUDGET_ROWS),
      });
      const { container } = renderTable();

      await screen.findByText("NOTE-1");
      setScrollMetrics(scrollerFor(container));
      await flushFrame();

      {
        const user = userEvent.setup();
        resetNoteRowRenders();
        virtualizerStats.measureElementCalls = 0;

        await user.keyboard("{ArrowDown}");
      }

      // Moving the highlight from one note to the next changes the two rows
      // That carry it; every other row keeps its props and does not render.
      expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
      expect(noteRowRenderCount()).toBeGreaterThan(0);
      // Stable row refs mean no detach/attach cycle per commit.
      expect(virtualizerStats.measureElementCalls).toBe(0);
    });

    test("a filter keystroke renders no note row", async () => {
      expect.hasAssertions();

      vi.mocked(getNotes).mockResolvedValue({
        notes: manyNotes(RENDER_BUDGET_ROWS),
      });
      const { container } = renderTable();

      await screen.findByText("NOTE-1");
      setScrollMetrics(scrollerFor(container));
      await flushFrame();

      {
        const user = userEvent.setup();
        await chooseFilterField(user, "Denomination");

        resetNoteRowRenders();
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "NOTE-1",
        );
      }

      // The draft lives in the filter bar, so the table body never sees the
      // Keystroke.
      expect(noteRowRenderCount()).toBe(0);
    });

    test("a find keystroke remounts no rows and commits once per deferred update", async () => {
      expect.hasAssertions();

      vi.mocked(getNotes).mockResolvedValue({
        notes: manyNotes(RENDER_BUDGET_ROWS).map((item) => ({
          ...item,
          serial: `SER-${item.id}`,
        })),
      });
      const { container } = renderTable();

      await screen.findByText("NOTE-1");
      setScrollMetrics(scrollerFor(container));
      await flushFrame();

      {
        const user = userEvent.setup();
        await user.keyboard("{Control>}f{/Control}");
        {
          const input = await screen.findByRole("searchbox", {
            name: "Find notes in this view",
          });
          await flushFrame();

          await user.type(input, "SER-");
          await flushFrame();

          resetNoteRowRenders();
          virtualizerStats.renders = 0;
          virtualizerStats.measureElementCalls = 0;

          await user.type(input, "1");
        }
      }

      // Find defers its query like the filter draft: the urgent keystroke
      // Commits without touching the rows, and the deferred match update is
      // The only extra commit. A remount would detach every row.
      expect(virtualizerStats.measureElementCalls).toBe(0);
      expect(virtualizerStats.renders).toBeLessThanOrEqual(
        MAX_DEFERRED_RENDERS,
      );
      // Only visible rows whose marks changed paint again: the `SER-1`
      // Matches on screen, not the whole window.
      expect(noteRowRenderCount()).toBeLessThanOrEqual(MAX_FIND_ROW_RENDERS);
    });

    test("a scroll tick commits the table body once", async () => {
      expect.hasAssertions();

      vi.mocked(getNotes).mockResolvedValue({
        notes: manyNotes(RENDER_BUDGET_ROWS),
      });
      const { container } = renderTable();

      await screen.findByText("NOTE-1");

      {
        const scroller = scrollerFor(container);
        setScrollMetrics(scroller);
        await flushFrame();

        resetNoteRowRenders();
        virtualizerStats.renders = 0;

        await scrollBy(scroller, 2 * ROW_HEIGHT);
      }

      // Two rows scrolled out at the top, two entered at the bottom; the rows
      // That stayed in the window did not re-render.
      expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
      expect(noteRowRenderCount()).toBeGreaterThan(0);
      // One table commit per wheel tick: the custom scrollbar keeps its metrics
      // To itself.
      expect(virtualizerStats.renders).toBe(1);
    });
  });

  test("committing a filter renders each visible row once", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS).map((item, index) => {
        let gradingCompanyValue;
        if (index % 2 === 0) {
          gradingCompanyValue = "PMG";
        } else {
          gradingCompanyValue = "PCGS";
        }
        return {
          ...item,
          grading_company: gradingCompanyValue,
        };
      }),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    {
      const user = userEvent.setup();
      await chooseFilterField(user, "Company");
      resetNoteRowRenders();

      await user.type(
        screen.getByRole("searchbox", { name: "Filter Company" }),
        "PMG{Enter}",
      );
    }

    await waitFor(() => {
      expect(
        container.querySelector(".table-footer-summary")?.textContent,
      ).toContain("Showing 30 of 60 notes");
    });

    // Every visible row rendered once; a second commit for the same row set
    // Would push the count past the number of rows on screen.
    {
      const visibleRows = container.querySelectorAll(
        "tbody tr.table-row-link",
      ).length;

      expect(noteRowRenderCount()).toBeLessThanOrEqual(visibleRows);
    }
  });

  test("panning the columns renders no note rows and no table commit", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    {
      const scroller = armHorizontalOverflow(scrollerFor(container));
      setScrollMetrics(scroller);
      await flushFrame();

      {
        const panSurface = screen.getByText("NOTE-1");
        resetNoteRowRenders();
        virtualizerStats.renders = 0;

        await act(async () => {
          panSurface.dispatchEvent(
            pointerEvent("pointerdown", {
              button: 0,
              clientX: 900,
              clientY: 300,
              pointerId: 7,
              pointerType: "mouse",
            }),
          );
          panSurface.dispatchEvent(
            pointerEvent("pointermove", {
              button: -1,
              clientX: 800,
              clientY: 300,
              pointerId: 7,
              pointerType: "mouse",
            }),
          );
        });

        expect(scroller.scrollLeft).toBe(PAN_SCROLL_LEFT);
        // The shadow and the grabbing cursor are painted on the scroller itself,
        // So the pan paints no row and does not commit the table body.
        expect(scroller.classList.contains("is-panning")).toBe(true);
        expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
        expect(noteRowRenderCount()).toBe(0);
        expect(virtualizerStats.renders).toBe(0);

        // Dragging back to the start edge clears the shadow with the same path.
        await act(async () => {
          panSurface.dispatchEvent(
            pointerEvent("pointermove", {
              button: -1,
              clientX: 900,
              clientY: 300,
              pointerId: 7,
              pointerType: "mouse",
            }),
          );
        });

        expect(scroller.scrollLeft).toBe(0);
        expect(scroller.classList.contains("is-scrolled-x")).toBe(false);

        await act(async () => {
          panSurface.dispatchEvent(
            pointerEvent("pointerup", {
              button: 0,
              clientX: 900,
              clientY: 300,
              pointerId: 7,
              pointerType: "mouse",
            }),
          );
        });
      }

      expect(scroller.classList.contains("is-panning")).toBe(false);
    }

    expect(noteRowRenderCount()).toBe(0);
    expect(virtualizerStats.renders).toBe(0);
  });

  test("fixed row height keeps the rendered window near 22 rows", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(LARGE_TABLE_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    {
      const scroller = scrollerFor(container);
      setScrollMetrics(scroller);
      await flushFrame();

      // Land mid-list so both overscan bands are painted.
      await scrollBy(scroller, SCROLL_START_ROW * ROW_HEIGHT);
    }

    {
      const rows = container.querySelectorAll("tbody tr.table-row-link").length;

      // 14 rows fit the viewport; the overscan is four above and four below.
      expect(rows).toBeGreaterThanOrEqual(MIN_VISIBLE_ROWS);
      expect(rows).toBeLessThanOrEqual(MAX_WINDOW_ROWS);
    }
  });

  test("a scroll tick creates only the rows that enter the window", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(LARGE_TABLE_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    {
      const scroller = scrollerFor(container);
      setScrollMetrics(scroller);
      await flushFrame();

      {
        const addedRows: HTMLElement[] = [],
          observer = new MutationObserver((records) => {
            for (const record of records) {
              for (const node of record.addedNodes) {
                if (
                  node instanceof HTMLElement &&
                  node.matches("tr.table-row-link")
                ) {
                  addedRows.push(node);
                }
              }
            }
          });
        observer.observe(
          requireElement(container.querySelector("tbody"), "tbody"),
          {
            childList: true,
            subtree: true,
          },
        );

        await scrollBy(scroller, 2 * ROW_HEIGHT);
        observer.disconnect();

        // Only the bottom two rows are new DOM; the rest are moved into place by
        // React without creating elements again.
        expect(addedRows.length).toBeLessThanOrEqual(2);
      }
    }
  });

  test("ticking a checkbox renders one row", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    {
      const user = userEvent.setup();
      resetNoteRowRenders();

      await user.click(screen.getByRole("checkbox", { name: "Select NOTE-2" }));
    }

    expect(noteRowRenderCount()).toBeLessThanOrEqual(1);
  });

  test("opening a row's actions menu renders one row", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    {
      const user = userEvent.setup();
      resetNoteRowRenders();

      await user.click(
        screen.getByRole("button", { name: "Actions for NOTE-1" }),
      );
    }

    expect(
      await screen.findByRole("menu", { name: /NOTE-1/ }),
    ).toBeInTheDocument();
    expect(noteRowRenderCount()).toBeLessThanOrEqual(1);
  });

  test("hovering a thumbnail renders its row only", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS).map((item, index) => {
        if (index === 0) {
          return {
            ...item,
            images: [
              makeImage({
                localPath: "/images/front-thumb.png",
                type: "front",
                variant: "thumbnail",
              }),
            ],
          };
        }
        return item;
      }),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    {
      const user = userEvent.setup();
      resetNoteRowRenders();

      await user.hover(screen.getByAltText("NOTE-1 front"));
    }

    await waitFor(() => {
      expect(
        document.querySelector(".table-thumb-preview.is-visible"),
      ).not.toBeNull();
    });

    // The preview is one table-level bubble, so hovering repaints no rows.
    expect(new Set(noteRowRenders.ids).size).toBeLessThanOrEqual(1);
  });

  test("starting a drag renders the dragged row only", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    resetNoteRowRenders();

    {
      const dataTransfer = {
          effectAllowed: "",
          getData: vi.fn(() => ""),
          setData: vi.fn(),
          setDragImage: vi.fn(),
        },
        event = new Event("dragstart", { bubbles: true, cancelable: true });
      Object.assign(event, { dataTransfer });

      await act(async () => {
        screen.getByLabelText("Reorder NOTE-1").dispatchEvent(event);
      });
    }

    expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
  });

  test("dragging a note repaints only the rows that change", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    {
      const targetRow = requireElement(
        container.querySelector<HTMLTableRowElement>(
          'tbody tr[data-index="4"]',
        ),
        "target row",
      );

      expect(targetRow).not.toBeNull();

      {
        const dataTransfer = makeDataTransfer();

        resetNoteRowRenders();
        virtualizerStats.renders = 0;

        await act(async () => {
          // Scoped to the table so a drag preview clone cannot be picked up.
          requireElement(
            container.querySelector('[aria-label="Reorder NOTE-1"]'),
            "reorder handle",
          ).dispatchEvent(dragEvent("dragstart", { dataTransfer }));
        });

        // Lifting the note paints its own placeholder and nothing else.
        expect(new Set(noteRowRenders.ids).size).toBeLessThanOrEqual(1);
        expect(virtualizerStats.renders).toBe(0);

        resetNoteRowRenders();

        await act(async () => {
          targetRow.dispatchEvent(
            dragEvent("dragover", { clientY: 400, dataTransfer }),
          );
        });

        // Hovering a drop target repaints exactly two rows: the dragged row, which
        // Gives up its own placeholder, and the row that takes it. The rest of the
        // Table body does not commit.
        expect(new Set(noteRowRenders.ids)).toEqual(
          new Set([1, DROP_TARGET_ROW_ID]),
        );
        expect(virtualizerStats.renders).toBe(0);
        expect(
          container.querySelectorAll(".table-drop-placeholder-row"),
        ).toHaveLength(1);

        resetNoteRowRenders();

        await act(async () => {
          targetRow.dispatchEvent(
            dragEvent("dragleave", {
              clientY: 400,
              dataTransfer,
              relatedTarget: container.querySelector(
                ".table-drop-placeholder-row",
              ),
            }),
          );
        });

        // Leaving the row for its own placeholder must not remove it, and must
        // Not repaint anything.
        expect(
          container.querySelectorAll(".table-drop-placeholder-row"),
        ).toHaveLength(1);
        expect(noteRowRenderCount()).toBe(0);

        // Cancelling the drag clears the placeholder and the preview clone.
        await act(async () => {
          targetRow.dispatchEvent(dragEvent("dragleave", { dataTransfer }));
        });
        {
          const handle = requireElement(
            container.querySelector('[aria-label="Reorder NOTE-1"]'),
            "reorder handle",
          );
          await act(async () => {
            handle.dispatchEvent(dragEvent("dragend", { dataTransfer }));
          });
        }
      }
    }

    expect(
      container.querySelectorAll(".table-drop-placeholder-row"),
    ).toHaveLength(0);
  });

  test("zebra parity follows the row's list position while scrolling", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS),
    });
    const { container } = renderTable();

    await screen.findByText("NOTE-1");
    {
      const scroller = scrollerFor(container);
      setScrollMetrics(scroller);
      await flushFrame();

      let rowAt = function rowAt(index: number): HTMLTableRowElement {
        return requireElement(
          container.querySelector<HTMLTableRowElement>(
            `tbody tr[data-index="${index}"]`,
          ),
          `row ${index}`,
        );
      };

      {
        const before = rowAt(ZEBRA_ROW_INDEX).classList.contains(
          "table-row-link--zebra",
        );
        await scrollBy(scroller, 2 * ROW_HEIGHT);
        {
          const after = rowAt(ZEBRA_ROW_INDEX).classList.contains(
            "table-row-link--zebra",
          );

          expect(after).toBe(before);
          expect(after).toBe(ZEBRA_ROW_INDEX % 2 === 1);
        }
      }
    }
    // Every row on screen agrees with its position in the filtered list.
    for (const row of container.querySelectorAll<HTMLTableRowElement>(
      "tbody tr.table-row-link",
    )) {
      const index = Number(row.dataset.index);

      expect(row.classList.contains("table-row-link--zebra")).toBe(
        index % 2 === 1,
      );
    }
  });

  test("the custom scrollbar hides on a short list and tracks a long one", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(SHORT_TABLE_ROWS),
    });
    const { container, unmount } = renderTable();

    await screen.findByText("NOTE-1");
    setScrollMetrics(scrollerFor(container));
    await flushFrame();

    expect(screen.queryByRole("scrollbar")).not.toBeInTheDocument();

    unmount();

    vi.mocked(getNotes).mockResolvedValue({
      notes: manyNotes(RENDER_BUDGET_ROWS),
    });
    {
      const long = renderTable();

      await screen.findByText("NOTE-1");
      {
        const scroller = scrollerFor(long.container);
        Object.defineProperty(scroller, "clientHeight", {
          configurable: true,
          value: VIEWPORT_HEIGHT,
        });
        Object.defineProperty(scroller, "scrollHeight", {
          configurable: true,
          value: RENDER_BUDGET_ROWS * ROW_HEIGHT,
        });
        window.dispatchEvent(new Event("resize"));
        await flushFrame();

        {
          const scrollbar = await screen.findByRole("scrollbar", {
            name: "Scroll notes table vertically",
          });

          expect(scrollbar).toHaveAttribute("aria-valuenow", "0");
        }

        await scrollBy(
          scroller,
          RENDER_BUDGET_ROWS * ROW_HEIGHT - VIEWPORT_HEIGHT,
        );
      }
    }

    await waitFor(() => {
      expect(screen.getByRole("scrollbar")).toHaveAttribute(
        "aria-valuenow",
        "100",
      );
    });
  });
});
