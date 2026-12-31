/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, vitest/max-expects, vitest/padding-around-all, unicorn/no-null -- Table drag scroll tests cover edge deltas and missing drag targets with small dimensions. */
import { describe, expect, test } from "vitest";
import useTableDragScroll from "../src/lib/use-table-drag-scroll";

interface Bounds {
  readonly bottom: number;
  readonly top: number;
}

const bounds = function bounds({ bottom, top }: Bounds): DOMRect {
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
  makeScroller = function makeScroller(rect: Bounds): HTMLDivElement {
    const scroller = document.createElement("div");
    scroller.scrollTop = 200;
    scroller.getBoundingClientRect = (): DOMRect => bounds(rect);
    return scroller;
  },
  makeShell = function makeShell(rect: Bounds): HTMLDivElement {
    const shell = document.createElement("div");
    shell.getBoundingClientRect = (): DOMRect => bounds(rect);
    return shell;
  };

describe("table drag scroll", () => {
  test("scrolls near the scrollport top and shell bottom edges", () => {
    expect.hasAssertions();
    const scroller = makeScroller({ bottom: 560, top: 160 }),
      shell = makeShell({ bottom: 600, top: 100 }),
      dragStateReference = {
        current: {
          draggedNoteId: 1 as number | undefined,
          dropTarget: undefined,
        },
      },
      handler = useTableDragScroll({
        dragStateRef: dragStateReference,
        tableScrollRef: { current: scroller },
        tableShellRef: { current: shell },
      });

    handler({ clientY: 350 });
    expect(scroller.scrollTop).toBe(200);

    // The rail band above the scrollport is not a scroll hot zone.
    handler({ clientY: 120 });
    expect(scroller.scrollTop).toBe(200);

    handler({ clientY: 160 });
    expect(scroller.scrollTop).toBe(176);

    handler({ clientY: 175 });
    expect(scroller.scrollTop).toBe(158);

    handler({ clientY: 590 });
    expect(scroller.scrollTop).toBe(178);

    handler({ clientY: 700 });
    expect(scroller.scrollTop).toBe(202);
  });

  test("does nothing without an active drag or table targets", () => {
    expect.hasAssertions();
    const scroller = makeScroller({ bottom: 560, top: 160 }),
      shell = makeShell({ bottom: 600, top: 100 }),
      dragStateReference = {
        current: {
          draggedNoteId: undefined as number | undefined,
          dropTarget: undefined,
        },
      },
      options = {
        dragStateRef: dragStateReference,
        tableScrollRef: { current: scroller as HTMLDivElement | null },
        tableShellRef: { current: shell as HTMLDivElement | null },
      },
      handler = useTableDragScroll(options);

    handler({ clientY: 160 });
    expect(scroller.scrollTop).toBe(200);

    dragStateReference.current = { draggedNoteId: 1, dropTarget: undefined };
    options.tableShellRef.current = null;
    handler({ clientY: 160 });
    expect(scroller.scrollTop).toBe(200);

    options.tableShellRef.current = shell;
    options.tableScrollRef.current = null;
    handler({ clientY: 160 });
    expect(scroller.scrollTop).toBe(200);
  });
});
