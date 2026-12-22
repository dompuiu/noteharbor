import { describe, expect, test } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import tableColumnPanModule from "../../src/lib/table-column-pan";

const {
    COLUMN_PAN_THRESHOLD_PX,
    COLUMN_SCROLL_STEP,
    clampColumnScrollLeft,
    columnPanScrollLeft,
    isColumnPanShadowVisible,
    isColumnPanTarget,
  } = tableColumnPanModule,
  TABLE_MAX_SCROLL = 1000,
  START_SCROLL_LEFT = 100,
  PAN_RESULT_SCROLL_LEFT = 300,
  LOW_CLAMP_DELTA = -500,
  HIGH_CLAMP_DELTA = 500,
  DEEP_SCROLL_LEFT = 900,
  NEGATIVE_SCROLL_RANGE = -20,
  EXPECTED_DRAG_SCROLL_LEFT = 200,
  EXPECTED_COLUMN_SCROLL_STEP = 200,
  NEAR_MAX_SCROLL_LEFT = 950,
  DRAG_START_X = 500,
  DRAG_LEFT_X = 400,
  DRAG_RIGHT_X = 900,
  SHADOW_SCROLL_OFFSET = 40,
  hosts: HTMLElement[] = [],
  parseHtml = function parseHtml(html: string): Node[] {
    const parser = new DOMParser(),
      parsed = parser.parseFromString(html, "text/html");
    return [...parsed.body.childNodes];
  },
  mount = function mount(html: string): HTMLDivElement {
    const host = document.createElement("div");
    host.append(...parseHtml(html));
    document.body.append(host);
    hosts.push(host);
    return host;
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      while (hosts.length > 0) {
        hosts.pop()?.remove();
      }
    });
  };

describe("isColumnPanTarget", () => {
  test("lets rows, sort buttons and links start a pan", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const host = mount(
        '<table><tbody><tr class="table-row-link"><td>note</td>' +
          '<td><button class="sort-button">sort</button></td>' +
          '<td><a href="#">link</a></td></tr></tbody></table>',
      );

      expect(isColumnPanTarget(host.querySelector("td"))).toBe(true);
      expect(isColumnPanTarget(host.querySelector(".sort-button"))).toBe(true);
      expect(isColumnPanTarget(host.querySelector("a"))).toBe(true);
    });
  });

  test("keeps filter fields and the reorder handle out of the pan", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
});

describe("clampColumnScrollLeft", () => {
  test("pans within the scrollable range", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(
        clampColumnScrollLeft(
          START_SCROLL_LEFT,
          COLUMN_SCROLL_STEP,
          TABLE_MAX_SCROLL,
        ),
      ).toBe(PAN_RESULT_SCROLL_LEFT);
    });
  });

  test("clamps at both ends", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
  });

  test("treats a non-positive range as no movement", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(clampColumnScrollLeft(0, COLUMN_SCROLL_STEP, 0)).toBe(0);
      expect(
        clampColumnScrollLeft(0, -COLUMN_SCROLL_STEP, NEGATIVE_SCROLL_RANGE),
      ).toBe(0);
    });
  });
});

describe("columnPanScrollLeft", () => {
  test("dragging left advances the scroll offset", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(
        columnPanScrollLeft({
          clientX: DRAG_LEFT_X,
          max: TABLE_MAX_SCROLL,
          startScrollLeft: START_SCROLL_LEFT,
          startX: DRAG_START_X,
        }),
      ).toBe(EXPECTED_DRAG_SCROLL_LEFT);
    });
  });

  test("dragging right pulls the offset back and clamps at zero", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(
        columnPanScrollLeft({
          clientX: DRAG_RIGHT_X,
          max: TABLE_MAX_SCROLL,
          startScrollLeft: START_SCROLL_LEFT,
          startX: DRAG_START_X,
        }),
      ).toBe(0);
    });
  });

  test("never scrolls past the table's maximum", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(
        columnPanScrollLeft({
          clientX: 0,
          max: TABLE_MAX_SCROLL,
          startScrollLeft: NEAR_MAX_SCROLL_LEFT,
          startX: DRAG_RIGHT_X,
        }),
      ).toBe(TABLE_MAX_SCROLL);
    });
  });
});

describe("table column pan constants", () => {
  test("match the Viewer's pan step and pointer slop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(COLUMN_SCROLL_STEP).toBe(EXPECTED_COLUMN_SCROLL_STEP);
      expect(COLUMN_PAN_THRESHOLD_PX).toBe(2);
    });
  });
});

describe("isColumnPanShadowVisible", () => {
  test("draws nothing at the start of the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(isColumnPanShadowVisible(0)).toBe(false);
      expect(isColumnPanShadowVisible(1)).toBe(false);
    });
  });

  test("draws the pinned block's shadow once the columns have moved", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(isColumnPanShadowVisible(SHADOW_SCROLL_OFFSET)).toBe(true);
    });
  });

  test("treats a missing offset as not scrolled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(isColumnPanShadowVisible()).toBe(false);
    });
  });
});
