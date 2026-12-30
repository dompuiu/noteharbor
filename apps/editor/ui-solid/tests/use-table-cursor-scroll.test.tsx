/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, typescript/prefer-readonly-parameter-types -- Regression test mounts a cursor before its rows and scroller exist and checks that late mounting virtualizes rows. */
import { Show, createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useTableCursor from "../src/lib/use-table-cursor";

type Cursor = ReturnType<typeof useTableCursor>;

interface HiddenScrollerHarness {
  readonly cursor: Cursor;
  readonly setRows: (
    notes: readonly ReturnType<typeof fixturesModule.makeNote>[],
  ) => unknown;
  readonly setShowScroller: (isVisible: boolean) => boolean;
}

const { makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  SCROLL_HEIGHT = 300,
  SCROLL_WIDTH = 500,
  notes = [
    makeNote({ display_order: 1, id: 1 }),
    makeNote({ display_order: 2, id: 2 }),
    makeNote({ display_order: 3, id: 3 }),
  ],
  requireCursor = function requireCursor(cursor: Cursor | undefined): Cursor {
    if (cursor === undefined) {
      throw new Error("Table cursor did not initialize");
    }
    return cursor;
  },
  setScrollerDimensions = function setScrollerDimensions(
    element: HTMLDivElement,
  ): void {
    Object.defineProperties(element, {
      offsetHeight: { configurable: true, value: SCROLL_HEIGHT },
      offsetWidth: { configurable: true, value: SCROLL_WIDTH },
    });
  },
  createScrollerReference = function createScrollerReference(
    cursor: Cursor,
  ): (element: HTMLDivElement | null) => void {
    return function assignScroller(element: HTMLDivElement | null): void {
      if (element !== null) {
        setScrollerDimensions(element);
      }
      cursor.scrollRef.current = element;
    };
  },
  mountHiddenScroller = function mountHiddenScroller(): HiddenScrollerHarness {
    const [rows, setRows] = createSignal<
        readonly ReturnType<typeof fixturesModule.makeNote>[]
      >([]),
      [showScroller, setShowScroller] = createSignal(false),
      state: { cursor?: Cursor } = {},
      Harness = function Harness(): JSX.Element {
        const cursor = useTableCursor({ rows });
        state.cursor = cursor;
        return (
          <Show when={showScroller()}>
            <div ref={createScrollerReference(cursor)} />
          </Show>
        );
      };

    render(() => <Harness />);
    flushStagedWrites();

    return {
      cursor: requireCursor(state.cursor),
      setRows,
      setShowScroller,
    };
  };

describe("table cursor scroll element mounting", () => {
  test("virtualizes rows when the scroller mounts after the cursor", async () => {
    expect.hasAssertions();

    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    const { cursor, setRows, setShowScroller } = mountHiddenScroller();

    expect(cursor.virtualRows()).toHaveLength(0);

    setRows(notes);
    setShowScroller(true);
    await resolveStagedWrites();
    flushStagedWrites();
    fakeResizeObserver.instances.at(-1)?.notify();
    flushStagedWrites();

    expect(cursor.virtualRows()).toHaveLength(notes.length);
    expect(cursor.virtualRows()[0]?.index).toBe(0);
  });
});
