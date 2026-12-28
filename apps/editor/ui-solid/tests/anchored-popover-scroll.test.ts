/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import { describe, expect, test, vi } from "vitest";
import anchoredPopoverScrollModule from "../src/lib/anchored-popover-scroll";

const { moveAnchorIntoView } = anchoredPopoverScrollModule,
  OUTER_LEFT = 250,
  OUTER_RIGHT = 600,
  INNER_LEFT = 100,
  INNER_RIGHT = 250,
  ANCHOR_LEFT = 250,
  ANCHOR_RIGHT = 300,
  SHOWN_CONTAINER_RIGHT = 500,
  SHOWN_ANCHOR_LEFT = 200,
  SHOWN_ANCHOR_RIGHT = 250,
  DOCUMENT_ANCHOR_LEFT = 20,
  DOCUMENT_ANCHOR_RIGHT = 60,
  rect = function rect(
    left: number,
    right: number,
  ): {
    readonly bottom: number;
    readonly height: number;
    readonly left: number;
    readonly right: number;
    readonly toJSON: () => Record<string, never>;
    readonly top: number;
    readonly width: number;
    readonly x: number;
    readonly y: number;
  } {
    return {
      bottom: 50,
      height: 50,
      left,
      right,
      toJSON: () => ({}),
      top: 0,
      width: right - left,
      x: left,
      y: 0,
    };
  },
  setBox = function setBox(
    element: HTMLElement,
    left: number,
    right: number,
  ): void {
    element.getBoundingClientRect = (): DOMRect => rect(left, right);
  },
  setHorizontalScroll = function setHorizontalScroll(
    element: HTMLElement,
  ): void {
    Object.defineProperties(element, {
      clientWidth: { configurable: true, value: 100 },
      scrollWidth: { configurable: true, value: 500 },
    });
  };

describe("moveAnchorIntoView", () => {
  test("returns an empty set for an undefined or non-scrollable anchor", () => {
    expect.hasAssertions();

    expect(moveAnchorIntoView().size).toBe(0);

    const anchor = document.createElement("button");
    document.body.append(anchor);

    expect(moveAnchorIntoView(anchor).size).toBe(0);

    anchor.remove();
  });

  test("pans horizontally both ways and records moved scrollers", () => {
    expect.hasAssertions();

    const outer = document.createElement("div"),
      inner = document.createElement("div"),
      anchor = document.createElement("button");
    outer.append(inner);
    inner.append(anchor);
    document.body.append(outer);
    setHorizontalScroll(outer);
    setHorizontalScroll(inner);
    setBox(outer, OUTER_LEFT, OUTER_RIGHT);
    setBox(inner, INNER_LEFT, INNER_RIGHT);
    setBox(anchor, ANCHOR_LEFT, ANCHOR_RIGHT);
    anchor.scrollIntoView = vi.fn(() => {
      outer.scrollLeft = 10;
      inner.scrollLeft = 20;
      document.documentElement.scrollLeft = 5;
    });

    const targets = moveAnchorIntoView(anchor);

    expect(targets.has(outer)).toBe(true);
    expect(targets.has(inner)).toBe(true);

    outer.remove();
  });

  test("leaves an overflowing ancestor alone when it already shows the anchor", () => {
    expect.hasAssertions();

    const container = document.createElement("div"),
      anchor = document.createElement("button");
    container.append(anchor);
    document.body.append(container);
    setHorizontalScroll(container);
    setBox(container, 0, SHOWN_CONTAINER_RIGHT);
    setBox(anchor, SHOWN_ANCHOR_LEFT, SHOWN_ANCHOR_RIGHT);
    anchor.scrollIntoView = vi.fn<() => void>();

    const targets = moveAnchorIntoView(anchor);

    expect(targets.size).toBe(0);
    expect(container.scrollLeft).toBe(0);

    container.remove();
  });

  test("records the document when the scrolling element moves", () => {
    expect.hasAssertions();

    const anchor = document.createElement("button");
    document.body.append(anchor);
    setBox(anchor, DOCUMENT_ANCHOR_LEFT, DOCUMENT_ANCHOR_RIGHT);
    anchor.scrollIntoView = vi.fn(() => {
      document.documentElement.scrollLeft = 7;
    });
    Object.defineProperty(document, "scrollingElement", {
      configurable: true,
      value: document.documentElement,
    });

    const targets = moveAnchorIntoView(anchor);

    expect(targets.has(document.documentElement)).toBe(true);
    expect(targets.has(document)).toBe(true);

    anchor.remove();
  });
});
