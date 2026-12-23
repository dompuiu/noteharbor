import { type MockInstance, expect, vi } from "vitest";
import { act, render } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

var { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule;

const SCROLL_CONTENT_WIDTH = 1600,
  PAN_STEP = 200,
  DRAG_PAN_SCROLL_LEFT = 100,
  RESUME_PAN_SCROLL_LEFT = 150,
  OVERFLOW_WINDOW_WIDTH = 900,
  FITTED_WINDOW_WIDTH = 950,
  rectMock: { current: MockInstance<() => DOMRect> | undefined } = {
    current: undefined,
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
    what: string,
  ): T {
    if (!element) {
      throw new Error(`missing ${what}`);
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
  notePayload = function notePayload(
    id: number,
    denomination: string,
  ): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  armHorizontalOverflow = function armHorizontalOverflow(
    container: LockedHTMLElement,
  ): HTMLElement {
    const scroller = requireElement(
      container.querySelector<HTMLElement>(".table-scroll-x"),
      "table scroller",
    );

    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 1000,
      },
      scrollWidth: {
        configurable: true,
        value: 1600,
      },
    });
    scroller.scrollLeft = 0;
    return scroller;
  },
  verifyEdgePanKeys = async function verifyEdgePanKeys(
    user: UserEvent,
    scroller: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");

    expect(scroller.scrollLeft).toBe(SCROLL_CONTENT_WIDTH);

    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");

    expect(scroller.scrollLeft).toBe(0);

    await user.keyboard("{Control>}{ArrowRight}{/Control}");

    expect(scroller.scrollLeft).toBe(SCROLL_CONTENT_WIDTH);

    await user.keyboard("{Meta>}{ArrowLeft}{/Meta}");

    expect(scroller.scrollLeft).toBe(0);
  },
  verifyLetterPanKeys = async function verifyLetterPanKeys(
    user: UserEvent,
    scroller: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("l");

    expect(scroller.scrollLeft).toBe(PAN_STEP);

    await user.keyboard("h");

    expect(scroller.scrollLeft).toBe(0);

    await user.keyboard("{Control>}l{/Control}");

    expect(scroller.scrollLeft).toBe(SCROLL_CONTENT_WIDTH);

    await user.keyboard("{Shift>}h{/Shift}");

    expect(scroller.scrollLeft).toBe(0);
  },
  stubCapturingResizeObserver = function stubCapturingResizeObserver(): void {
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  },
  stubWindowWidth = function stubWindowWidth(width: number): void {
    rectMock.current?.mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    });
  },
  notifyResizeObservers = function notifyResizeObservers(): void {
    act(() => {
      for (const observer of FakeResizeObserver.instances) {
        observer.notify();
      }
    });
  },
  footerKeysElement = function footerKeysElement(
    container: LockedHTMLElement,
  ): HTMLElement {
    return requireElement(
      container.querySelector<HTMLElement>(".table-footer-keys"),
      "footer keys",
    );
  },
  setupTest = function setupTest(): void {
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    rectMock.current = vi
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
      notes: [makeNote({ denomination: "ZZTEST", display_order: 1, id: 1 })],
    });
  },
  columnPanSupport = {
    DRAG_PAN_SCROLL_LEFT,
    FITTED_WINDOW_WIDTH,
    OVERFLOW_WINDOW_WIDTH,
    PAN_STEP,
    RESUME_PAN_SCROLL_LEFT,
    SCROLL_CONTENT_WIDTH,
    armHorizontalOverflow,
    footerKeysElement,
    notePayload,
    notifyResizeObservers,
    pointerEvent,
    renderTable,
    requireElement,
    setupTest,
    stubCapturingResizeObserver,
    stubWindowWidth,
    verifyEdgePanKeys,
    verifyLetterPanKeys,
  };

export default columnPanSupport;
