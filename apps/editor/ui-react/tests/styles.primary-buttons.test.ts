import { describe, expect, test } from "vitest";
import path from "node:path";
import { readFileSync } from "node:fs";
import stylesSupport from "./styles-support";

const {
    expectCssBlock,
    expectStyleMatches,
    expectValueMatches,
    expectValueNotMatches,
    requireMatch,
    styles,
  } = stylesSupport,
  verifyButtonStates = function verifyButtonStates(): void {
    const states = {
      "": "--accent-strong",
      ":active": "--accent-strong-active",
      ":hover": "--accent-strong-hover",
    };
    for (const [state, token] of Object.entries(states)) {
      const rule = requireMatch(
        new RegExp(`^\\.button-primary${state}\\s*\\{([^}]*)\\}`, "m"),
      );

      expect(rule).not.toBeNull();

      expectValueMatches(rule[1], [
        new RegExp(`background:\\s*var\\(${token}\\)`),
        new RegExp(`border-color:\\s*var\\(${token}\\)`),
      ]);
      expectValueNotMatches(rule[1], [/var\(--accent\)/, /#e60000/]);
    }
  },
  verifyTheDeepRedRampDefinesRest =
    function verifyTheDeepRedRampDefinesRest(): void {
      expectStyleMatches([
        /--accent-strong:\s*#b80000/,
        /--accent-strong-hover:\s*#cc0000/,
        /--accent-strong-active:\s*#990000/,
      ]);
      verifyButtonStates();
    },
  verifyNoSidebarRuleBorrowsTheApp =
    function verifyNoSidebarRuleBorrowsTheApp(): void {
      const sidebarRules: RegExpMatchArray[] = [];

      for (const rule of styles.matchAll(
        /^\.sidebar[^{]*\{(?<declarations>[^}]*)\}/gm,
      )) {
        sidebarRules.push(rule);
      }

      expect(sidebarRules.length).toBeGreaterThan(0);

      for (const rule of sidebarRules) {
        expect(rule[1]).not.toMatch(/var\(--accent\)/);
      }

      expect(styles).toMatch(
        /\.sidebar-mark\s*\{[^}]*background:\s*var\(--rail-accent\)/,
      );
    },
  verifyAPendingDraftKeepsItsHairlinePart1 =
    function verifyAPendingDraftKeepsItsHairlinePart1(): void {
      expectCssBlock(/\.sidebar-link--pending\s*\{(?<declarations>[^}]*)\}/, [
        {
          absent: [/color:/],
          group: 1,
          patterns: [/outline:\s*1px dashed var\(--rail-control-border\)/],
        },
      ]);
      expectStyleMatches([
        /\.sidebar-link--pending:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--rail-accent\)/,
      ]);
    },
  verifyAPendingDraftKeepsItsHairlinePart2 =
    function verifyAPendingDraftKeepsItsHairlinePart2(): void {
      expectCssBlock(
        /\.sidebar-link--pending \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/font-style:\s*italic/, /font-synthesis:\s*style/],
          },
        ],
      );
    },
  verifyAPendingDraftKeepsItsHairline =
    function verifyAPendingDraftKeepsItsHairline(): void {
      verifyAPendingDraftKeepsItsHairlinePart1();
      verifyAPendingDraftKeepsItsHairlinePart2();
    };

// One primary treatment for the whole app: the deep red at rest, one step
// Brighter on hover, one darker while pressed. Add note used to carry this
// Ramp in a bespoke class; folding it into `.button-primary` is what keeps
// Every other primary call site on the same red.

describe("primary buttons 1", () => {
  test("the deep red ramp defines rest, hover and pressed steps", () => {
    expect.hasAssertions();

    verifyTheDeepRedRampDefinesRest();
  });
});

// Navigation moved with the app accent: the active edge is deep red too.
describe("primary buttons 2", () => {
  test("an active nav link wears the app accent", () => {
    expect.hasAssertions();

    const navActive = requireMatch(
      /^\.nav-link\.active\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(navActive).not.toBeNull();
    expect(navActive[1]).toMatch(/background:\s*var\(--accent\)/);
    expect(navActive[1]).toMatch(/border-color:\s*var\(--accent\)/);
  });
});

// Outside the rail, the accent itself is the deep red, so focus rings,
// Selection, search and the bulk bar all match the primary pill.
describe("primary buttons 3", () => {
  test("the app accent is the deep red and the rail keeps brand red", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--accent:\s*var\(--accent-strong\)/);
    expect(styles).toMatch(/--rail-accent:\s*#e60000/);
    expect(styles).toMatch(
      /--rail-action-wash:\s*rgba\(230,\s*0,\s*0,\s*0\.2\)/,
    );
    // Brand red also survives on dark surfaces, where the deep red would go
    // Muddy against slate ink.
    expect(styles).toMatch(/--on-dark-accent:\s*#e60000/);
  });
});

// The rail's own rules read only the rail tokens, so retinting the app
// Accent can never drag the sidebar along with it.
describe("primary buttons 4", () => {
  test("no sidebar rule borrows the app accent", () => {
    expect.hasAssertions();

    verifyNoSidebarRuleBorrowsTheApp();
  });
});

// A draft row must stay distinguishable from a saved one, and its dashed
// Hairline shares the outline slot, so keyboard focus needs its ring back.
describe("primary buttons 5", () => {
  test("a pending draft keeps its hairline and a visible focus ring", () => {
    expect.hasAssertions();

    verifyAPendingDraftKeepsItsHairline();
  });
});

// Add note is just another primary button now: no bespoke class survives in
// The CSS or in the markup.
describe("primary buttons 6", () => {
  test("add note wears the shared primary class", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(/\.table-add-note/);

    const table = readFileSync(
        path.join(process.cwd(), "src", "components", "notes-table.tsx"),
        "utf8",
      ),
      button = readFileSync(
        path.join(process.cwd(), "src", "components", "add-note-button.tsx"),
        "utf8",
      );

    expect(table).not.toMatch(/table-add-note/);
    expect(button).toMatch(
      /aria-label="Add note"[\s\S]{0,200}?className="button button-primary"/,
    );
  });
});

// A toast floats over the screen, so it earns the lifted shadow the design
// Reserves for chrome that leaves the page.
describe("message styles 1", () => {
  test("a toast floats on the lifted shadow", () => {
    expect.hasAssertions();

    const toast = styles.slice(
      styles.indexOf(".toast {"),
      styles.indexOf(".toast--success"),
    );

    expect(toast).toMatch(/position:\s*fixed/);
    expect(toast).toMatch(/box-shadow:\s*var\(--shadow-md\)/);
    expect(toast).toMatch(
      /border-left:\s*3px solid var\(--toast-accent,\s*var\(--accent\)\)/,
    );
  });
});

// Floating and inline messages wear the same semantic edge: the tone is
// Named by one token, never by a second colour written at the call site.
describe("message styles 2", () => {
  test("toasts and inline messages share the semantic edge", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.toast--danger\s*\{[^}]*--toast-accent:\s*var\(--danger\)/,
    );
    expect(styles).toMatch(
      /\.toast--success\s*\{[^}]*--toast-accent:\s*var\(--success\)/,
    );
    expect(styles).toMatch(
      /\.error-text\s*\{[^}]*border-left:\s*3px solid var\(--danger\)/,
    );
    expect(styles).toMatch(
      /\.warning-text\s*\{[^}]*border-left:\s*3px solid var\(--warning\)/,
    );
    expect(styles).toMatch(
      /\.showcase-error\s*\{[^}]*border-left:\s*3px solid var\(--danger\)/,
    );
  });
});
