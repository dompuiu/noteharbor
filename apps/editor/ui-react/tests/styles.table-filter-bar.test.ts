import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
  atRule,
  expectAtRule,
  expectCssBlock,
  expectStyleMatches,
  expectStyleNotMatches,
  requireMatch,
  styles,
} = stylesSupport;

describe("table styles", () => {
  // The filters describe only the table, so they are the card's own head: the
  // Field leads, the chips take the space the controls leave, and the trailing
  // Cluster keeps the right edge of the field's line — the controls never drop
  // Below it, because the chips are the part allowed to move. Rail padding
  // Stays above the field's focus glow, which
  // `.table-shell { overflow: hidden }` would otherwise crop.
  test("the filter bar rides in the table card's rail", () => {
    expect.hasAssertions();

    expectCssBlock(/^\.table-rail\s*\{(?<declarations>[^}]*)\}/m, [
      {
        absent: [/overflow:\s*hidden/],
        group: 1,
        patterns: [
          /display:\s*grid/,
          /grid-template-areas:\s*"field chips actions"/,
          /grid-template-columns:\s*minmax\(280px,\s*400px\)\s+minmax\(0,\s*1fr\)\s+auto/,
          /align-items:\s*center/,
          /gap:\s*8px 12px/,
          /padding:\s*6px 10px/,
          /flex:\s*0 0 auto/,
          /border-bottom:\s*1px solid var\(--border\)/,
          /background:\s*var\(--surface-2\)/,
        ],
      },
    ]);
    expectStyleNotMatches([
      /^\.table-rail-identity/m,
      /^\.table-rail-title/m,
      /^\.table-rail-status/m,
    ]);
    expectCssBlock(/^\.table-rail-actions\s*\{(?<declarations>[^}]*)\}/m, [
      {
        group: 1,
        patterns: [
          /display:\s*flex/,
          /gap:\s*8px/,
          /grid-area:\s*actions/,
          /justify-self:\s*end/,
          /order:\s*3/,
        ],
      },
    ]);
    expectCssBlock(
      /^\.table-rail-actions \.button\s*\{(?<declarations>[^}]*)\}/m,
      [{ group: 1, patterns: [/gap:\s*6px/, /white-space:\s*nowrap/] }],
    );
    expectCssBlock(
      /\.table-rail-actions \[data-shortcut\]::after\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [/top:\s*calc\(100% \+ 8px\)/, /bottom:\s*auto/],
        },
      ],
    );
    expectCssBlock(/^\.table-filter-chips\s*\{(?<declarations>[^}]*)\}/m, [
      {
        absent: [/min-height/],
        group: 1,
        patterns: [
          /flex-wrap:\s*nowrap/,
          /grid-area:\s*chips/,
          /gap:\s*4px/,
          /margin:\s*0/,
        ],
      },
    ]);
    expectCssBlock(
      /^\.table-rail--chips-own-line\s*\{(?<declarations>[^}]*)\}/m,
      [
        {
          group: 1,
          patterns: [
            /grid-template-areas:\s*"field actions"\s+"chips chips"/,
            /grid-template-columns:\s*minmax\(280px,\s*400px\)\s+minmax\(0,\s*1fr\)/,
          ],
        },
      ],
    );
    expectStyleNotMatches([/\.toolbar-row--table-controls/]);
  });

  // The rail keeps its one line at every working width. The controls shed
  // Their words, then their controls, rather than wrapping; the chip line is
  // Outside these queries because it is always its own row.
  test("a narrow card sheds words before it wraps", () => {
    expect.hasAssertions();

    expectCssBlock(/^\.table-shell\s*\{(?<declarations>[^}]*)\}/m, [
      {
        group: 1,
        patterns: [
          /container-type:\s*inline-size/,
          /container-name:\s*table-shell/,
        ],
      },
    ]);
    expectAtRule("@container table-shell (max-width: 1279px)", [
      /\.table-find-toggle-label\s*\{[^}]*display:\s*none/,
      /\.table-find-toggle\s*\{[^}]*width:\s*36px/,
    ]);
    expectAtRule("@container table-shell (max-width: 959px)", [
      /\.table-rail-button-label\s*\{[^}]*display:\s*none/,
      /\.table-reset-toggle,\s*\.table-columns-toggle\s*\{[^}]*display:\s*none/,
      /\.table-rail-actions \.button\s*\{[^}]*width:\s*36px/,
    ]);

    expect(
      atRule(styles, "@container table-shell (max-width: 1079px)"),
    ).toBeUndefined();

    expectStyleNotMatches([
      /\.table-status-count/,
      /@container table-shell \(max-width: 1120px\)/,
      /@container table-shell \(max-width: 900px\)/,
    ]);
  });

  test("the row actions pin to the right edge with a mirrored shadow", () => {
    expect.hasAssertions();

    expectCssBlock(/^\.table-sticky-cell--end\s*\{(?<declarations>[^}]*)\}/m, [
      {
        group: 1,
        patterns: [
          /left:\s*auto/,
          /right:\s*var\(--table-sticky-right,\s*0px\)/,
          /background-color:\s*var\(--surface\)/,
        ],
      },
    ]);
    expectCssBlock(
      /^thead \.table-sticky-cell--end\s*\{(?<declarations>[^}]*)\}/m,
      [
        {
          group: 1,
          patterns: [/z-index:\s*5/, /background-color:\s*var\(--surface-3\)/],
        },
      ],
    );
    expectStyleMatches([
      /\.table-sticky-cell--end\.table-sticky-end-right::before\s*\{[^}]*left:\s*0/,
    ]);
    expectCssBlock(
      /\.table-scroll-x\.is-overflowing:not\(\.is-scrolled-end\)\s*\n\s*\.table-sticky-end-right::before\s*\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/box-shadow:\s*-6px 0 10px -6px/] }],
    );
  });

  test("the bulk pill extends the scroll range instead of hiding the last row", () => {
    expect.hasAssertions();

    const reserve = requireMatch(
      /^\.table-scroll-content\.has-bulk-bar\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(reserve).not.toBeNull();
    // 42px pill + 16px inset + 6px of air.
    expect(reserve[1]).toMatch(/padding-bottom:\s*64px/);
  });
});
