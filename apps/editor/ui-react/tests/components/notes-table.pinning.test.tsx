import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { makeCollection, makeImage, makeNote } = fixturesModule,
  { getNotes } = apiModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function mockedRect(this: HTMLElement) {
        // The scroller stands in for a wide window; the table's width follows it
        // (clamped to the 1200px minimum). Other elements keep the old 1000px.
        let width;
        if (this.classList.contains("table-scroll-x")) {
          width = WIDE_SCROLLER_WIDTH;
        } else {
          width = DEFAULT_ELEMENT_WIDTH;
        }

        return {
          bottom: 600,
          height: 600,
          left: 0,
          right: width,
          toJSON: () => ({}),
          top: 0,
          width,
          x: 0,
          y: 0,
        };
      },
    );
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        makeNote({
          catalog_number: "Fr. 2300",
          denomination: "$1",
          display_order: 1,
          grade: "65",
          grading_company: "PMG",
          id: 1,
          images: [
            makeImage({
              localPath: "/images/front-thumb.png",
              type: "front",
              variant: "thumbnail",
            }),
          ],
          issue_date: "1928",
          serial: "A00000001A",
          url: undefined,
        }),
      ],
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

const ROW_HEIGHT = 43,
  WIDE_SCROLLER_WIDTH = 1600,
  DEFAULT_ELEMENT_WIDTH = 1000,
  LEADING_COLUMN_COUNT = 4,
  PAN_STEP = 200,
  DRAG_PAN_SCROLL_LEFT = 100,
  PX_SUFFIX = "px",
  parseWidth = function parseWidth(width: string): number {
    return Number(width.slice(0, -PX_SUFFIX.length));
  },
  pointerEvent = function pointerEvent(
    type: string,
    properties: Record<string, unknown>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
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
  armHorizontalOverflow = function armHorizontalOverflow(
    container: HTMLElement,
  ): HTMLElement {
    const scroller = container.querySelector<HTMLElement>(".table-scroll-x");

    expect(scroller).not.toBeNull();

    {
      const element = requireElement(scroller);
      Object.defineProperties(element, {
        clientWidth: {
          configurable: true,
          value: DEFAULT_ELEMENT_WIDTH,
        },
        scrollWidth: {
          configurable: true,
          value: WIDE_SCROLLER_WIDTH,
        },
      });
      element.scrollLeft = 0;
      return element;
    }
  },
  columnGroupWidths = function columnGroupWidths(
    container: HTMLElement,
  ): string[] {
    return [
      ...container.querySelectorAll<HTMLTableColElement>(
        ":scope table > colgroup > col",
      ),
    ].map((col) => col.style.width);
  },
  expectPinnedOffsets = function expectPinnedOffsets({
    catalog,
    order,
    reorder,
    selection,
    thumbnail,
  }: {
    catalog: HTMLElement;
    order: HTMLElement;
    reorder: HTMLElement;
    selection: HTMLElement;
    thumbnail: HTMLElement;
  }) {
    // The stylesheet turns this offset into `left` (plus the pan offset).
    // The drag cell is the row's outer left edge, so it pins at 0 and holds
    // The selection border while the table is panned.
    expect(reorder.style.getPropertyValue("--table-sticky-left")).toBe("0px");
    expect(selection.style.getPropertyValue("--table-sticky-left")).toBe(
      "24px",
    );
    expect(order.style.getPropertyValue("--table-sticky-left")).toBe("68px");
    expect(thumbnail.style.getPropertyValue("--table-sticky-left")).toBe(
      "116px",
    );
    expect(catalog.style.getPropertyValue("--table-sticky-left")).toBe("184px");
  },
  expectPinnedEndMarker = function expectPinnedEndMarker({
    catalog,
    order,
    thumbnail,
  }: {
    catalog: HTMLElement;
    order: HTMLElement;
    thumbnail: HTMLElement;
  }) {
    // Only the right-most pinned cell carries the pan-shadow marker.
    expect(catalog.classList.contains("table-sticky-end")).toBe(true);
    expect(order.classList.contains("table-sticky-end")).toBe(false);
    expect(thumbnail.classList.contains("table-sticky-end")).toBe(false);
  },
  exerciseScrollShadow = function exerciseScrollShadow(container: HTMLElement) {
    const scroller = armHorizontalOverflow(container);

    expect(scroller.classList.contains("is-scrolled-x")).toBe(false);

    scroller.scrollLeft = 120;
    fireEvent.scroll(scroller);

    expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
    // Pinned alignment is native sticky now, so no per-frame scroll offset is
    // Written back to the scroller.
    expect(scroller.style.getPropertyValue("--table-sticky-scroll-x")).toBe("");

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);

    expect(scroller.classList.contains("is-scrolled-x")).toBe(false);
  },
  exerciseKeyboardPan = async function exerciseKeyboardPan(
    container: HTMLElement,
    user: ReturnType<typeof userEvent.setup>,
  ) {
    const scroller = armHorizontalOverflow(container);

    await user.keyboard("l");

    expect(scroller.scrollLeft).toBe(PAN_STEP);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(true);

    await user.keyboard("h");

    expect(scroller.scrollLeft).toBe(0);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(false);
  };

vi.mock("../../src/lib/use-virtualizer", () => {
  const returnValue = {
    default: ({ count }: { count: number }) => {
      const returnValue = {
        getTotalSize: () => count * ROW_HEIGHT,
        getVirtualItems: () => {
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
        measureElement: () => {},
        scrollToIndex: () => {},
        scrollToOffset: () => {},
      };
      return returnValue;
    },
  };
  return returnValue;
});

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("notes table pinned identity columns", () => {
  test("keeps the control widths exact and gives every data column a width", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");

      {
        const widths = columnGroupWidths(container);

        // Reorder, selection, id, thumbnail
        expect(widths.slice(0, LEADING_COLUMN_COUNT)).toStrictEqual([
          "24px",
          "44px",
          "48px",
          "68px",
        ]);
        expect(widths.every((width) => width.endsWith(PX_SUFFIX))).toBe(true);
        expect(widths.every((width) => parseWidth(width) > 0)).toBe(true);
        // Every column, including the scrollbar gutter, adds up to the table width
        // So the browser has no leftover to spread across the fixed columns.
        expect(
          widths.reduce((total, width) => total + parseWidth(width), 0),
        ).toBeCloseTo(WIDE_SCROLLER_WIDTH);
      }
    });
  });

  test("keeps the control widths when tags is hidden", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(
        "noteharbor.notesTableState.1",
        JSON.stringify({
          sortDirection: "asc",
          sortKey: "id",
          visibleColumnKeys: ["id", "denomination", "serial"],
        }),
      );

      const { container } = renderTable();
      await screen.findByText("Fr. 2300");

      expect(
        columnGroupWidths(container).slice(0, LEADING_COLUMN_COUNT),
      ).toStrictEqual(["24px", "44px", "48px", "68px"]);
    });
  });

  test("pins the drag cell, selection, display order, thumbnail and catalog at accumulated left offsets", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("Fr. 2300");

      const reorder = requireElement(
          screen.getByLabelText("Reorder $1").closest("td"),
        ),
        selection = requireElement(
          screen.getByLabelText("Select $1").closest("td"),
        ),
        order = requireElement(
          screen.getByRole("cell", { name: "1" }).closest("td"),
        ),
        thumbnail = requireElement(
          screen.getByAltText("$1 front").closest("td"),
        ),
        catalog = requireElement(screen.getByText("Fr. 2300").closest("td"));

      expectPinnedOffsets({ catalog, order, reorder, selection, thumbnail });
      expectPinnedEndMarker({ catalog, order, thumbnail });
    });
  });

  test("pins the matching header cells at the same offsets", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");

      {
        const reorderHeader = requireElement(
          container.querySelector<HTMLElement>(":scope thead th.drag-cell"),
        );

        expect(
          reorderHeader.style.getPropertyValue("--table-sticky-left"),
        ).toBe("0px");
      }

      expect(
        requireElement(
          screen.getByText("#").closest("th"),
        ).style.getPropertyValue("--table-sticky-left"),
      ).toBe("68px");
      expect(
        requireElement(
          screen.getByText("Front").closest("th"),
        ).style.getPropertyValue("--table-sticky-left"),
      ).toBe("116px");
      expect(
        requireElement(
          screen.getByText("Catalog #").closest("th"),
        ).style.getPropertyValue("--table-sticky-left"),
      ).toBe("184px");
    });
  });

  test("shows the pan shadow only while the columns are scrolled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();
      await screen.findByText("Fr. 2300");
      exerciseScrollShadow(container);
    });
  });

  test("keeps the shadow state in sync when the keyboard pans", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("Fr. 2300");
      await exerciseKeyboardPan(container, user);
    });
  });

  test("a pinned cell stays a pan surface", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        catalog = await screen.findByText("Fr. 2300"),
        scroller = armHorizontalOverflow(container);

      catalog.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
      catalog.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
      });

      expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
    });
  });
});
