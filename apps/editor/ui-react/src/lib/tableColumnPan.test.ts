import { afterEach, describe, expect, test } from "vitest";
import {
  COLUMN_PAN_THRESHOLD_PX,
  COLUMN_SCROLL_STEP,
  clampColumnScrollLeft,
  columnPanScrollLeft,
  isColumnPanShadowVisible,
  isColumnPanTarget,
} from "./tableColumnPan";

const TABLE_MAX_SCROLL = 1000;
const START_SCROLL_LEFT = 100;
const PAN_RESULT_SCROLL_LEFT = 300;
const LOW_CLAMP_DELTA = -500;
const HIGH_CLAMP_DELTA = 500;
const DEEP_SCROLL_LEFT = 900;
const NEGATIVE_SCROLL_RANGE = -20;
const EXPECTED_DRAG_SCROLL_LEFT = 200;
const EXPECTED_COLUMN_SCROLL_STEP = 200;
const NEAR_MAX_SCROLL_LEFT = 950;
const DRAG_START_X = 500;
const DRAG_LEFT_X = 400;
const DRAG_RIGHT_X = 900;
const SHADOW_SCROLL_OFFSET = 40;

const hosts: HTMLElement[] = [];

function mount(html: string): HTMLDivElement {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  hosts.push(host);
  return host;
}

afterEach(() => {
  while (hosts.length > 0) {
    hosts.pop()?.remove();
  }
});

describe("isColumnPanTarget", () => {
  test("lets rows, sort buttons and links start a pan", () => {
    const host = mount(
      '<table><tbody><tr class="table-row-link"><td>note</td>' +
        '<td><button class="sort-button">sort</button></td>' +
        '<td><a href="#">link</a></td></tr></tbody></table>',
    );

    expect(isColumnPanTarget(host.querySelector("td"))).toBe(true);
    expect(isColumnPanTarget(host.querySelector(".sort-button"))).toBe(true);
    expect(isColumnPanTarget(host.querySelector("a"))).toBe(true);
  });

  test("keeps filter fields and the reorder handle out of the pan", () => {
    const host = mount(
      '<div><input class="filter-input" />' +
        "<textarea></textarea>" +
        '<button class="drag-handle" draggable="true"></button>' +
        '<span contenteditable="true"></span></div>',
    );

    expect(isColumnPanTarget(host.querySelector("input"))).toBe(false);
    expect(isColumnPanTarget(host.querySelector("textarea"))).toBe(false);
    expect(isColumnPanTarget(host.querySelector(".drag-handle"))).toBe(false);
    expect(isColumnPanTarget(host.querySelector("[contenteditable]"))).toBe(
      false,
    );
  });
});

describe("clampColumnScrollLeft", () => {
  test("pans within the scrollable range", () => {
    expect(
      clampColumnScrollLeft(
        START_SCROLL_LEFT,
        COLUMN_SCROLL_STEP,
        TABLE_MAX_SCROLL,
      ),
    ).toBe(PAN_RESULT_SCROLL_LEFT);
  });

  test("clamps at both ends", () => {
    expect(
      clampColumnScrollLeft(
        START_SCROLL_LEFT,
        LOW_CLAMP_DELTA,
        TABLE_MAX_SCROLL,
      ),
    ).toBe(0);
    expect(
      clampColumnScrollLeft(
        DEEP_SCROLL_LEFT,
        HIGH_CLAMP_DELTA,
        TABLE_MAX_SCROLL,
      ),
    ).toBe(TABLE_MAX_SCROLL);
  });

  test("treats a non-positive range as no movement", () => {
    expect(clampColumnScrollLeft(0, COLUMN_SCROLL_STEP, 0)).toBe(0);
    expect(
      clampColumnScrollLeft(0, -COLUMN_SCROLL_STEP, NEGATIVE_SCROLL_RANGE),
    ).toBe(0);
  });
});

describe("columnPanScrollLeft", () => {
  test("dragging left advances the scroll offset", () => {
    expect(
      columnPanScrollLeft({
        startScrollLeft: START_SCROLL_LEFT,
        startX: DRAG_START_X,
        clientX: DRAG_LEFT_X,
        max: TABLE_MAX_SCROLL,
      }),
    ).toBe(EXPECTED_DRAG_SCROLL_LEFT);
  });

  test("dragging right pulls the offset back and clamps at zero", () => {
    expect(
      columnPanScrollLeft({
        startScrollLeft: START_SCROLL_LEFT,
        startX: DRAG_START_X,
        clientX: DRAG_RIGHT_X,
        max: TABLE_MAX_SCROLL,
      }),
    ).toBe(0);
  });

  test("never scrolls past the table's maximum", () => {
    expect(
      columnPanScrollLeft({
        startScrollLeft: NEAR_MAX_SCROLL_LEFT,
        startX: DRAG_RIGHT_X,
        clientX: 0,
        max: TABLE_MAX_SCROLL,
      }),
    ).toBe(TABLE_MAX_SCROLL);
  });
});

describe("table column pan constants", () => {
  test("match the Viewer's pan step and pointer slop", () => {
    expect(COLUMN_SCROLL_STEP).toBe(EXPECTED_COLUMN_SCROLL_STEP);
    expect(COLUMN_PAN_THRESHOLD_PX).toBe(2);
  });
});

describe("isColumnPanShadowVisible", () => {
  test("draws nothing at the start of the table", () => {
    expect(isColumnPanShadowVisible(0)).toBe(false);
    expect(isColumnPanShadowVisible(1)).toBe(false);
  });

  test("draws the pinned block's shadow once the columns have moved", () => {
    expect(isColumnPanShadowVisible(SHADOW_SCROLL_OFFSET)).toBe(true);
  });

  test("treats a missing offset as not scrolled", () => {
    expect(isColumnPanShadowVisible(undefined)).toBe(false);
    expect(isColumnPanShadowVisible(null)).toBe(false);
  });
});
