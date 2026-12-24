import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
    expectCssBlock,
    expectStyleMatches,
    expectStyleNotMatches,
    requireMatch,
    styles,
  } = stylesSupport,
  verifyTheScopedFieldMatchesTheColumnPart1 =
    function verifyTheScopedFieldMatchesTheColumnPart1(): void {
      expectCssBlock(/^\.table-search-input\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/height:\s*36px/] },
      ]);
      expectCssBlock(/^\.table-search--scoped\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /flex:\s*0 1 400px/,
            /width:\s*min\(400px,\s*100%\)/,
            /min-width:\s*280px/,
            /height:\s*36px/,
          ],
        },
      ]);
    },
  verifyTheScopedFieldMatchesTheColumnPart2 =
    function verifyTheScopedFieldMatchesTheColumnPart2(): void {
      expectCssBlock(/\.filter-input\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /min-height:\s*36px/,
            /padding:\s*0\s+10px/,
            /line-height:\s*normal/,
          ],
        },
      ]);
      expectCssBlock(
        /\.tags-filter-chips-scroll\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/min-height:\s*34px/] }],
      );
    },
  verifyTheScopedFieldMatchesTheColumnPart3 =
    function verifyTheScopedFieldMatchesTheColumnPart3(): void {
      expectCssBlock(
        /\.tags-filter-combobox \.tags-filter-input\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/min-height:\s*0/] }],
      );
    },
  verifyTheScopedFieldMatchesTheColumn =
    function verifyTheScopedFieldMatchesTheColumn(): void {
      verifyTheScopedFieldMatchesTheColumnPart1();
      verifyTheScopedFieldMatchesTheColumnPart2();
      verifyTheScopedFieldMatchesTheColumnPart3();
    },
  verifyEverySelectWearsTheTagFieldPart1 =
    function verifyEverySelectWearsTheTagFieldPart1(): void {
      expectCssBlock(/^\.select-wrap\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /display:\s*flex/,
            /min-height:\s*36px/,
            /border:\s*1px solid var\(--border-control\)/,
            /border-radius:\s*var\(--radius-control\)/,
            /background:\s*var\(--surface\)/,
          ],
        },
      ]);
    },
  verifyEverySelectWearsTheTagFieldPart2 =
    function verifyEverySelectWearsTheTagFieldPart2(): void {
      expectCssBlock(
        /^\.select-wrap \.select-input\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            group: 1,
            patterns: [
              /border:\s*0/,
              /background:\s*transparent/,
              /padding:\s*3px 2px 3px 10px/,
            ],
          },
        ],
      );
    },
  verifyEverySelectWearsTheTagFieldPart3 =
    function verifyEverySelectWearsTheTagFieldPart3(): void {
      expectStyleMatches([
        /\.select-toggle\s*\{\s*margin-right:\s*6px/,
        /\.tag-suggestions-toggle:hover\s*\{\s*background:\s*var\(--accent-soft\)/,
      ]);
    },
  verifyEverySelectWearsTheTagField =
    function verifyEverySelectWearsTheTagField(): void {
      verifyEverySelectWearsTheTagFieldPart1();
      verifyEverySelectWearsTheTagFieldPart2();
      verifyEverySelectWearsTheTagFieldPart3();
    },
  verifyTheIdleHintTakesTheChipsPart1 =
    function verifyTheIdleHintTakesTheChipsPart1(): void {
      expectCssBlock(/^\.table-filter-hint\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /grid-area:\s*chips/,
            /min-width:\s*0/,
            /white-space:\s*nowrap/,
            /overflow:\s*hidden/,
          ],
        },
      ]);
      expectStyleMatches([
        /^\.table-filter-hint > span\s*\{[^}]*text-overflow:\s*ellipsis/m,
      ]);
    },
  verifyTheIdleHintTakesTheChipsPart2 =
    function verifyTheIdleHintTakesTheChipsPart2(): void {
      expectStyleNotMatches([
        /\.table-filter-help/,
        /\.table-filter-menu--note/,
      ]);
    },
  verifyTheIdleHintTakesTheChipsPart3 =
    function verifyTheIdleHintTakesTheChipsPart3(): void {
      expectCssBlock(
        /^\.table-filter-or,\s*\.table-filter-and\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            absent: [/font-style:\s*italic/, /text-transform:\s*uppercase/],
            group: 1,
            patterns: [
              /color:\s*var\(--text-muted\)/,
              /font-size:\s*0\.6875rem/,
              /font-weight:\s*600/,
              /letter-spacing:\s*0\.06em/,
            ],
          },
        ],
      );
    },
  verifyTheIdleHintTakesTheChips =
    function verifyTheIdleHintTakesTheChips(): void {
      verifyTheIdleHintTakesTheChipsPart1();
      verifyTheIdleHintTakesTheChipsPart2();
      verifyTheIdleHintTakesTheChipsPart3();
    },
  verifyTheFilterModeControlIsAPart1 =
    function verifyTheFilterModeControlIsAPart1(): void {
      expectCssBlock(/^\.table-filter-mode\s*\{(?<declarations>[^}]*)\}/m, [
        {
          absent: [/background:\s*var\(--tag-bg\)/],
          group: 1,
          patterns: [
            /cursor:\s*pointer/,
            /font-size:\s*0\.6875rem/,
            /font-weight:\s*600/,
          ],
        },
      ]);
      expectCssBlock(
        /^\.table-filter-mode-icon\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/width:\s*10px/, /height:\s*10px/] }],
      );
    },
  verifyTheFilterModeControlIsAPart2 =
    function verifyTheFilterModeControlIsAPart2(): void {
      expectCssBlock(
        /^\.table-filter-mode:hover\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/color:\s*var\(--accent-strong\)/] }],
      );
      expectCssBlock(
        /^\.table-filter-mode:focus-visible\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/outline:\s*2px solid var\(--accent\)/] }],
      );
    },
  verifyTheFilterModeControlIsA =
    function verifyTheFilterModeControlIsA(): void {
      verifyTheFilterModeControlIsAPart1();
      verifyTheFilterModeControlIsAPart2();
    };

describe("table styles 1", () => {
  test("a filled column filter stands out with the accent border", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.filter-input--active/);
    expect(styles).toMatch(/\.tags-filter-combobox:has\(\.tags-filter-chip\)/);
  });
});

// The scoped filter field is table chrome now, so it sits on the same 36px
// Band as the column filters instead of the old 40px toolbar bar. It is a
// Fixed 400px: the rail's primary control, so neither the hint's length nor
// The trailing cluster decides its width.
describe("table styles 2", () => {
  test("the scoped field matches the column filters' height and flex basis", () => {
    expect.hasAssertions();

    verifyTheScopedFieldMatchesTheColumn();
  });
});

// Every select is the "Add a tag" combobox, so the four selects across the
// Editor share one box, one chevron and one option list — never a native
// Control or a second, drifting menu style.
describe("table styles 3", () => {
  test("every select wears the tag field's combobox chrome", () => {
    expect.hasAssertions();

    verifyEverySelectWearsTheTagField();
  });
});

// The placeholder takes the same AA tone as every other quiet field. The
// Prototype's lighter hint tone measured 2.34:1 on this ground.
describe("table styles 4", () => {
  test("the filter input placeholder uses the AA-safe tone", () => {
    expect.hasAssertions();

    const placeholder = requireMatch(
      /^\.table-search-input::placeholder\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(placeholder).not.toBeNull();
    expect(placeholder[1]).toMatch(/color:\s*var\(--text-faint\)/);
    expect(styles).not.toMatch(
      /\.table-search--scoped \.table-search-input::placeholder/,
    );
    expect(styles).not.toMatch(/--text-hint/);
    expect(styles).not.toMatch(/\.table-filter-chips-empty/);
  });
});

// The idle rule teaches the commit model in the chips' own slot and keeps
// The rail to one line by truncating. The connectors stay one role.
describe("table styles 5", () => {
  test("the idle hint takes the chips' cell and the connectors keep one voice", () => {
    expect.hasAssertions();

    verifyTheIdleHintTakesTheChips();
  });
});

// The commit mode lives inside the field as a pointer button, not a chip:
// Hover turns it accent red and keyboard focus repeats the app's 2px ring.
describe("table styles 6", () => {
  test("the filter mode control is a pointer button with a hover and focus ring", () => {
    expect.hasAssertions();

    verifyTheFilterModeControlIsA();
  });
});
