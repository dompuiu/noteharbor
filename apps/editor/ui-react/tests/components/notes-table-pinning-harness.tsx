import { expect, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

var { makeCollection, makeImage, makeNote } = fixturesModule,
  { getNotes } = apiModule;

interface PinnedOffsetsElements {
  readonly catalog: LockedHTMLElement;
  readonly order: LockedHTMLElement;
  readonly reorder: LockedHTMLElement;
  readonly selection: LockedHTMLElement;
  readonly thumbnail: LockedHTMLElement;
}

const WIDE_SCROLLER_WIDTH = 1600,
  DEFAULT_ELEMENT_WIDTH = 1000,
  LEADING_COLUMN_COUNT = 4,
  PAN_STEP = 200,
  DRAG_PAN_SCROLL_LEFT = 100,
  PX_SUFFIX = "px",
  OVERFLOW_DIMENSIONS = {
    clientWidth: {
      configurable: true,
      value: DEFAULT_ELEMENT_WIDTH,
    },
    scrollWidth: {
      configurable: true,
      value: WIDE_SCROLLER_WIDTH,
    },
  },
  FRONT_THUMBNAIL = makeImage({
    localPath: "/images/front-thumb.png",
    type: "front",
    variant: "thumbnail",
  }),
  createDomRect = function createDomRect(width: number): DOMRect {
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
  parseWidth = function parseWidth(width: string): number {
    return Number(width.slice(0, -PX_SUFFIX.length));
  },
  pointerEvent = function pointerEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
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
  renderTable = function renderTable(): ReturnType<typeof render> {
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
    container: LockedHTMLElement,
  ): HTMLElement {
    const scroller = container.querySelector<HTMLElement>(".table-scroll-x");

    expect(scroller).not.toBeNull();

    {
      const element = requireElement(scroller);
      Object.defineProperties(element, OVERFLOW_DIMENSIONS);
      element.scrollLeft = 0;
      return element;
    }
  },
  columnGroupWidths = function columnGroupWidths(
    container: LockedHTMLElement,
  ): readonly string[] {
    return [
      ...container.querySelectorAll<HTMLTableColElement>(
        ":scope table > colgroup > col",
      ),
    ].map(
      (col: { readonly style: { readonly width: string } }) => col.style.width,
    );
  },
  expectStickyLeft = function expectStickyLeft(
    element: LockedHTMLElement,
    value: string,
  ): void {
    expect(element.style.getPropertyValue("--table-sticky-left")).toBe(value);
  },
  expectPinnedOffsets = function expectPinnedOffsets(
    elements: PinnedOffsetsElements,
  ): void {
    // The stylesheet turns this offset into `left` (plus the pan offset).
    // The drag cell is the row's outer left edge, so it pins at 0 and holds
    // The selection border while the table is panned.
    expectStickyLeft(elements.reorder, "0px");
    expectStickyLeft(elements.selection, "24px");
    expectStickyLeft(elements.order, "68px");
    expectStickyLeft(elements.thumbnail, "116px");
    expectStickyLeft(elements.catalog, "184px");
  },
  expectPinnedEndMarker = function expectPinnedEndMarker({
    catalog,
    order,
    thumbnail,
  }: {
    readonly catalog: LockedHTMLElement;
    readonly order: LockedHTMLElement;
    readonly thumbnail: LockedHTMLElement;
  }): void {
    // Only the right-most pinned cell carries the pan-shadow marker.
    expect(catalog.classList.contains("table-sticky-end")).toBe(true);
    expect(order.classList.contains("table-sticky-end")).toBe(false);
    expect(thumbnail.classList.contains("table-sticky-end")).toBe(false);
  },
  exerciseScrollShadow = function exerciseScrollShadow(
    container: LockedHTMLElement,
  ): void {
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
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    const scroller = armHorizontalOverflow(container);

    await user.keyboard("l");

    expect(scroller.scrollLeft).toBe(PAN_STEP);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(true);

    await user.keyboard("h");

    expect(scroller.scrollLeft).toBe(0);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(false);
  },
  mockedRect = function mockedRect(this: LockedHTMLElement): DOMRect {
    // The scroller stands in for a wide window; the table's width follows it
    // (clamped to the 1200px minimum). Other elements keep the old 1000px.
    let width = DEFAULT_ELEMENT_WIDTH;
    if (this.classList.contains("table-scroll-x")) {
      width = WIDE_SCROLLER_WIDTH;
    }

    return createDomRect(width);
  },
  makePinnedNote = function makePinnedNote(): DomainTypes.Note {
    return makeNote({
      catalog_number: "Fr. 2300",
      denomination: "$1",
      display_order: 1,
      grade: "65",
      grading_company: "PMG",
      id: 1,
      images: [FRONT_THUMBNAIL],
      issue_date: "1928",
      serial: "A00000001A",
      url: undefined,
    });
  },
  setupNotesMock = function setupNotesMock(): void {
    vi.mocked(getNotes).mockResolvedValue({ notes: [makePinnedNote()] });
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      mockedRect,
    );
    setupNotesMock();
  },
  pinningHarness = {
    DRAG_PAN_SCROLL_LEFT,
    LEADING_COLUMN_COUNT,
    PX_SUFFIX,
    WIDE_SCROLLER_WIDTH,
    armHorizontalOverflow,
    columnGroupWidths,
    exerciseKeyboardPan,
    exerciseScrollShadow,
    expectPinnedEndMarker,
    expectPinnedOffsets,
    parseWidth,
    pointerEvent,
    renderTable,
    requireElement,
    setupTest,
  };

export default pinningHarness;
