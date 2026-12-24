import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { atRule, requireMatch, styles } = stylesSupport;

describe("sidebar styles", () => {
  test("the pin toggle appears with the labels, never on the bare rail", () => {
    expect.hasAssertions();

    const pin = requireMatch(/\.sidebar-pin\s*\{(?<declarations>[^}]*)\}/);

    expect(pin).not.toBeNull();
    expect(pin[1]).toMatch(/display:\s*none/);
    expect(styles).toMatch(/\.sidebar-dock:hover \.sidebar-pin/);
    expect(styles).toMatch(/\.sidebar-dock\.sidebar-dock--open \.sidebar-pin/);
  });
});

// The app follows the window with no breakpoint-specific shell layout: a
// Narrow window shrinks the main area and the rail, and there is no
// Narrow-screen drawer to conflict with the "b" rail shortcut. The Note
// Editor's form grids do stack at a narrow width (see the note editor
// Suite); no width-based query may reach the shell.
describe("sidebar responsive shell", () => {
  test("width-based queries never reshape the shell", () => {
    expect.hasAssertions();

    const headers = requireMatch(/@media[^{]*\bwidth\b[^{]*\{/g);

    // The Note editor's one query exists; the shell stays out of all of them.
    expect(headers.length).toBeGreaterThan(0);

    for (const header of headers) {
      const block = atRule(styles, header);

      expect(block).not.toBeNull();
      expect(block).not.toMatch(/\.sidebar|drawer|app-shell|\.app-main|#root/);
    }
  });
});

describe("sidebar drawer selectors", () => {
  test("has no drawer, hamburger, or backdrop selectors", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(/drawer-open/);
    expect(styles).not.toMatch(/\.sidebar-hamburger/);
    expect(styles).not.toMatch(/\.sidebar-backdrop/);
  });
});
