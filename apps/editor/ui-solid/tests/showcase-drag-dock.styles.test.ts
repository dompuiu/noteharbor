import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";

const { styles } = stylesSourceModule,
  braceDelta = function braceDelta(character: string): number {
    if (character === "{") {
      return 1;
    }

    if (character === "}") {
      return -1;
    }

    return 0;
  },
  // `jsdom` cannot place a fixed element over a scrolling canvas, so the drag
  // Dock's contract is pinned over the stylesheet source: it floats, it never
  // Joins the flow, and only its chips take the pointer.
  scanBlock = function scanBlock(start: number): string {
    let depth = 0;

    for (
      let index = styles.indexOf("{", start);
      index < styles.length;
      index += 1
    ) {
      depth += braceDelta(styles[index]);

      if (depth === 0) {
        return styles.slice(start, index + 1);
      }
    }

    return "";
  },
  rule = function rule(selector: string): string {
    const start = styles.indexOf(`${selector} {`);

    if (start === -1) {
      return "";
    }

    return scanBlock(start);
  };

describe("showcase drag dock", () => {
  test("floats over the canvas instead of reserving a band in the flow", () => {
    expect.hasAssertions();

    const dock = rule(".showcase-drag-dock");

    expect(dock).toMatch(/position:\s*fixed/);
    expect(dock).not.toMatch(/(?:^|\n)\s*margin(?:-bottom)?:/);
    expect(styles).not.toMatch(/\.showcase-drag-bar\s*\{/);
  });

  test("lets the pointer through the text but not the level chips", () => {
    expect.hasAssertions();
    expect(rule(".showcase-drag-dock")).toMatch(/pointer-events:\s*none/);
    expect(rule(".showcase-drag-levels")).toMatch(/pointer-events:\s*auto/);
  });
});

describe("showcase drag drawer", () => {
  test("the drawer bridges the gap under its card", () => {
    expect.hasAssertions();

    const bridge = rule(".showcase-spring-drawer::before");

    expect(bridge).toMatch(/bottom:\s*100%/);
    expect(bridge).toMatch(/height:\s*8px/);
  });
});
