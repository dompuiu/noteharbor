import { describe, expect, test } from "vitest";
import path from "node:path";
import { readFileSync } from "node:fs";
import stylesSourceModule from "./support/styles-source";

// `jsdom` cannot resolve `:hover` from a stylesheet, so the hover rule is
// Pinned here as a static contract over the source instead of a rendered
// Assertion.

// Returns the whole at-rule body (nested rules included) that starts at
// `header`, so a container query's contents can be asserted without trusting
// Where the file happens to end it.
interface MatchView {
  readonly [index: number]: string | undefined;
  readonly index?: number;
  readonly input?: string;
  readonly length: number;
}

interface MatchGroupExpectation {
  readonly absent?: readonly Readonly<RegExp>[];
  readonly group: number;
  readonly patterns?: readonly Readonly<RegExp>[];
}

const { STYLE_FILES, styles } = stylesSourceModule,
  findAtRuleEnd = function findAtRuleEnd(
    source: string,
    start: number,
  ): number | undefined {
    let depth = 0;

    for (
      let index = source.indexOf("{", start);
      index < source.length;
      index += 1
    ) {
      if (source[index] === "{") {
        depth += 1;
      } else if (source[index] === "}") {
        depth -= 1;

        if (depth === 0) {
          return index;
        }
      }
    }

    return undefined;
  },
  atRule = function atRule(source: string, header: string): string | undefined {
    const start = source.indexOf(header);

    if (start === -1) {
      return undefined;
    }

    {
      const end = findAtRuleEnd(source, start);

      if (end === undefined) {
        return undefined;
      }

      return source.slice(start, end + 1);
    }
  },
  requireMatch = function requireMatch(
    pattern: Readonly<RegExp>,
  ): RegExpMatchArray {
    const match = styles.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${pattern.source}`);
    }

    return match;
  },
  expectValueMatches = function expectValueMatches(
    value: string | MatchView | undefined,
    patterns: readonly Readonly<RegExp>[],
  ): void {
    for (const pattern of patterns) {
      expect(value).toMatch(pattern);
    }
  },
  expectValueNotMatches = function expectValueNotMatches(
    value: string | MatchView | undefined,
    patterns: readonly Readonly<RegExp>[],
  ): void {
    if (value === undefined) {
      throw new Error("Expected a value to check against absent patterns.");
    }

    for (const pattern of patterns) {
      expect(value).not.toMatch(pattern);
    }
  },
  expectStyleMatches = function expectStyleMatches(
    patterns: readonly Readonly<RegExp>[],
  ): void {
    expectValueMatches(styles, patterns);
  },
  expectStyleNotMatches = function expectStyleNotMatches(
    patterns: readonly Readonly<RegExp>[],
  ): void {
    expectValueNotMatches(styles, patterns);
  },
  verifyMatch = function verifyMatch(
    match: MatchView,
    expectations: readonly MatchGroupExpectation[],
  ): void {
    expect(match).not.toBeNull();

    for (const expectation of expectations) {
      if (expectation.patterns) {
        expectValueMatches(match[expectation.group], expectation.patterns);
      }
      if (expectation.absent) {
        expectValueNotMatches(match[expectation.group], expectation.absent);
      }
    }
  },
  expectCssBlock = function expectCssBlock(
    pattern: Readonly<RegExp>,
    expectations: readonly MatchGroupExpectation[] = [],
  ): RegExpMatchArray {
    const match = requireMatch(pattern);
    verifyMatch(match, expectations);
    return match;
  },
  expectAtRule = function expectAtRule(
    header: string,
    patterns: readonly Readonly<RegExp>[],
    absent: readonly Readonly<RegExp>[] = [],
  ): void {
    const block = atRule(styles, header);

    expect(block, header).toBeDefined();

    expectValueMatches(block, patterns);
    expectValueNotMatches(block, absent);
  },
  boxSides = function boxSides(
    block: string,
    property: string,
  ): readonly number[] {
    const pattern = new RegExp(`${property}:\\s*([^;]+);`),
      value = pattern.exec(block)?.[1];

    if (value === undefined) {
      throw new Error(`Expected ${property} on the rule`);
    }

    {
      const [top, right = top, bottom = top, left = right] = value
        .trim()
        .split(/\s+/)
        .map((part) => Number(/-?\d+(?:\.\d+)?/.exec(part)?.[0]));

      return [top, right, bottom, left];
    }
  },
  expectScrollingBodyReservesRing = function expectScrollingBodyReservesRing(
    selector: string,
    outline: number,
    offset: number,
  ): void {
    const body = requireMatch(
      new RegExp(
        // eslint-disable-next-line unicorn/prefer-string-raw -- literal replacement satisfies unicorn-js/no-unsafe-string-replacement
        `^${selector.replaceAll(".", "\\.")}\\s*\\{([^}]*)\\}`,
        "m",
      ),
    );

    expect(body, selector).not.toBeNull();
    expect(body[1], selector).toMatch(/overflow-y:\s*auto/);

    {
      const padding = boxSides(body[1], "padding"),
        margin = boxSides(body[1], "margin");
      for (const value of padding) {
        expect(value, `${selector} padding`).toBeGreaterThanOrEqual(
          outline + offset,
        );
      }

      // The negative margin cancels the padding, so nothing moves.
      expect(margin, `${selector} margin`).toStrictEqual(
        padding.map((value) => -value),
      );
    }
  },
  roomPalette = function roomPalette(): RegExpMatchArray {
    return requireMatch(
      /\.slideshow-screen--overlay,\s*\n\.image-popover-overlay\s*\{(?<declarations>[^}]*)\}/,
    );
  },
  registerTableRowSurfaceStyles =
    function registerTableRowSurfaceStyles(): void {
      test("defines the zebra row tint token", () => {
        expect.hasAssertions();
        expect(styles).toMatch(
          /--row-zebra:\s*rgba\(37,\s*40,\s*43,\s*0\.035\)/,
        );
      });

      test("odd rows carry the zebra tint", () => {
        expect.hasAssertions();
        expect(styles).toMatch(
          /\.table-row-link--zebra\s*\{\s*background:\s*var\(--row-zebra\)/,
        );
      });

      // Selected rows sit a shade stronger than the hover wash (0.09 against
      // 0.07). The accent edge and the checkbox still carry the selection state.
      test("the selected row tint is darker than the hover tint", () => {
        expect.hasAssertions();
        expect(styles).toMatch(
          /--row-selected:\s*rgba\(184,\s*0,\s*0,\s*0\.09\)/,
        );
        expect(styles).toMatch(
          /--accent-soft:\s*rgba\(184,\s*0,\s*0,\s*0\.07\)/,
        );
      });

      // Selection is painted on the cells and outranks the zebra stripe and the
      // Hover/focus/active wash.
      test("a selected row carries the accent tint", () => {
        expect.hasAssertions();
        expect(styles).toMatch(
          /\.table-row-link--selected > td\s*\{\s*background-color:\s*var\(--row-selected\)/,
        );
      });

      // Interaction states replace the stripe instead of stacking on it, so a
      // Hovered or focused striped row matches a plain one and its pinned columns.
      // Selection is one of those states.
      describe("hover, focus, the cursor and selection drop the zebra stripe", () => {
        test("interaction states include hover, focus, the keyboard cursor and selection", () => {
          expect.hasAssertions();

          const states = requireMatch(
            /\.table-row-link--zebra:hover,\s*\n[\s\S]*?\{(?<declarations>[^}]*)\}/,
          );

          expect(states).not.toBeNull();
          expect(states[0]).toMatch(/:focus-visible/);
          expect(states[0]).toMatch(/:has\(:focus-visible\)/);
          expect(states[0]).toMatch(/\.table-row-link--active/);
          expect(states[0]).toMatch(/\.table-row-link--selected/);
        });

        test("interaction states drop the zebra stripe to a transparent ground", () => {
          expect.hasAssertions();

          const states = requireMatch(
            /\.table-row-link--zebra:hover,\s*\n[\s\S]*?\{(?<declarations>[^}]*)\}/,
          );

          expect(states).not.toBeNull();
          expect(states[1]).toMatch(/background:\s*transparent/);
        });
      });

      // A selected row must not lose its wash when the pointer or keyboard cursor
      // Arrives: the selection tint stays, while the cursor adds its own ring.
      test("a selected row keeps its tint on hover, focus and the keyboard cursor", () => {
        expect.hasAssertions();

        expectCssBlock(
          /\.table-row-link--selected:hover > td,[\s\S]*?\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 0,
              patterns: [
                /:focus-visible/,
                /:has\(:focus-visible\)/,
                /\.table-row-link--active/,
              ],
            },
            {
              group: 1,
              patterns: [/background-color:\s*var\(--row-selected\)/],
            },
          ],
        );

        expectCssBlock(
          /\.table-row-link--selected:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
          [
            { group: 0, patterns: [/\.table-row-link--active/] },
            {
              group: 1,
              patterns: [
                /background-color:\s*var\(--surface\)/,
                /linear-gradient\(var\(--row-selected\)/,
              ],
            },
          ],
        );
      });

      // A hovered zebra row must not paint a different tint on the pinned block
      // Than on the scrolling cells: the stripe is cleared on the row, so the
      // Pinned cells only lay the accent wash over the opaque surface. A stripe
      // Repeated here would make hovered striped rows darker than plain ones.
      describe("hover, focus and the cursor paint one tint on every cell", () => {
        test("hover, focus and the cursor share the pinned row's state selectors", () => {
          expect.hasAssertions();

          const pinned = requireMatch(
            /\.table-row-link:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
          );

          expect(pinned).not.toBeNull();
          expect(pinned[0]).toMatch(/:focus-visible/);
          expect(pinned[0]).toMatch(/:has\(:focus-visible\)/);
          expect(pinned[0]).toMatch(/\.table-row-link--active/);
        });

        test("the pinned cells paint one tint and no zebra stripe", () => {
          expect.hasAssertions();

          const pinned = requireMatch(
            /\.table-row-link:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
          );

          expect(pinned).not.toBeNull();
          expect(pinned[1]).toMatch(/background-color:\s*var\(--surface\)/);
          expect(pinned[1]).toMatch(
            /linear-gradient\(var\(--accent-soft\),\s*var\(--accent-soft\)\)/,
          );
          expect(pinned[1]).not.toMatch(/--row-zebra/);

          // No state-specific pinned rule may reintroduce the stripe.
          expect(styles).not.toMatch(
            /\.table-row-link--zebra:hover > \.table-sticky-cell/,
          );
        });
      });

      // The accent edge marks the row's outer left edge. It lives on the drag
      // Cell's `::before`, not the checkbox cell, and the drag cell pins so the
      // Edge stays put while the columns pan. The handle paints an opaque surface
      // Over the whole cell, so the edge is a pseudo-element stacked above it,
      // Outside the interaction rules and never in the way of the drag target.
      // Keeping it off `::after` leaves the end-of-block divider untouched on
      // Selected rows.
      test("the selected edge sits on the pinned drag cell above the handle", () => {
        expect.hasAssertions();

        expectCssBlock(/td\.drag-cell\s*\{(?<declarations>[^}]*)\}/, [
          { group: 1, patterns: [/position:\s*sticky/] },
        ]);
        expectCssBlock(
          /\.table-row-link--selected > td\.drag-cell::before,[\s\S]*?\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /content:\s*""/,
                /position:\s*absolute/,
                /inset:\s*0/,
                /z-index:\s*1/,
                /pointer-events:\s*none/,
              ],
            },
          ],
        );
        expectCssBlock(
          /\.table-row-link--selected > td\.drag-cell::before\s*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /linear-gradient\(var\(--accent\),\s*var\(--accent\)\)\s*left\s*\/\s*3px\s+100%/,
              ],
            },
          ],
        );
        expectStyleNotMatches([
          /\.table-row-link--selected > td\.drag-cell::after/,
        ]);
        expectStyleMatches([
          /\.table-sticky-cell\.table-sticky-end::after\s*\{[^}]*right:\s*0;[^}]*width:\s*1px;[^}]*background:\s*var\(--border-soft\)/,
        ]);
        expectStyleNotMatches([
          /\.table-sticky-cell::after\s*\{/,
          /\.table-sticky-lead/,
        ]);
      });

      // Keyboard focus on a row checkbox is a halo behind the box, not an offset
      // Outline around it. The native control paints a square white background
      // Behind its rounded border, so those corners would show as notches inside
      // The halo; clipping the control removes them, and the halo is painted on
      // The cell because `clip-path` would clip a shadow on the input.
      test("the row checkbox draws focus as a clipped halo on the cell", () => {
        expect.hasAssertions();

        expectCssBlock(
          /\.table-sticky-cell\.align-center > input\[type="checkbox"\]\s*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [/clip-path:\s*inset\(0 round 4px\)/, /z-index:\s*1/],
            },
          ],
        );
        expectCssBlock(
          /\.table-sticky-cell\.align-center:has\(> input\[type="checkbox"\]\)\s*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [/line-height:\s*0/, /cursor:\s*pointer/],
            },
          ],
        );
        expectCssBlock(
          /\.table-sticky-cell\.align-center > input\[type="checkbox"\]:focus-visible\s*\{(?<declarations>[^}]*)\}/,
          [{ group: 1, patterns: [/outline:\s*none/] }],
        );
        expectCssBlock(
          /\.table-sticky-cell\.align-center:has\(\s*>\s*input\[type="checkbox"\]:focus-visible\s*\)::before\s*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /position:\s*absolute/,
                /background:\s*var\(--accent-halo\)/,
                /pointer-events:\s*none/,
              ],
            },
          ],
        );
      });

      // The bulk bar is an overlay, not a layout band: it reserves no flex slot,
      // So showing it never pushes the scroller or leaves a gap below the table.
      // The shell is its containing block, so the pill stays inside the card.
      test("the bulk bar floats over the rows inside the table shell", () => {
        expect.hasAssertions();

        expectStyleMatches([
          /\.table-shell\s*\{[^}]*position:\s*relative/,
          /\.table-shell\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column/,
        ]);
        expectCssBlock(/\.table-bulk-bar\s*\{(?<declarations>[^}]*)\}/, [
          {
            group: 1,
            patterns: [
              /position:\s*absolute/,
              /bottom:/,
              /left:\s*50%/,
              /transform:\s*translateX\(-50%\)/,
            ],
          },
        ]);
        expectCssBlock(
          /\.table-bulk-bar-separator\s*\{(?<declarations>[^}]*)\}/,
          [{ group: 1, patterns: [/width:\s*1px/] }],
        );
        expectCssBlock(
          /\.table-bulk-bar \.table-bulk-bar-clear\s*\{(?<declarations>[^}]*)\}/,
          [{ group: 1, patterns: [/width:\s*30px/, /padding:\s*0/] }],
        );
      });
    },
  registerTableChromeStyles = function registerTableChromeStyles(): void {
    test("the overlay scrollbar stays inside the rows viewport", () => {
      expect.hasAssertions();
      expect(styles).toMatch(/\.table-viewport\s*\{[^}]*position:\s*relative/);
    });

    // The gutter must be one column size shared by the header and body rows:
    // A body row without a trailing gutter cell leaves its zebra/selected tint
    // Short of the scrollbar. `jsdom` cannot paint this (the vertical scrollbar
    // Only appears from measured heights, which `jsdom` reports as zero), so the
    // Contract lives in the stylesheet instead of a rendered assertion.
    test("the scrollbar gutter keeps one cell size for header and body", () => {
      expect.hasAssertions();

      const gutter = requireMatch(
        /\.table-gutter-cell\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(gutter).not.toBeNull();
      expect(gutter[1]).toMatch(/width:\s*14px/);
      expect(gutter[1]).toMatch(/min-width:\s*14px/);
      expect(gutter[1]).toMatch(/max-width:\s*14px/);
      expect(gutter[1]).toMatch(/padding:\s*0/);
    });

    // The gutter removes the pale strip before the scrollbar, not the scrollbar
    // Itself: the track stays opaque behind the thumb.
    test("the overlay scrollbar keeps an opaque track and thumb", () => {
      expect.hasAssertions();

      const track = requireMatch(/\.table-vtrack\s*\{(?<declarations>[^}]*)\}/),
        thumb = requireMatch(/\.table-vthumb\s*\{(?<declarations>[^}]*)\}/);

      expect(track).not.toBeNull();
      expect(track[1]).toMatch(/background:\s*var\(--scroll-track\)/);
      expect(thumb).not.toBeNull();
      expect(thumb[1]).toMatch(/background:\s*var\(--scroll-thumb\)/);
    });

    // The footer is a band below the table card, not an overlay and not part of
    // The bordered shell: it keeps its own fixed-size slot, on one line.
    test("the footer hint sits outside the table shell", () => {
      expect.hasAssertions();

      expectCssBlock(/\.table-footer-hint\s*\{(?<declarations>[^}]*)\}/, [
        {
          absent: [/position:\s*absolute/, /border-top/],
          group: 1,
          patterns: [
            /flex:\s*0\s+0\s+auto/,
            /white-space:\s*nowrap/,
            /justify-content:\s*space-between/,
          ],
        },
      ]);
      expectCssBlock(/^\.table-footer-summary\s*\{(?<declarations>[^}]*)\}/m, [
        {
          absent: [/clip:\s*rect/],
          group: 1,
          patterns: [
            /flex:\s*1\s+1\s+0/,
            /min-width:\s*0/,
            /text-overflow:\s*ellipsis/,
            /font-variant-numeric:\s*tabular-nums/,
          ],
        },
      ]);
      expectCssBlock(/^\.table-footer-right\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /display:\s*flex/,
            /flex:\s*0\s+0\s+auto/,
            /margin-left:\s*auto/,
          ],
        },
      ]);
    });

    test("sort buttons tint with accent-soft on hover", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sort-button:hover\s*\{\s*background:\s*var\(--accent-soft\)/,
      );
      // No orphan hover rule: the media query owns the whole hover state.
      expect(styles).not.toMatch(
        /\.sort-button:hover\s*\{[^}]*color:\s*var\(--text\)/,
      );
    });

    // Keyboard focus repeats the hover affordance so the header teaches that it
    // Sorts before activation, and sits outside the hover guard because a touch
    // Screen with a physical keyboard never matches :hover.
    test("sort buttons tint with accent-soft on keyboard focus", () => {
      expect.hasAssertions();

      expectCssBlock(
        /\.sort-button:focus-visible\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /background:\s*var\(--accent-soft\)/,
              /color:\s*var\(--accent-strong\)/,
            ],
          },
        ],
      );
      expectStyleMatches([
        /\.sort-button:focus-visible\s+\.sort-chevron\s*\{\s*opacity:\s*0\.45/,
        /\.sort-button--active:focus-visible\s+\.sort-chevron\s*\{\s*opacity:\s*1/,
      ]);

      expect(
        styles.indexOf(".sort-button--active:focus-visible .sort-chevron"),
      ).toBeGreaterThan(
        styles.indexOf(".sort-button:focus-visible .sort-chevron"),
      );

      expectAtRule(
        "@media (hover: hover)",
        [],
        [/\.sort-button:focus-visible/],
      );
    });

    // The prototype's sort control sits on the label, not on the whole column
    // Head: it hugs the text and is pulled 6px left so the label still lines up
    // With the cell padding.
    test("sort buttons hug their label instead of filling the cell", () => {
      expect.hasAssertions();

      const button = requireMatch(/\.sort-button\s*\{(?<declarations>[^}]*)\}/);

      expect(button).not.toBeNull();
      expect(button[1]).toMatch(/display:\s*inline-flex/);
      expect(button[1]).not.toMatch(/width:\s*100%/);
      expect(button[1]).toMatch(/margin-left:\s*-6px/);
      expect(styles).not.toMatch(/th:has\(\.sort-button\)/);
    });

    test("sort bubbles leave breathing room around the label", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sort-button\s*\{[^}]*padding:\s*4px 6px[^}]*border-radius:\s*7px/,
      );
    });

    // The display-order column is compact (4px of padding), so the header's wide
    // 12px band must not win, and the sort button's usual 6px pull would push it
    // And its 2px ring past the cell's right edge, where the next pinned header
    // Paints over the ring.
    test("the compact order header keeps its sort ring inside the cell", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.table-shell thead th\.table-order-cell\s*\{[^}]*padding-left:\s*4px[^}]*padding-right:\s*4px/,
      );

      const button = requireMatch(
        /\.table-order-cell \.sort-button\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(button).not.toBeNull();
      expect(button[1]).toMatch(/margin-inline:\s*0/);
      expect(button[1]).toMatch(/padding:\s*4px/);
    });

    test("the sorted column stands out in accent-strong", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sort-button--active\s*\{\s*color:\s*var\(--accent-strong\)/,
      );
    });
  },
  registerTableFieldStyles = function registerTableFieldStyles(): void {
    test("a filled column filter stands out with the accent border", () => {
      expect.hasAssertions();
      expect(styles).toMatch(/\.filter-input--active/);
      expect(styles).toMatch(
        /\.tags-filter-combobox:has\(\.tags-filter-chip\)/,
      );
    });

    // The scoped filter field is table chrome now, so it sits on the same 36px
    // Band as the column filters instead of the old 40px toolbar bar. It is a
    // Fixed 400px: the rail's primary control, so neither the hint's length nor
    // The trailing cluster decides its width.
    test("the scoped field matches the column filters' height and flex basis", () => {
      expect.hasAssertions();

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
      expectCssBlock(
        /\.tags-filter-combobox \.tags-filter-input\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/min-height:\s*0/] }],
      );
    });

    // Every select is the "Add a tag" combobox, so the four selects across the
    // Editor share one box, one chevron and one option list — never a native
    // Control or a second, drifting menu style.
    test("every select wears the tag field's combobox chrome", () => {
      expect.hasAssertions();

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
      expectStyleMatches([
        /\.select-toggle\s*\{\s*margin-right:\s*6px/,
        /\.tag-suggestions-toggle:hover\s*\{\s*background:\s*var\(--accent-soft\)/,
      ]);
    });

    // The placeholder takes the same AA tone as every other quiet field. The
    // Prototype's lighter hint tone measured 2.34:1 on this ground.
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

    // The idle rule teaches the commit model in the chips' own slot and keeps
    // The rail to one line by truncating. The connectors stay one role.
    test("the idle hint takes the chips' cell and the connectors keep one voice", () => {
      expect.hasAssertions();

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
      expectStyleNotMatches([
        /\.table-filter-help/,
        /\.table-filter-menu--note/,
      ]);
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
    });

    // The commit mode lives inside the field as a pointer button, not a chip:
    // Hover turns it accent red and keyboard focus repeats the app's 2px ring.
    test("the filter mode control is a pointer button with a hover and focus ring", () => {
      expect.hasAssertions();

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
      expectCssBlock(
        /^\.table-filter-mode:hover\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/color:\s*var\(--accent-strong\)/] }],
      );
      expectCssBlock(
        /^\.table-filter-mode:focus-visible\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/outline:\s*2px solid var\(--accent\)/] }],
      );
    });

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

      expectCssBlock(
        /^\.table-sticky-cell--end\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            group: 1,
            patterns: [
              /left:\s*auto/,
              /right:\s*var\(--table-sticky-right,\s*0px\)/,
              /background-color:\s*var\(--surface\)/,
            ],
          },
        ],
      );
      expectCssBlock(
        /^thead \.table-sticky-cell--end\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            group: 1,
            patterns: [
              /z-index:\s*5/,
              /background-color:\s*var\(--surface-3\)/,
            ],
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
  },
  registerTableRailStyles = function registerTableRailStyles(): void {
    describe("find floats over the view instead of taking the rail", () => {
      test("find floats in the viewport's corner above the rows", () => {
        expect.hasAssertions();

        const find = requireMatch(
          /^\.table-find-bar\s*\{(?<declarations>[^}]*)\}/m,
        );

        expect(find).not.toBeNull();
        // A card in the viewport's corner: absolutely placed, capped at 560px and
        // Lifted off the rows with the shared shadow.
        expect(find[1]).toMatch(/position:\s*absolute/);
        expect(find[1]).toMatch(/top:\s*7px/);
        expect(find[1]).toMatch(/right:\s*12px/);
        expect(find[1]).toMatch(/z-index:\s*6/);
      });

      test("find caps its width and lifts off the rows with the shared shadow", () => {
        expect.hasAssertions();

        const find = requireMatch(
          /^\.table-find-bar\s*\{(?<declarations>[^}]*)\}/m,
        );

        expect(find).not.toBeNull();
        expect(find[1]).toMatch(/width:\s*min\(560px,\s*calc\(100% - 24px\)\)/);
        expect(find[1]).toMatch(/box-shadow:\s*var\(--shadow-md\)/);
      });
    });

    // A connector names the chip that follows it, so prefix and chip wrap as one
    // Unit: a line may start with "AND Company PM" but never ends on a bare
    // "and". One chip per unit is also what lets a long run of ORed values wrap
    // Between chips instead of overflowing under the rail's controls.
    test("a connector travels with its chip", () => {
      expect.hasAssertions();

      const unit = requireMatch(
        /^\.table-filter-unit\s*\{(?<declarations>[^}]*)\}/m,
      );

      expect(unit).not.toBeNull();
      expect(unit[1]).toMatch(/display:\s*inline-flex/);
      expect(unit[1]).toMatch(/align-items:\s*center/);
      expect(unit[1]).toMatch(/flex:\s*0 0 auto/);
    });

    // Add note leads the cluster, then Reset sits before Columns and no slot
    // Reserves its space, so Columns keeps the card's right edge whether or not
    // The view is dirty, and the rail never shows a hole for a control that is
    // Not there.
    test("the rail reserves no slot for the reset control", () => {
      expect.hasAssertions();
      expect(styles).not.toMatch(/\.table-reset-slot/);

      // Reset carries no class or rule of its own: the cluster's shared gap
      // Carries its icon and nowrap keeps its label on one line.
      expect(styles).not.toMatch(/^\.table-reset-view\s*\{/m);
    });

    // An empty view is a message, not a missing page: the table stretches to the
    // Scrollport so the message centres in the rows region. The class is set from
    // The rendered row counts, so a deferred frame that still holds stale rows
    // Never stretches them. The cell spans the table's 1200px floor, which can be
    // Wider than the card, so the frame pins to the visible scrollport instead of
    // Centring somewhere past the card's right edge.
    test("the empty state centres in the rows region", () => {
      expect.hasAssertions();

      expectStyleMatches([
        /\.table-scroll-content\.is-empty-view\s*\{\s*height:\s*100%/,
        /\.table-scroll-content\.is-empty-view\s*>\s*table\s*\{[^}]*height:\s*100%/,
      ]);
      expectCssBlock(/^\.table-empty-cell\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [/vertical-align:\s*middle/, /padding:\s*32px 0/],
        },
      ]);
      expectCssBlock(/^\.table-empty-frame\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /position:\s*sticky/,
            /left:\s*0/,
            /width:\s*min\(100%,\s*100cqw\)/,
            /padding:\s*0 16px/,
          ],
        },
      ]);
    });

    // A body cell is one line. The virtualizer places rows at a fixed 45px and
    // Never measures them, so a pasted 200-character denomination would wrap its
    // Row past its own slot and shift every row below it. The cell clips with an
    // Ellipsis instead; the full value travels in the cell's title.
    test("body cells clip a long value to one line", () => {
      expect.hasAssertions();

      const cells = requireMatch(
        /^\.table-row-link > td\s*\{(?<declarations>[^}]*)\}/m,
      );

      expect(cells).not.toBeNull();
      expect(cells[1]).toMatch(/overflow:\s*hidden/);
      expect(cells[1]).toMatch(/text-overflow:\s*ellipsis/);
      expect(cells[1]).toMatch(/white-space:\s*nowrap/);

      // The empty view's cell wraps its message and must not inherit the clip.
      {
        const emptyCell = requireMatch(
          /^\.table-empty-cell\s*\{(?<declarations>[^}]*)\}/m,
        );

        expect(emptyCell).not.toBeNull();
        expect(emptyCell[1]).not.toMatch(/text-overflow/);
      }
    });

    // The thumbnail cell holds an image, never a value the body ellipsis could
    // Truncate. The 56px image overflows the 55px content box by a pixel, and
    // Chrome would paint the ellipsis as a lone dot against the cell's edge.
    test("the thumbnail cell clips without a truncation ellipsis", () => {
      expect.hasAssertions();

      const thumb = requireMatch(
        /^\.table-row-link > \.table-thumb-cell\s*\{(?<declarations>[^}]*)\}/m,
      );

      expect(thumb).not.toBeNull();
      expect(thumb[1]).toMatch(/text-overflow:\s*clip/);
    });

    // A filter value pasted from a grading page can be longer than the rail. The
    // Unit caps itself at the chip line, the chip gives way, and the value ends
    // In an ellipsis so its remove cross stays on the card.
    test("a long filter value clips inside its chip", () => {
      expect.hasAssertions();

      expectCssBlock(/^\.table-filter-unit\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/max-width:\s*100%/] },
      ]);
      expectCssBlock(/^\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/flex:\s*0 1 auto/, /min-width:\s*0/] },
      ]);
      expectCssBlock(
        /^\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            group: 1,
            patterns: [
              /overflow:\s*hidden/,
              /text-overflow:\s*ellipsis/,
              /white-space:\s*nowrap/,
            ],
          },
        ],
      );
      expectCssBlock(
        /^\.table-filter-chip-remove\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/flex:\s*0 0 auto/] }],
      );
    });

    // A failed load keeps the table's footprint instead of leaving the page as a
    // Single red line, and its message can carry an unbroken server path.
    test("the load-error panel keeps the card and wraps its detail", () => {
      expect.hasAssertions();

      expectCssBlock(/^\.table-shell\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/flex-direction:\s*column/] },
      ]);
      expectStyleNotMatches([
        /^\.table-loading\s*\{/m,
        /^\.table-load-error\s*\{/m,
      ]);
      expectCssBlock(/^\.table-load-error-body\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/margin:\s*auto/] },
      ]);
      expectStyleNotMatches([/^\.table-load-error\s*\{/m]);
      expectCssBlock(
        /^\.table-load-error-detail\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/overflow-wrap:\s*anywhere/] }],
      );
    });

    // The editor's tag row and the filter row share one Clear all, so the hover
    // Stays in the warm accent family and no second, drifting rule exists.
    test("clear-all hover stays in the accent family", () => {
      expect.hasAssertions();

      const rule = requireMatch(
        /\.table-filter-clear-all:hover\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(rule).not.toBeNull();
      expect(rule[1]).toMatch(/color:\s*var\(--accent-strong\)/);
      expect(rule[1]).not.toMatch(/var\(--text\)/);
      expect(styles).not.toMatch(/\.tags-filter-clear-all\s*\{/);
    });

    // The note editor's tag chips reuse the filter chip metrics rather than
    // Carrying a second set that can drift. Only the value's cursor and weight
    // Differ, because it is not an in-place editor inside `.field-block`.
    test("the editor's tag chips defer to the filter chip rules", () => {
      expect.hasAssertions();
      expect(styles).not.toMatch(/\.tags-filter-chip\s*\{/);

      const value = requireMatch(
        /\.tags-filter-chip\s+\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(value).not.toBeNull();
      expect(value[1]).toMatch(/cursor:\s*default/);
      expect(value[1]).toMatch(/font-weight:\s*600/);
    });
  },
  registerTableChipStyles = function registerTableChipStyles(): void {
    // The tags field has no in-place editor, so keyboard focus rings the whole
    // Chip. It wears the app's normal 2px accent ring with a clear gap, the same
    // Way a focused tag reads in the table.
    test("keyboard focus rings the whole tag chip with a gap", () => {
      expect.hasAssertions();

      const ring = requireMatch(
        /\.tags-filter-chip:has\(:focus-visible\)\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(ring).not.toBeNull();
      expect(ring[1]).not.toMatch(/border-color:/);
      expect(ring[1]).toMatch(/outline:\s*2px solid var\(--tag-text\)/);
      expect(ring[1]).toMatch(/outline-offset:\s*2px/);

      // The cross draws no ring of its own; the chip's ring marks the focus.
      expect(styles).toMatch(
        /\.tags-filter-chip \.table-filter-chip-remove:focus-visible\s*\{\s*outline:\s*none/,
      );
    });

    // The ring sits 2px off the chip, so the scroll row has to leave it room or
    // `overflow-y` shaves the outer edge and the gap reads as a tight border.
    test("the chips row leaves room for the offset ring", () => {
      expect.hasAssertions();

      const scroll = requireMatch(
        /\.tags-filter-chips-scroll\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(scroll).not.toBeNull();
      expect(scroll[1]).toMatch(/padding:\s*5px\s+8px/);
    });

    // Suggestions below the editor's tags field are the same chip as the ones
    // Above it: the button carries `.table-filter-chip` for the surface, and
    // This rule only adds the padding the chip's inner value would supply.
    test("tag suggestions use the filter chip surface", () => {
      expect.hasAssertions();

      expectCssBlock(/\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /height:\s*24px/,
            /border-radius:\s*7px/,
            /background:\s*var\(--tag-bg\)/,
            /color:\s*var\(--tag-text\)/,
          ],
        },
      ]);
      expectCssBlock(/^\.suggestion-tag\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /padding:\s*0\s+8px/,
            /font-size:\s*0\.75rem/,
            /font-weight:\s*600/,
            /cursor:\s*pointer/,
          ],
        },
      ]);
      expectStyleNotMatches([/\.tag\.suggestion-tag\s*\{/]);
    });

    // A filter that gains a value must keep the same surface as an empty one:
    // The accent border marks it filled, and the field never changes colour as
    // The user types. Locking this in stops the tint from creeping back.
    test("a filled column filter marks itself with the border only", () => {
      expect.hasAssertions();

      const rule = requireMatch(
        /\.filter-input--active[^{]*\{(?<declarations>[^}]*)\}/,
      );

      expect(rule).not.toBeNull();
      // The tags combobox keys off the same rule.
      expect(rule[0]).toMatch(
        /\.tags-filter-combobox:has\(\.tags-filter-chip\)/,
      );
      expect(rule[1]).toMatch(/border-color:\s*var\(--accent\)/);
      // No fill property at all (background / background-color).
      expect(rule[1]).not.toMatch(/^\s*background(?:-color)?\s*:/m);
    });

    describe("label-row headers use wide-tracked caps", () => {
      test("label-row headers use wide-tracked caps", () => {
        expect.hasAssertions();

        const head = requireMatch(
          /\.table-shell thead th\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(head).not.toBeNull();
        expect(head[1]).toMatch(/font-weight:\s*700/);
        expect(head[1]).toMatch(/font-size:\s*0\.6875rem/);
        expect(head[1]).toMatch(/letter-spacing:\s*0\.08em/);
        expect(head[1]).toMatch(/text-transform:\s*uppercase/);
      });

      test("label-row headers use the AA-safe muted tone", () => {
        expect.hasAssertions();

        const head = requireMatch(
          /\.table-shell thead th\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(head).not.toBeNull();
        // 11px caps are small text, so the caption has to clear 4.5:1 on the
        // Header band: the umber token does, the prototype's #8a755a did not.
        expect(head[1]).toMatch(/color:\s*var\(--text-muted\)/);
      });
    });

    // A single-class align-* rule is weaker than `.table-shell thead th`, so an
    // Explicit text-align here would silently left-align the right-aligned `#`
    // Header and the centred thumbnail header. The same goes for tracking: the
    // Older first-child rule outranks the band, so it must not declare any.
    test("the header band leaves alignment and tracking to their owners", () => {
      expect.hasAssertions();

      const head = requireMatch(
        /\.table-shell thead th\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(head).not.toBeNull();
      expect(head[1]).not.toMatch(/text-align:/);

      {
        const firstChild = requireMatch(
          /thead tr:first-child th\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(firstChild).not.toBeNull();
        expect(firstChild[1]).not.toMatch(/letter-spacing:/);
        expect(firstChild[1]).not.toMatch(/font-weight:/);
      }
    });

    // Filter chips stay legible at rest: the field label reads as a label, every
    // Value chip carries the tag family whether it names a catalogue number or a
    // Tag, and a negation stays in the danger family.
    test("filter chips wear the tag family", () => {
      expect.hasAssertions();

      expectCssBlock(/\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /background:\s*var\(--tag-bg\)/,
            /color:\s*var\(--tag-text\)/,
            /border:\s*1px solid var\(--tag-border\)/,
          ],
        },
      ]);
      expectCssBlock(
        /\.table-filter-facet-label\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/color:\s*var\(--text-muted\)/] }],
      );
      expectCssBlock(
        /\.table-filter-chip--negated\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/var\(--danger\)/] }],
      );

      expect(styles.indexOf(".table-filter-chip {")).toBeLessThan(
        styles.indexOf(".table-filter-chip--negated {"),
      );
    });

    // The chip row's metrics: a 24px unit around the 24px value chip, 12px
    // Labels and an 11px "and" separator. A wrapped chip line is therefore the
    // 24px row plus the chips' 8px row-gap, matching the ADR's 32px.
    test("the chip row's metrics", () => {
      expect.hasAssertions();

      expectCssBlock(/\.table-filter-unit\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/height:\s*24px/, /gap:\s*5px/] },
      ]);
      expectCssBlock(/\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/height:\s*24px/] },
      ]);
      expectCssBlock(
        /\.table-filter-facet-label\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/font-size:\s*0\.75rem/, /font-weight:\s*650/],
          },
        ],
      );
      expectCssBlock(
        /(?<!\.table-filter-or,\n)\.table-filter-and \{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/padding:\s*0\s+8px/] }],
      );
      expectCssBlock(/\.table-filter-or \{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/padding:\s*0\s+3px/] },
      ]);
      expectCssBlock(/\.table-filter-clear-all\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [/color:\s*var\(--accent\)/, /margin-left:\s*6px/],
        },
      ]);
      expectCssBlock(
        /\.table-filter-chip-remove svg\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/display:\s*block/, /width:\s*8px/] }],
      );
    });

    // Tabbing to a filter chip's remove cross should light it up exactly like a
    // Mouse hover: the same round Ochre wash. It is its own target, so it gets
    // Its own ring, separate from the value's ring beside it.
    test("keyboard focus on a chip cross matches its hover state", () => {
      expect.hasAssertions();

      expectCssBlock(
        /^\.table-filter-chip-remove\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/border-radius:\s*var\(--radius-pill\)/] }],
      );
      expectCssBlock(
        /\.table-filter-chip-remove:hover,\s*\.table-filter-chip-remove:focus-visible\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /background:\s*var\(--tag-wash\)/,
              /color:\s*var\(--tag-text\)/,
            ],
          },
        ],
      );
      expectCssBlock(
        /\.table-filter-chip-remove:focus-visible\s*\{\s*outline:\s*2px solid var\(--tag-text\)/,
      );
    });

    // The value is what the filter chip is for, so editing it rings the whole
    // Chip: a 2px Ochre outline, 2px off the border, that a focused tag in the
    // Table wears. The cross keeps its own ring of the same tone.
    test("editing a filter chip rings the whole chip", () => {
      expect.hasAssertions();

      expectCssBlock(
        /^\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            group: 1,
            patterns: [/height:\s*22px/, /border-radius:\s*6px 0 0 6px/],
          },
        ],
      );
      expectCssBlock(
        /\.table-filter-chip:has\(\.table-filter-chip-value:focus-visible\),[^{]*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 0,
            patterns: [/\.table-filter-chip-input:focus-visible/],
          },
          {
            group: 1,
            patterns: [
              /outline:\s*2px solid var\(--tag-text\)/,
              /outline-offset:\s*2px/,
            ],
          },
        ],
      );
      expectStyleMatches([
        /\.table-filter-chip \.table-filter-chip-value:focus-visible\s*\{\s*outline:\s*none/,
      ]);
    });
  },
  registerTableOverlayStyles = function registerTableOverlayStyles(): void {
    // Tag suggestions float on their own surface, and the create arm is split
    // Off by a dashed rule.
    test("tag suggestions keep the floating list look", () => {
      expect.hasAssertions();

      expectCssBlock(/\.tags-filter-dropdown\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /border-radius:\s*var\(--radius-md\)/,
            /box-shadow:\s*var\(--shadow-md\)/,
          ],
        },
      ]);
      expectCssBlock(
        /\.tags-filter-option--create\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/font-weight:\s*700/] }],
      );
      expectCssBlock(
        /\.tags-filter-option--create::before\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/border-top:\s*1px dashed var\(--border-control\)/],
          },
        ],
      );
    });

    // A long tag list must not fall back to the platform's chunky bar: the
    // Dropdown draws a slim rounded thumb, and Firefox gets the thin variant.
    test("tag suggestion lists scroll with a slim custom bar", () => {
      expect.hasAssertions();

      expectCssBlock(/\.tags-filter-dropdown\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [/scrollbar-width:\s*thin/, /scrollbar-color:/],
        },
      ]);
      expectCssBlock(
        /\.tags-filter-dropdown::-webkit-scrollbar\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/width:\s*8px/] }],
      );
      expectCssBlock(
        /\.tags-filter-dropdown::-webkit-scrollbar-thumb\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /border-radius:\s*var\(--radius-pill\)/,
              /background:\s*var\(--border-control\)/,
              /background-clip:\s*padding-box/,
            ],
          },
        ],
      );
    });

    // A matched substring is marked in place: the row explains itself without
    // Changing cell metrics.
    test("matched text is marked without moving the cell", () => {
      expect.hasAssertions();

      const mark = requireMatch(
        /\.table-shell mark\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(mark).not.toBeNull();
      expect(mark[1]).toMatch(/background:/);
      expect(mark[1]).not.toMatch(/padding:\s*0\s+\d+px\s+0\s+\d+px/);
    });

    // The column picker is portalled so the table's scroll containers cannot
    // Clip it, exactly like the row actions menu.
    test("the column picker floats above the table in a portal", () => {
      expect.hasAssertions();

      const menu = requireMatch(
        /\.table-columns-menu\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(menu).not.toBeNull();
      expect(menu[1]).toMatch(/position:\s*fixed/);
      expect(menu[1]).toMatch(/z-index:\s*\d+/);
    });

    // The Note editor's image cards reuse the row actions menu. Its panel is
    // Portalled to <body>, so it has to clear the opaque edit-note overlay or
    // The card's Delete/Undo items would paint underneath it.
    test("the actions menu clears the edit-note overlay", () => {
      expect.hasAssertions();

      const menu = requireMatch(
          /\.row-actions-menu\s*\{(?<declarations>[^}]*)\}/,
        ),
        overlay = requireMatch(
          /\.edit-note-overlay\s*\{(?<declarations>[^}]*)\}/,
        ),
        menuZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(menu[1])?.[1]),
        overlayZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(overlay[1])?.[1]);

      expect(menuZ).toBeGreaterThan(overlayZ);
    });

    // The row action button is always visible: hiding it until hover made the
    // Menu undiscoverable at rest. `jsdom` cannot resolve :hover, so the contract
    // Is pinned here as a static check over the stylesheet.
    test("row actions stay visible without hover", () => {
      expect.hasAssertions();

      const base = requireMatch(/\.row-menu-btn\s*\{(?<declarations>[^}]*)\}/);

      expect(base).not.toBeNull();
      expect(base[1]).not.toMatch(/opacity:\s*0/);
      expect(styles).not.toMatch(/\.table-row-link:hover \.row-menu-btn/);
      expect(styles).toMatch(/\.row-menu-btn:hover,[^{]*\{[^}]*background:/);
    });

    // The pinning metadata only works if the declared widths are the rendered
    // Widths: the left offsets are computed from the model, so the table must
    // Not stretch a pinned column when the viewport has space to spare.
    test("the table uses fixed column widths so pinned offsets stay exact", () => {
      expect.hasAssertions();
      expect(styles).toMatch(/table-layout:\s*fixed/);
      expect(styles).toMatch(/table\s*\{[^}]*width:\s*100cqw/);
      // The renderer's minimum mirrors these two values; keep the CSS side
      // Pinned so the JS constants in NotesTable cannot drift silently.
      expect(styles).toMatch(/table\s*\{[^}]*min-width:\s*1200px/);
      expect(styles).toMatch(
        /\.table-scroll-x\s*\{[^}]*container-type:\s*inline-size/,
      );
    });

    // Both axes scroll in one element so sticky resolves against the same
    // Scrollport for the header (top) and the pinned columns (left). The inner
    // Wrapper must stay a plain box: making it a scroll container would move the
    // Pinned cells' scrollport away from .table-scroll-x and reintroduce the
    // Per-frame JavaScript offset.
    test("one scroller owns both axes and the wrapper does not scroll", () => {
      expect.hasAssertions();
      expect(styles).toMatch(/\.table-scroll-x\s*\{[^}]*overflow:\s*auto/);

      const wrapper = requireMatch(
        /\.table-scroll-content\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(wrapper).not.toBeNull();
      expect(wrapper[1]).not.toMatch(/(?:^|[;\s])overflow(?:-[xy])?\s*:/);
    });

    // The renderer computes every column width and writes it to the <colgroup>.
    // A CSS width on a first-row cell would override that <col> and restart the
    // Proportional stretch of the fixed identity columns.
    test("the tags column never fixes its own width", () => {
      expect.hasAssertions();

      const tags = requireMatch(/\.tags-column\s*\{(?<declarations>[^}]*)\}/);

      expect(tags).not.toBeNull();
      expect(tags[1]).not.toMatch(/(?:^|[^a-z-])(?:max-)?width:/i);
    });

    // The chip plan fills the column exactly, so the chips sit flush against
    // This box and a bare clip shaves their focus ring off. The list must reserve
    // The ring's reach (outline width plus offset) as padding and cancel it with
    // An equal negative margin so the chips keep their planned width.
    test("the tags list reserves room for the chip focus ring", () => {
      expect.hasAssertions();

      const ring = expectCssBlock(
          /^:focus-visible\s*\{(?<declarations>[^}]*)\}/m,
        ),
        list = expectCssBlock(/\.tag-list-clip\s*\{(?<declarations>[^}]*)\}/),
        cell = expectCssBlock(/tbody td\s*\{(?<declarations>[^}]*)\}/);

      {
        const outline = Number(/outline:\s*(?<width>\d+)px/.exec(ring[1])?.[1]),
          offset = Number(
            /outline-offset:\s*(?<offset>\d+)px/.exec(ring[1])?.[1],
          ),
          padding = Number(/padding:\s*(?<padding>\d+)px/.exec(list[1])?.[1]),
          margin = Number(/margin:\s*-(?<margin>\d+)px/.exec(list[1])?.[1]),
          cellPadding = Number(
            /padding:\s*0\s+(?<cellPadding>\d+)px/.exec(cell[1])?.[1],
          );

        expect(padding).toBeGreaterThanOrEqual(outline + offset);
        // The negative margin cancels the padding, so no chip width is stolen.
        expect(margin).toBe(padding);
        // The ring still lands inside the cell, which is what clips the row.
        expect(cellPadding).toBeGreaterThanOrEqual(outline + offset);
      }

      expect(list[1]).toMatch(/overflow:\s*hidden/);
    });
  },
  registerTableCellStyles = function registerTableCellStyles(): void {
    test("the compact control columns use a few pixels of horizontal padding", () => {
      expect.hasAssertions();

      expectCssBlock(/\.table-order-cell\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/padding-left:\s*4px/, /padding-right:\s*4px/] },
      ]);
      expectCssBlock(/\.table-thumb-cell\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/padding-left:\s*6px/, /padding-right:\s*6px/] },
      ]);
      expectCssBlock(/\.table-actions-cell\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /padding-left:\s*4px/,
            /padding-right:\s*4px/,
            /white-space:\s*nowrap/,
          ],
        },
      ]);
    });

    test("the drag handle column is 24px wide", () => {
      expect.hasAssertions();

      const drag = requireMatch(/\.drag-cell\s*\{(?<declarations>[^}]*)\}/);

      expect(drag).not.toBeNull();
      expect(drag[1]).toMatch(/width:\s*24px/);
      expect(drag[1]).toMatch(/min-width:\s*24px/);
      expect(drag[1]).toMatch(/max-width:\s*24px/);
    });

    // Pinned identity cells: sticky against the pan, opaque so the columns
    // Sliding underneath never show through.
    describe("pins identity cells with an opaque background", () => {
      test("pins identity cells with an opaque background", () => {
        expect.hasAssertions();

        const cell = requireMatch(
          /\.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(cell).not.toBeNull();
        expect(cell[1]).toMatch(/position:\s*sticky/);
        expect(cell[1]).toMatch(/z-index:\s*2/);
        expect(cell[1]).toMatch(/background-color:\s*var\(--surface\)/);
        // The per-column offset is written by the renderer from stickyOffsets().
        // The table scroller is the scrollport for both axes, so native sticky
        // Keeps the cell fixed with no scroll offset folded in.
        expect(cell[1]).toMatch(/left:\s*var\(--table-sticky-left,?\s*0px\)/);
      });

      test("pins identity cells without a per-frame scroll offset", () => {
        expect.hasAssertions();

        const cell = requireMatch(
          /\.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(cell).not.toBeNull();
        expect(cell[1]).not.toMatch(/table-sticky-scroll-x/);
      });
    });

    // The sticky header owns the top of the table: pinned body cells stay
    // Underneath it even though they stack above the scrolling columns.
    test("pinned header cells stack above the pinned body cells", () => {
      expect.hasAssertions();

      expectCssBlock(/thead \.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [/z-index:\s*5/, /background-color:\s*var\(--surface-3\)/],
        },
      ]);
      const thead = expectCssBlock(/\nthead\s*\{(?<declarations>[^}]*)\}/),
        theadZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(thead[1])?.[1]);

      expect(theadZ).toBeGreaterThan(2);
    });

    test("the table header sits on the darker prototype surface", () => {
      expect.hasAssertions();

      const head = requireMatch(
        /\.table-shell thead th\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(head).not.toBeNull();
      expect(head[1]).toMatch(/background:\s*var\(--surface-3\)/);
      expect(head[1]).toMatch(/height:\s*40px/);
      expect(head[1]).toMatch(/padding:\s*0\s+12px/);
    });

    // The thumbnail bubble is absolutely positioned inside the pinned thumbnail
    // Cell. A pinned cell is its own stacking context, so without lifting the
    // Cell the bubble slips under the catalog number in the same row and under
    // The pinned cells of the rows below. The header must stay above it.
    // The bubble hangs off the pinned thumbnail cell, so it needs the cell's
    // Stacking context lifted above the pinned cells of the rows below it.
    test("the thumbnail preview clears the pinned columns but not the header", () => {
      expect.hasAssertions();

      const cell = expectCssBlock(
          /\.table-row-link:has\(\.table-thumb-preview\.is-visible\) > \.table-thumb-cell\s*\{(?<declarations>[^}]*)\}/,
        ),
        cellZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(cell[1])?.[1]),
        thead = expectCssBlock(/\nthead\s*\{(?<declarations>[^}]*)\}/),
        theadZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(thead[1])?.[1]);

      expect(cellZ).toBeGreaterThan(2);
      expect(theadZ).toBeGreaterThan(cellZ);
    });

    // The edge shadow marks the pinned block while it is panned; at rest the
    // Permanent hairline on the last pinned cell is the only separator.
    test("the pan shadow only exists while the table is horizontally scrolled", () => {
      expect.hasAssertions();

      const rules = requireMatch(
          /[^{}]*\.table-sticky-end::after[^{]*\{[^}]*\}/g,
        ),
        // The resting hairline is one of these rules; the shadow must belong only
        // To the scrolled state.
        shadowRules = rules.filter((rule) => rule.includes("box-shadow:"));

      expect(shadowRules).toHaveLength(1);
      expect(shadowRules[0]).toMatch(/\.table-scroll-x\.is-scrolled-x/);
    });

    test("only the last pinned cell carries a resting hairline", () => {
      expect.hasAssertions();

      const hairline = requireMatch(
        /\.table-sticky-cell\.table-sticky-end::after\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(hairline).not.toBeNull();
      expect(hairline[1]).toMatch(/position:\s*absolute/);
      expect(hairline[1]).toMatch(/right:\s*0/);
      expect(hairline[1]).toMatch(/background:\s*var\(--border-soft\)/);
      // The control columns inside the pinned block (drag handle, selection,
      // Display order, thumbnail) must not draw their own vertical border.
      expect(styles).not.toMatch(/\.table-sticky-cell::after/);
    });

    // Row tints are layered over an opaque surface so a hovered or selected
    // Pinned cell still blocks the columns panning beneath it.
    test("row tints keep the pinned cells opaque", () => {
      expect.hasAssertions();

      for (const rule of [
        /\.table-row-link:hover > \.table-sticky-cell[^{]*\{(?<declarations>[^}]*)\}/,
        /\.table-row-link--selected > \.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
        /\.table-row-link--find-current > \.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
      ]) {
        const match = requireMatch(rule);

        expect(match).not.toBeNull();
        expect(match[1]).toMatch(/background-color:\s*var\(--surface\)/);
        expect(match[1]).toMatch(/background-image:\s*linear-gradient/);
      }
    });

    // The row's keyboard ring is drawn inside each cell; pinning must not turn
    // It into an outline or clip it at the sticky cell's edge.
    test("pinned cells keep the row's inset focus ring", () => {
      expect.hasAssertions();

      const ring = requireMatch(
        /\.table-row-link--active > td[^{]*\{(?<declarations>[^}]*box-shadow[^}]*)\}/,
      );

      expect(ring).not.toBeNull();
      expect(ring[1]).toMatch(/inset 0 1px 0 var\(--accent\)/);

      {
        const cell = requireMatch(
          /\.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(cell[1]).not.toMatch(/outline:/);
        expect(cell[1]).not.toMatch(/overflow:\s*hidden/);
      }
    });
  },
  registerTableInteractionStyles =
    function registerTableInteractionStyles(): void {
      // The handle fills its whole cell in every defined state. Focusing a row
      // Used to inset and round it, which made it narrower and shorter than the
      // Handle on the rows around it.
      describe("the drag handle keeps its full size and square shape when a row is focused", () => {
        test("the drag handle keeps its full size and square shape", () => {
          expect.hasAssertions();

          // The base handle fills the cell and stays square; no row state may
          // Override that with an inset or a rounded corner.
          const base = requireMatch(
            /^\.drag-handle\s*\{(?<declarations>[^}]*)\}/m,
          );

          expect(base).not.toBeNull();
          expect(base[1]).toMatch(/inset:\s*0/);
          expect(base[1]).toMatch(/border-radius:\s*0/);
          // The base handle must not open a stacking context that would cover the
          // Ring painted above it (see the next test).
          expect(base[1]).not.toMatch(/z-index/);
        });

        test("row states never resize or round the drag handle", () => {
          expect.hasAssertions();

          expect(styles).not.toMatch(
            /\.(?:table-row-link|named-record-row)[^{}]*\.drag-handle[^{]*\{[^}]*(?:inset:|border-radius)/,
          );
          // A selected row is one of those states: its accent edge replaces the
          // Handle shape, it does not round or inset it.
          expect(styles).not.toMatch(
            /\.table-row-link--selected[^{}]*\.drag-handle[^{]*\{[^}]*(?:inset:|border-radius)/,
          );
        });
      });

      // A drag begins with a press. Without this the press can start a text
      // Selection across the row before the browser claims the gesture, which
      // Paints a blue smear over the grip the user is holding.
      test("the handle never starts a text selection", () => {
        expect.hasAssertions();

        const base = requireMatch(
          /^\.drag-handle\s*\{(?<declarations>[^}]*)\}/m,
        );

        expect(base).not.toBeNull();
        expect(base[1]).toMatch(/user-select:\s*none/);
        expect(base[1]).toMatch(/-webkit-user-select:\s*none/);
      });

      // The grab is the one direct-manipulation moment in the table, so it gets
      // Its own mark: pressing the handle takes the grip to the accent instead of
      // Leaving it on the resting tone.
      test("pressing the handle marks the grip", () => {
        expect.hasAssertions();

        const active = requireMatch(
          /\.drag-handle:active\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(active).not.toBeNull();
        expect(active[1]).toMatch(/cursor:\s*grabbing/);

        {
          const dots = requireMatch(
            /\.drag-handle:active \.drag-handle-dots\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(dots).not.toBeNull();
          expect(dots[1]).toMatch(/color:\s*var\(--accent-strong\)/);
        }
      });

      // The lift sets the row to a third opacity; without a transition the row
      // Blinks out of the list instead of fading. The transition has to sit where
      // Nothing later overrides it, which is why the collections table carries it
      // On the base row rule and the table row carries it on its dragging rule
      // (the plain row has no transition, so pruning a stripe stays instant).
      test("a lifted row fades rather than blinking", () => {
        expect.hasAssertions();

        expectCssBlock(
          /\.table-row-link--dragging\s*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /opacity:\s*0\.38/,
                /transition:\s*opacity 0\.12s ease/,
              ],
            },
          ],
        );
        expectCssBlock(/^\.named-record-row\s*\{(?<declarations>[^}]*)\}/m, [
          { group: 1, patterns: [/opacity 0\.12s ease/] },
        ]);
        expectCssBlock(
          /\.named-record-row--dragging\s*\{(?<declarations>[^}]*)\}/,
          [{ group: 1, patterns: [/opacity:\s*0\.38/] }],
        );
      });

      // The grip is the same control in both tables, so it is the same size in
      // Both: one 24px column, expressed once per table and kept equal here.
      test("both tables give the reorder rail the same 24px column", () => {
        expect.hasAssertions();

        const table = expectCssBlock(
            /\.drag-cell\s*\{(?<declarations>[^}]*)\}/,
          ),
          named = expectCssBlock(
            /\.named-records-table td\.named-records-drag-cell\s*\{(?<declarations>[^}]*)\}/,
          );
        for (const property of ["width", "min-width", "max-width"]) {
          expect(table[1]).toMatch(new RegExp(`${property}:\\s*24px`));
        }
        for (const property of ["width", "min-width", "max-width"]) {
          expect(named[1]).toMatch(new RegExp(`${property}:\\s*24px`));
        }

        expect(named[1]).not.toMatch(/26px/);
      });

      // Decoration, not state: under a reduced-motion preference the grip's tone
      // And the dragged row's fade land in a single frame.
      test("the new table motion respects reduced-motion", () => {
        expect.hasAssertions();

        const reduce = requireMatch(
          /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
        );

        expect(reduce).not.toBeNull();

        for (const selector of [
          ".drag-handle",
          ".drag-handle-dots",
          ".table-row-link--dragging",
          ".named-record-row",
        ]) {
          expect(reduce[1]).toContain(selector);
        }

        expect(reduce[1]).toMatch(/transition:\s*none/);
      });

      // The insertion line is the row's edge, not a dash floating in the middle of
      // The handle: no side margin, so it starts where the row starts.
      test("the drop marker starts at the row edge", () => {
        expect.hasAssertions();

        const line = requireMatch(
          /\.table-drop-placeholder-line\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(line).not.toBeNull();
        expect(line[1]).toMatch(/margin:\s*0;/);
      });

      // The handle's opaque fill hides the drag cell's own inset shadow, so the
      // Cell's share of the row ring has to be painted above the handle.
      describe("the drag cell repaints the row ring above the handle", () => {
        test("the drag cell repaints the row ring on focus and the keyboard cursor", () => {
          expect.hasAssertions();

          const ring = requireMatch(
            /\.table-row-link:focus-visible > td\.drag-cell::before,[^{]*\{(?<declarations>[^}]*box-shadow[^}]*)\}/,
          );

          expect(ring).not.toBeNull();
          expect(ring[0]).toMatch(/:has\(:focus-visible\)/);
          expect(ring[0]).toMatch(/\.table-row-link--active/);
        });

        test("the drag cell paints the row ring's inset edges", () => {
          expect.hasAssertions();

          const ring = requireMatch(
            /\.table-row-link:focus-visible > td\.drag-cell::before,[^{]*\{(?<declarations>[^}]*box-shadow[^}]*)\}/,
          );

          expect(ring).not.toBeNull();
          expect(ring[1]).toMatch(/inset 0 1px 0 var\(--accent\)/);
          expect(ring[1]).toMatch(/inset 0 -1px 0 var\(--accent\)/);
          expect(ring[1]).toMatch(/inset 1px 0 0 var\(--accent\)/);
        });
      });

      // The collections table has the same reorder handle and needs the same
      // Treatment; keep the two from drifting apart.
      test("the named-records drag cell repaints its row ring above the handle", () => {
        expect.hasAssertions();

        expectCssBlock(
          /\.named-record-row:focus-visible > td\.named-records-drag-cell::before,[\s\S]*?\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 0,
              patterns: [
                /:has\(:focus-visible\)/,
                /\.named-record-row--focused/,
              ],
            },
            {
              group: 1,
              patterns: [
                /content:\s*""/,
                /position:\s*absolute/,
                /inset:\s*0/,
                /inset 0 1px 0 var\(--accent\)/,
                /inset 0 -1px 0 var\(--accent\)/,
                /inset 1px 0 0 var\(--accent\)/,
                /pointer-events:\s*none/,
                /z-index:\s*1/,
              ],
            },
          ],
        );
      });

      // Scanning: alignment comes from the column model, so the stylesheet owns
      // The three hooks and the cells carry the model's choice. Numbers line up
      // Through tabular figures rather than centred text.
      describe("text aligns left, numbers right and control columns centre", () => {
        test("text aligns left, numbers and columns follow the column model", () => {
          expect.hasAssertions();

          const base = requireMatch(/th,\s*td\s*\{(?<declarations>[^}]*)\}/);

          expect(base).not.toBeNull();
          expect(base[1]).toMatch(/text-align:\s*left/);
          expect(base[1]).toMatch(/font-variant-numeric:\s*tabular-nums/);

          expect(styles).toMatch(/\.align-left\s*\{\s*text-align:\s*left/);
          expect(styles).toMatch(/\.align-right\s*\{\s*text-align:\s*right/);
        });

        test("the center alignment and sort pull finish the alignment hooks", () => {
          expect.hasAssertions();
          expect(styles).toMatch(/\.align-center\s*\{\s*text-align:\s*center/);
          // The sort control hugs its label, so the column's alignment is carried by
          // The cell's text-align plus a compensating pull on the label's own edge.
          expect(styles).toMatch(
            /\.align-right \.sort-button\s*\{\s*margin-right:\s*-6px;\s*margin-left:\s*0/,
          );
        });
      });
    },
  registerTableFieldColumnStyles =
    function registerTableFieldColumnStyles(): void {
      // Columns flex with the viewport, so a wide window leaves a lot of air
      // Between a short value and the next column. A hairline on every field
      // Column keeps the grid legible; the drag handle shares the selection
      // Cell's control group, and the pinned block draws its own end divider.
      test("hairlines divide every field column", () => {
        expect.hasAssertions();

        const rules = requireMatch(
          /th:is\([\s\S]*?\)\s*,\s*td:is\([\s\S]*?\)\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(rules).not.toBeNull();

        for (const key of [
          "selection",
          "id",
          "thumbnail",
          "denomination",
          "issue_date",
          "grading_company",
          "grade",
          "serial",
        ]) {
          expect(rules[0]).toMatch(new RegExp(`\\.table-col-${key}\\b`));
        }

        // The drag handle is a control beside the checkbox, not a field.
        expect(rules[0]).not.toMatch(/\.table-col-reorder\b/);
        // Catalog number's right edge is the pinned block's own divider.
        expect(rules[0]).not.toMatch(/\.table-col-catalog_number/);
        // Tags is the last data column; the actions cell is a control, so no
        // Hairline separates them.
        expect(rules[0]).not.toMatch(/\.table-col-tags\b/);
        expect(rules[1]).toMatch(
          /border-right:\s*1px solid var\(--border-soft\)/,
        );
      });

      test("body rows are 45px at 13.5px text", () => {
        expect.hasAssertions();

        const bodyCells = requireMatch(/tbody td\s*\{(?<declarations>[^}]*)\}/);

        expect(bodyCells).not.toBeNull();
        expect(bodyCells[1]).toMatch(/height:\s*45px/);
        expect(bodyCells[1]).toMatch(/padding:\s*0\s+12px/);
        expect(bodyCells[1]).toMatch(/font-size:\s*13\.5px/);
      });

      test("the drop placeholder stays a thin gap, not a body row", () => {
        expect.hasAssertions();

        const placeholder = requireMatch(
          /\.table-drop-placeholder-row td\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(placeholder).not.toBeNull();
        expect(placeholder[1]).toMatch(/height:\s*auto/);
      });

      test("thumbnails are 56x32 with object-fit contain", () => {
        expect.hasAssertions();

        const thumb = requireMatch(
          /\.table-thumb\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(thumb).not.toBeNull();
        expect(thumb[1]).toMatch(/width:\s*56px/);
        expect(thumb[1]).toMatch(/height:\s*32px/);
        expect(thumb[1]).toMatch(/object-fit:\s*contain/);
      });

      test("thumbnails carry a hairline ring and a 210x118 preview", () => {
        expect.hasAssertions();

        const thumb = requireMatch(
          /\.table-thumb\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(thumb).not.toBeNull();
        expect(thumb[1]).toMatch(/border-radius:\s*3px/);
        expect(thumb[1]).toMatch(/background:\s*var\(--surface\)/);
        expect(thumb[1]).toMatch(
          /box-shadow:\s*0\s+0\s+0\s+1px\s+var\(--border-soft\)/,
        );
        expect(styles).toMatch(
          /\.table-thumb-preview img\s*\{[^}]*width:\s*210px;[^}]*height:\s*118px/,
        );
      });

      test("catalog and denomination read as strong text, serial as a code", () => {
        expect.hasAssertions();
        expect(styles).toMatch(
          /td\.table-col-catalog_number\s*\{[^}]*font-weight:\s*600/,
        );
        expect(styles).toMatch(
          /td\.table-col-denomination a\s*\{[^}]*font-weight:\s*600;[^}]*text-decoration:\s*none/,
        );
        expect(styles).toMatch(
          /td\.table-col-denomination a:hover,[\s\S]*?text-decoration:\s*underline/,
        );
        // The serial is a code: a step under the body size, tracked, and muted,
        // So the long strings do not out-shout the note's name.
        expect(styles).toMatch(
          /td\.table-col-serial\s*\{[^}]*font-size:\s*13px;[^}]*font-weight:\s*500;[^}]*letter-spacing:\s*0\.045em;[^}]*color:\s*var\(--text-muted\)/,
        );
        // The row number is position, not content: one tone below the fields.
        expect(styles).toMatch(
          /td\.table-col-id\s*\{[^}]*color:\s*var\(--text-faint\)/,
        );
      });

      // The tags column and the filter field above the table keep one geometry —
      // Radius, hairline weight and compact metrics — and now one family: a value
      // Chip is Ochre whether it sits in a row or in the rail. Comparing the rules
      // Keeps the shapes from drifting. The values are opaque so a row's hover or
      // Selection tint never shows through a chip.
      test("table tags and filter chips keep one geometry and one family", () => {
        expect.hasAssertions();

        const filterChip = expectCssBlock(
            /\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/,
          ),
          tag = expectCssBlock(/\.table-tag\s*\{(?<declarations>[^}]*)\}/);
        for (const property of [
          /border:\s*1px solid var\(--tag-border\)/,
          /border-radius:\s*7px/,
          /background:\s*var\(--tag-bg\)/,
          /color:\s*var\(--tag-text\)/,
        ]) {
          expect(filterChip[1]).toMatch(property);
          expect(tag[1]).toMatch(property);
        }
        expectStyleMatches([/--tag-bg:\s*#[0-9a-f]{6}/i]);
        expectValueMatches(tag[1], [
          /padding:\s*2px\s+8px/,
          /font-size:\s*0\.72rem/,
        ]);
        expectValueNotMatches(tag[1], [/padding:\s*0\s+1px\s+0\s+0/]);
        expectCssBlock(
          /\.table-tag\.table-tag--more\s*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /border:\s*1px\s+dashed\s+var\(--tag-border-hover\)/,
                /background:\s*transparent/,
                /color:\s*var\(--tag-text-muted\)/,
              ],
            },
          ],
        );
      });

      // The chip is a value: its label and its cross carry the tag tones, while the
      // Actions around it — the focus ring, the cross's hover, "Clear all" — stay
      // In the accent family.
      test("filter chip labels carry the tag tones", () => {
        expect.hasAssertions();

        expectCssBlock(
          /^\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/m,
          [{ group: 1, patterns: [/color:\s*var\(--tag-text\)/] }],
        );
        expectCssBlock(
          /^\.table-filter-chip-input\s*\{(?<declarations>[^}]*)\}/m,
          [{ group: 1, patterns: [/color:\s*var\(--tag-text\)/] }],
        );
        expectCssBlock(
          /^\.table-filter-chip-remove\s*\{(?<declarations>[^}]*)\}/m,
          [{ group: 1, patterns: [/color:\s*var\(--tag-text-muted\)/] }],
        );

        expect(
          styles.indexOf(
            ".table-filter-chip--negated .table-filter-chip-value",
          ),
        ).toBeGreaterThan(styles.indexOf(".table-filter-chip-value {"));
      });

      test("the chevron is hidden at rest on every sortable header", () => {
        expect.hasAssertions();

        const chevron = requireMatch(
          /\.sort-chevron\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(chevron).not.toBeNull();
        expect(chevron[1]).toMatch(/flex:\s*0\s+0\s+auto/);
        // Hidden at rest so every sortable header can carry one.
        expect(chevron[1]).toMatch(/opacity:\s*0/);
      });

      test("the chevron appears on hover, the active sort and descending order", () => {
        expect.hasAssertions();
        expect(styles).toMatch(
          /\.sort-button:hover\s+\.sort-chevron\s*\{\s*opacity:\s*0\.45/,
        );
        expect(styles).toMatch(
          /\.sort-button--active\s+\.sort-chevron\s*\{\s*opacity:\s*1/,
        );
        expect(styles).toMatch(
          /th\[aria-sort="descending"\]\s+\.sort-chevron\s*\{[^}]*transform:\s*rotate\(180deg\)/,
        );
      });
    },
  registerSidebarRailStyles = function registerSidebarRailStyles(): void {
    // The rail is the shell's one dark band. Its colours live in a named
    // Token set so the treatment can be retoned in one place; the rules must
    // Never hardcode a wash or a surface of their own.
    test("the rail reads its colours from the rail palette tokens", () => {
      expect.hasAssertions();

      expectStyleMatches([/--rail-bg:\s*#2c3a45/]);
      expectCssBlock(/\.sidebar\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /background:\s*var\(--rail-bg\)/,
            /color:\s*var\(--rail-fg\)/,
            /border-right:\s*1px solid var\(--rail-line\)/,
          ],
        },
      ]);
      expectCssBlock(/\.sidebar-link\s*\{(?<declarations>[^}]*)\}/, [
        {
          absent: [/rgba\(255/],
          group: 1,
          patterns: [/color:\s*var\(--rail-muted\)/],
        },
      ]);
    });

    test("defines the collapsed rail and expanded widths", () => {
      expect.hasAssertions();
      expect(styles).toMatch(/--sidebar-rail-width:\s*64px/);
      expect(styles).toMatch(/--sidebar-expanded-width:\s*288px/);
      expect(styles).toMatch(
        /\.sidebar\s*\{[^}]*width:\s*var\(--sidebar-rail-width\)/,
      );
    });

    test("expands on hover and on keyboard focus entering the rail", () => {
      expect.hasAssertions();
      // A pinned rail is already expanded, so the overlay widths skip it.
      expect(styles).toMatch(
        /\.sidebar-dock:hover:not\(\.sidebar-dock--pinned\)\s+\.sidebar/,
      );
      expect(styles).toMatch(
        /\.sidebar-dock:has\(:focus-visible\):not\(\.sidebar-dock--pinned\)\s+\.sidebar/,
      );
    });

    test("hangs the links off an indented rule under each group label", () => {
      expect.hasAssertions();

      const links = requireMatch(
        /\.sidebar-group-links\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(links).not.toBeNull();
      expect(links[1]).toMatch(/margin-left:/);
      expect(links[1]).toMatch(/padding-left:/);
      expect(links[1]).toMatch(/border-left:\s*1\.5px\s+solid/);
    });

    test("separates the groups with a rule", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sidebar-group\s*\+\s*\.sidebar-group\s*\{[^}]*border-top:/,
      );
    });

    test("hides the link labels and names on the collapsed rail", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sidebar-dock \.sidebar-link-label,\s*\n?\s*\.sidebar-dock \.sidebar-group-name\s*\{[^}]*display:\s*none/,
      );
      expect(styles).toMatch(
        /\.sidebar-dock \.sidebar-group-links\s*\{[^}]*border-left:\s*0/,
      );
    });

    // The collapsed rail keeps each category's marker while the name drops away,
    // So the sections stay readable as categories rather than anonymous glyphs.
    describe("keeps the category marker visible on the quiet rail when collapsed", () => {
      test("keeps the category marker visible on the quiet rail when collapsed", () => {
        expect.hasAssertions();

        const marker = requireMatch(
          /\.sidebar-group-ic\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(marker).not.toBeNull();
        expect(marker[1]).toMatch(/background:\s*var\(--rail-marker\)/);
        expect(marker[1]).toMatch(/color:\s*var\(--rail-muted\)/);
        expect(marker[1]).toMatch(/border-radius:\s*50%/);
      });

      test("the collapsed rail hides the category name, not the marker", () => {
        expect.hasAssertions();
        // The name, not the marker, is what hides.
        expect(styles).not.toMatch(
          /\.sidebar-dock \.sidebar-group-label\s*\{[^}]*display:\s*none/,
        );
        expect(styles).toMatch(
          /\.sidebar-dock:not\(\.sidebar-dock--open\):not\(\.sidebar-dock--pinned\):not\(\s*:hover\s*\):not\(:has\(:focus-visible\)\)\s+\.sidebar-group-label[^{]*\{[^}]*justify-content:\s*center/,
        );
      });
    });

    // Opening the rail must not shift the marker. The label's padding is fixed
    // Across states, and only the name toggles, so hover never moves the icon.
    test("the category marker does not jump when the rail expands", () => {
      expect.hasAssertions();

      const label = requireMatch(
        /\.sidebar-group-label\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(label).not.toBeNull();
      expect(label[1]).toMatch(/padding:\s*10px 9px 6px/);
      // Collapsed keeps that box and only centres within it via justify-content;
      // No rule overrides the label's padding on hover/collapse.
      expect(styles).not.toMatch(
        /\.sidebar-dock:hover \.sidebar-group-label\s*\{[^}]*padding/,
      );
    });

    test("the move buttons hide only on the truly collapsed rail", () => {
      expect.hasAssertions();
      // Hover, keyboard-open and pin must keep the row's move pair in flow; the
      // Collapsed-state rule excludes all three, so it cannot win in expanded
      // States (and needs no later display re-enable).
      expect(styles).toMatch(
        /\.sidebar-dock:not\(\.sidebar-dock--open\):not\(\.sidebar-dock--pinned\):not\(\s*:hover\s*\):not\(:has\(:focus-visible\)\)\s+\.sidebar-row-moves\s*\{[^}]*display:\s*none/,
      );
      expect(styles).not.toMatch(
        /\.sidebar-dock \.sidebar-row-moves\s*\{[^}]*display:\s*none/,
      );
      expect(styles).not.toMatch(/sidebar-reorder-toggle/);
    });

    test("the move buttons reserve space but reveal on row hover or focus", () => {
      expect.hasAssertions();

      expectCssBlock(/\.sidebar-row-moves\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [/display:\s*inline-flex/, /visibility:\s*hidden/],
        },
      ]);
      expectStyleMatches([
        /\.sidebar-row:is\(:hover, :focus-within\) \.sidebar-row-moves\s*\{[^}]*visibility:\s*visible/,
      ]);
      expectCssBlock(/\.sidebar-move-button\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/width:\s*24px/, /height:\s*24px/] },
      ]);
    });
  },
  registerSidebarRowStyles = function registerSidebarRowStyles(): void {
    test("the grip appears on row hover or focus in the item icon's slot", () => {
      expect.hasAssertions();
      expect(styles).toMatch(/\.sidebar-ic--grip\s*\{[^}]*display:\s*none/);
      expect(styles).toMatch(
        /\.sidebar-row:is\(:hover, :focus-within\) \.sidebar-ic--item\s*\{[^}]*display:\s*none/,
      );
      expect(styles).toMatch(
        /\.sidebar-row:is\(:hover, :focus-within\) \.sidebar-ic--grip\s*\{[^}]*display:\s*grid/,
      );
    });

    test("reorderable rows mark the drop edge like the links do", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sidebar-row--drop-before\s*\{[^}]*box-shadow:\s*inset 0 2px 0 0 var\(--rail-accent\)/,
      );
      expect(styles).toMatch(
        /\.sidebar-row--drop-after\s*\{[^}]*box-shadow:\s*inset 0 -2px 0 0 var\(--rail-accent\)/,
      );
    });

    test("names beyond the fixed rail still truncate with an ellipsis", () => {
      expect.hasAssertions();

      // The expanded rail never grows past 288px, so a long name ellipsises
      // Inside the row. Every level of the flex chain into the label must be
      // Allowed to shrink — a flex item keeps `min-width: auto` (content-sized,
      // No shrinking) unless overridden.
      const label = requireMatch(
        /\.sidebar-link-label\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(label).not.toBeNull();
      expect(label[1]).toMatch(/min-width:\s*0/);
      expect(label[1]).toMatch(/overflow:\s*hidden/);
      expect(label[1]).toMatch(/text-overflow:\s*ellipsis/);

      // The flex chain into the label must be allowed to shrink.
      {
        const row = requireMatch(/\.sidebar-row\s*\{(?<declarations>[^}]*)\}/);

        expect(row).not.toBeNull();
        expect(row[1]).toMatch(/min-width:\s*0/);
      }
    });

    test("long names never widen the expanded rail", () => {
      expect.hasAssertions();

      // The overlay rail is fixed at 288px: a long name ellipsises inside its
      // Row rather than widening the overlay over the table.
      const expanded = requireMatch(
        /\.sidebar-dock:hover:not\(\.sidebar-dock--pinned\) \.sidebar,\s*\n?\s*\.sidebar-dock:has\(:focus-visible\):not\(\.sidebar-dock--pinned\) \.sidebar\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(expanded).not.toBeNull();
      expect(expanded[1]).toMatch(/width:\s*var\(--sidebar-expanded-width\)/);
    });

    test("no rail rule sizes to content or past the token", () => {
      expect.hasAssertions();
      // `--sidebar-expanded-width` is the single width knob at every rail
      // State, so a reintroduced intrinsic size or 480px cap fails here even
      // If it lands on a different selector.
      expect(styles).not.toMatch(/max\(var\(--sidebar-expanded-width\)/);
      expect(styles).not.toMatch(/max-width:\s*480px/);
      // Keyword interpolation is a Chromium-only crutch the rail no longer needs.
      expect(styles).not.toMatch(/interpolate-size\s*:/);
    });

    test("reorderable rows grab the cursor for dragging", () => {
      expect.hasAssertions();

      const row = requireMatch(/\.sidebar-row\s*\{(?<declarations>[^}]*)\}/);

      expect(row).not.toBeNull();
      expect(row[1]).toMatch(/cursor:\s*grab/);
    });

    test("row wrappers span the links block like the links do", () => {
      expect.hasAssertions();

      // The links block keeps the collapsed rail's `align-items: center`.
      // Plain links are immune via their own `width: 100%`; the row wrapper
      // Needs the same, or it shrink-wraps and centres itself instead of
      // Lining up with the links.
      const row = requireMatch(/\.sidebar-row\s*\{(?<declarations>[^}]*)\}/);

      expect(row).not.toBeNull();
      expect(row[1]).toMatch(/width:\s*100%/);
    });

    test("the rail width transition carries no interpolate-size hint", () => {
      expect.hasAssertions();

      // Both ends of the transition are pixel lengths now, so WebKit animates
      // The rail like every other WebView. `interpolate-size` is a Chromium-only
      // Crutch for keyword widths and must not come back.
      const sidebar = requireMatch(/\.sidebar\s*\{(?<declarations>[^}]*)\}/);

      expect(sidebar).not.toBeNull();
      expect(sidebar[1]).toMatch(/transition:[\s\S]*?width 0\.18s/);
      expect(sidebar[1]).not.toMatch(/interpolate-size\s*:/);
    });

    test("the expanding labels fade and slide in", () => {
      expect.hasAssertions();
      // The rail's width is fixed, so the labels carry the expand motion.
      expect(styles).toMatch(/@keyframes\s+sidebar-label-in/);

      const expandedLabels = requireMatch(
        /\.sidebar-dock:hover \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      );

      expect(expandedLabels).not.toBeNull();
      expect(expandedLabels[1]).toMatch(/animation:\s*sidebar-label-in/);
    });

    test("the keyboard-open class expands the rail like hover and focus", () => {
      expect.hasAssertions();

      // Keyboard navigation holds the rail open through a React-owned class,
      // Not through `:has(:focus-visible)` alone: the class cannot flicker
      // Between key presses, so the labels keep one steady computed style.
      const open = requireMatch(
        /\.sidebar-dock\.sidebar-dock--open:not\(\.sidebar-dock--pinned\) \.sidebar\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(open).not.toBeNull();
      expect(open[1]).toMatch(/width:\s*var\(--sidebar-expanded-width\)/);
    });
  },
  registerSidebarDockStyles = function registerSidebarDockStyles(): void {
    test("the keyboard-open class shows the labels with the entrance", () => {
      expect.hasAssertions();

      const labels = requireMatch(
        /\.sidebar-dock\.sidebar-dock--open \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      );

      expect(labels).not.toBeNull();
      expect(labels[1]).toMatch(/display:\s*block/);
      expect(labels[1]).toMatch(/animation:\s*sidebar-label-in/);
    });

    test("the collapsed-rail rules yield to the keyboard-open class", () => {
      expect.hasAssertions();
      // The centred collapsed-rail rules must not match while keyboard-open
      // (or pinned), or they would fight the open layout whenever focus
      // Visibility flickers between key presses.
      expect(styles).toMatch(
        /\.sidebar-dock:not\(\.sidebar-dock--open\):not\(\.sidebar-dock--pinned\):not\(\s*:hover\s*\):not\(:has\(:focus-visible\)\)\s+\.sidebar-link--cursor/,
      );
    });

    test("the cursor link is ringed so focus is visible", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sidebar-link--cursor\s*\{[^}]*box-shadow:\s*inset 0 0 0 1\.5px var\(--rail-accent\)/,
      );
    });

    test("the cursor ring replaces the default focus outline", () => {
      expect.hasAssertions();
      // Every cursor stop already draws its own ring, so the global
      // :focus-visible outline would double it. The outline is dropped only on
      // Cursor stops; a plain Tab focus keeps the browser outline.
      expect(styles).toMatch(/\.sidebar-link--cursor:focus-visible/);
      expect(styles).toMatch(/\.sidebar-pin--cursor:focus-visible/);
      expect(styles).toMatch(/outline:\s*none/);
    });

    test("the reduced-motion block drops the sidebar transition", () => {
      expect.hasAssertions();

      const block = requireMatch(
        /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
      );

      expect(block).not.toBeNull();
      expect(block[1]).toMatch(/\.sidebar[\s,{]/);
      expect(block[1]).toMatch(/transition:\s*none/);
    });

    test("the reduced-motion block drops the pinned label entrance too", () => {
      expect.hasAssertions();

      const block = requireMatch(
        /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
      );

      expect(block).not.toBeNull();
      expect(block[1]).toMatch(/sidebar-dock--pinned \.sidebar-link-label/);
    });

    // Collapsed, every collection and showcase row carries a second line of
    // Identity under its shared glyph: the note count in tabular figures, or
    // The name's initials. The expanding rail swaps it for the readable name.
    test("the collapsed identity mark uses tabular figures and yields to the name", () => {
      expect.hasAssertions();

      expectCssBlock(/\.sidebar-link-mark\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/font-variant-numeric:\s*tabular-nums/] },
      ]);
      expectCssBlock(
        /\.sidebar-dock \.sidebar-link-mark\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/display:\s*block/] }],
      );
      expectCssBlock(
        /\.sidebar-dock:hover \.sidebar-link-mark,[\s\S]*?\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/display:\s*none/] }],
      );
      expectStyleMatches([
        /\.sidebar-dock.sidebar-dock--open \.sidebar-link-mark/,
      ]);
    });

    // The mark overlays the glyph instead of sharing its column, so the rail's
    // Rows keep one height and never jump as hover or focus swaps the mark for
    // The name.
    test("the collapsed mark overlays the glyph instead of growing the row", () => {
      expect.hasAssertions();

      const mark = requireMatch(
        /\.sidebar-link-mark\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(mark).not.toBeNull();
      expect(mark[1]).toMatch(/position:\s*absolute/);

      {
        const link = requireMatch(
          /\.sidebar-dock \.sidebar-link\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(link).not.toBeNull();
        expect(link[1]).not.toMatch(/flex-direction:\s*column/);
      }
    });

    // The pin holds the expanded rail in flow: the dock and the rail take the
    // 288px width, so the table reflows beside them instead of being overlaid.
    test("the pin holds the rail in flow at the expanded width", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /\.sidebar-dock--pinned\s*\{[^}]*width:\s*var\(--sidebar-expanded-width\)/,
      );
      expect(styles).toMatch(
        /\.sidebar-dock\.sidebar-dock--pinned \.sidebar\s*\{[^}]*width:\s*var\(--sidebar-expanded-width\)/,
      );
    });

    test("a pinned rail shows the labels without hover or focus", () => {
      expect.hasAssertions();

      const labels = requireMatch(
        /\.sidebar-dock--pinned \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      );

      expect(labels).not.toBeNull();
      expect(labels[0]).toMatch(/\.sidebar-group-name/);
      expect(labels[1]).toMatch(/display:\s*block/);
      expect(styles).toMatch(
        /\.sidebar-dock--pinned \.sidebar-pin\s*\{[^}]*display:\s*inline-flex/,
      );
    });
  },
  registerSidebarResponsiveStyles =
    function registerSidebarResponsiveStyles(): void {
      test("the pin toggle appears with the labels, never on the bare rail", () => {
        expect.hasAssertions();

        const pin = requireMatch(/\.sidebar-pin\s*\{(?<declarations>[^}]*)\}/);

        expect(pin).not.toBeNull();
        expect(pin[1]).toMatch(/display:\s*none/);
        expect(styles).toMatch(/\.sidebar-dock:hover \.sidebar-pin/);
        expect(styles).toMatch(
          /\.sidebar-dock\.sidebar-dock--open \.sidebar-pin/,
        );
      });

      // The app follows the window with no breakpoint-specific shell layout: a
      // Narrow window shrinks the main area and the rail, and there is no
      // Narrow-screen drawer to conflict with the "b" rail shortcut. The Note
      // Editor's form grids do stack at a narrow width (see the note editor
      // Suite); no width-based query may reach the shell.
      test("width-based queries never reshape the shell", () => {
        expect.hasAssertions();

        const headers = requireMatch(/@media[^{]*\bwidth\b[^{]*\{/g);

        // The Note editor's one query exists; the shell stays out of all of them.
        expect(headers.length).toBeGreaterThan(0);

        for (const header of headers) {
          const block = atRule(styles, header);

          expect(block).not.toBeNull();
          expect(block).not.toMatch(
            /\.sidebar|drawer|app-shell|\.app-main|#root/,
          );
        }
      });

      test("has no drawer, hamburger, or backdrop selectors", () => {
        expect.hasAssertions();
        expect(styles).not.toMatch(/drawer-open/);
        expect(styles).not.toMatch(/\.sidebar-hamburger/);
        expect(styles).not.toMatch(/\.sidebar-backdrop/);
      });
    },
  registerSlideshowFrameStyles = function registerSlideshowFrameStyles(): void {
    // The slideshow floats over the app like the image preview: a full-viewport
    // Scrim with the slideshow panel on top, so the sidebar stays visible and
    // Hoverable behind it instead of being covered by an opaque panel.
    test("scrims the viewport with the image-preview tint", () => {
      expect.hasAssertions();

      const overlay = requireMatch(
        /\.slideshow-screen--overlay\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(overlay).not.toBeNull();
      expect(overlay[1]).toMatch(/position:\s*fixed/);
      expect(overlay[1]).toMatch(/inset:\s*0/);
      expect(overlay[1]).toMatch(/background:\s*rgba\(0,\s*0,\s*0,\s*0\.88\)/);
      // The scrim carries the on-dark text colour so the image preview, which is
      // A sibling of the panel, still inherits readable light text.
      expect(overlay[1]).toMatch(/color:\s*var\(--on-dark-text\)/);
    });

    // The panel fills the scrim so the slideshow keeps the estate the old
    // Near-full-viewport panel had.
    test("the slideshow panel fills the scrim", () => {
      expect.hasAssertions();

      const panel = requireMatch(
        /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(panel).not.toBeNull();
      expect(panel[1]).toMatch(/background:\s*var\(--on-dark-bg\)/);
      expect(panel[1]).toMatch(/height:\s*calc\(100vh - 32px\)/);
    });

    // The room keeps the scrim's 16px gutter and its own height never scrolls.
    // Wide, two-column pages shrink the plates to fit; only the stacked page
    // Scrolls, and it scrolls as one card.
    test("the wide room fits and the stacked page scrolls once", () => {
      expect.hasAssertions();

      expectCssBlock(
        /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /height:\s*calc\(100dvh - 32px\)/,
              /display:\s*flex/,
              /overflow:\s*hidden/,
            ],
          },
        ],
      );
      expectCssBlock(
        /\.slideshow-screen--overlay \.slide-card\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/overflow-y:\s*auto/] }],
      );
      expectAtRule("@media (min-width: 1101px)", [
        /\.slideshow-screen--overlay \.slide-card\s*\{[^}]*overflow:\s*hidden/,
        /grid-auto-rows:\s*minmax\(0,\s*1fr\)/,
        /position:\s*absolute/,
        /object-fit:\s*contain/,
      ]);
    });

    // The slideshow is fluid: it has no floor, so a 1024px window keeps the
    // Page and both turns reachable instead of scrolling the overlay sideways.
    test("the slideshow panel is fluid instead of holding a floor", () => {
      expect.hasAssertions();

      const panel = requireMatch(
        /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(panel).not.toBeNull();
      expect(panel[1]).not.toMatch(/min-width:\s*calc\(1200px - 32px\)/);
      expect(panel[1]).toMatch(/width:\s*100%/);
      expect(panel[1]).toMatch(/max-width:\s*1400px/);
    });

    // Below the card's two-column width the entry leads and the plates follow,
    // So the catalogue values stay readable before the images take the width.
    test("the slide card stacks the entry above the plates when narrow", () => {
      expect.hasAssertions();

      const narrow = requireMatch(
        /@media \(max-width: 1100px\)\s*\{(?<body>[\s\S]*?)\n\}/,
      );

      expect(narrow).not.toBeNull();
      expect(narrow[1]).toMatch(
        /\.slide-card\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
      );
      expect(narrow[1]).toMatch(/\.slide-meta\s*\{[^}]*order:\s*-1/);
    });

    // The top bar gives way instead of widening the room: both its halves wrap.
    test("the slideshow top bar wraps", () => {
      expect.hasAssertions();

      const topbar = requireMatch(
        /\.slideshow-topbar\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(topbar).not.toBeNull();
      expect(topbar[1]).toMatch(/flex-wrap:\s*wrap/);

      {
        const actions = requireMatch(
          /\.slideshow-topbar-actions\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(actions).not.toBeNull();
        expect(actions[1]).toMatch(/flex-wrap:\s*wrap/);
      }
    });

    // Both turns stay reachable at a short window: the foot sticks to the room.
    test("the neighbour turns stay pinned to the room", () => {
      expect.hasAssertions();

      const foot = requireMatch(
        /\.slideshow-foot\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(foot).not.toBeNull();
      expect(foot[1]).toMatch(/position:\s*sticky/);
      expect(foot[1]).toMatch(/bottom:\s*0/);
    });

    // Spacing follows the documented 4px base with 8/12/16/24/32 as the working
    // Steps, so the catalogue page's new rules must not introduce their own
    // 1/2/5/10/20px rhythm.
    test("the catalogue page's spacing snaps to the documented steps", () => {
      expect.hasAssertions();

      expectCssBlock(/\.slideshow-progress\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/gap:\s*4px/] },
      ]);
      expectCssBlock(/\.slideshow-turn-text\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/gap:\s*4px/] },
      ]);
      expectCssBlock(/\.slideshow-foot\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/margin-top:\s*24px/] },
      ]);
      expectCssBlock(/\.slideshow-filter-chip\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/padding:\s*4px 12px/] },
      ]);
    });

    // The turn's direction reads as the presentation room label — 600 weight at
    // 0.68rem with 0.12em tracking — instead of an invented third label step.
    test("the turn direction wears the presentation room label", () => {
      expect.hasAssertions();

      const direction = requireMatch(
        /\.slideshow-turn-direction\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(direction).not.toBeNull();
      expect(direction[1]).toMatch(/font-size:\s*0\.68rem/);
      expect(direction[1]).toMatch(/font-weight:\s*600/);
      expect(direction[1]).toMatch(/letter-spacing:\s*0\.12em/);
    });

    test("the edit-note overlay keeps its own vertical scroll", () => {
      expect.hasAssertions();

      const overlay = requireMatch(
        /\.edit-note-overlay\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(overlay).not.toBeNull();
      expect(overlay[1]).toMatch(/overflow:\s*auto/);
      expect(overlay[1]).not.toMatch(/overflow-y/);
    });
  },
  registerSlideshowLayoutStyles =
    function registerSlideshowLayoutStyles(): void {
      test("the edit-note frame is fluid instead of holding a floor", () => {
        expect.hasAssertions();

        const frame = requireMatch(
          /\.edit-note-overlay-frame\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(frame).not.toBeNull();
        // The 1120px working width is the ceiling; a narrow window shrinks it.
        expect(frame[1]).toMatch(
          /width:\s*min\(100%,\s*var\(--note-editor-width\)\)/,
        );
      });

      test("the edit-note content fills the note editor's column", () => {
        expect.hasAssertions();

        const content = requireMatch(
          /\.edit-note-overlay-content\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(content).not.toBeNull();
        expect(content[1]).toMatch(
          /width:\s*min\(100%,\s*var\(--note-editor-width\)\)/,
        );
      });

      test("the note editor's routed screen matches the overlay width", () => {
        expect.hasAssertions();

        const screen = requireMatch(
          /\.note-editor-screen\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(screen).not.toBeNull();
        expect(screen[1]).toMatch(/width:\s*auto/);
        expect(screen[1]).toMatch(/margin:\s*0\s+-24px/);

        {
          const panel = requireMatch(
            /\.note-editor-screen > \.panel\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(panel).not.toBeNull();
          expect(panel[1]).toMatch(
            /width:\s*min\(100%,\s*var\(--note-editor-width\)\)/,
          );
          expect(panel[1]).toMatch(/margin:\s*0 auto/);
        }
      });

      test("the routed note editor scrolls like the collection overlay", () => {
        expect.hasAssertions();

        const screen = requireMatch(
          /\.note-editor-screen\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(screen).not.toBeNull();
        expect(screen[1]).toMatch(/overflow-y:\s*auto/);
        expect(screen[1]).toMatch(/padding:\s*0 24px 28px/);

        {
          const panel = requireMatch(
            /\.note-editor-screen > \.panel\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(panel).not.toBeNull();
          expect(panel[1]).toMatch(/overflow:\s*visible/);
          expect(panel[1]).toMatch(/flex:\s*0 0 auto/);
        }
      });

      test("the note editor's action row wraps and Delete stands apart", () => {
        expect.hasAssertions();

        const actions = requireMatch(
          /\.note-editor-heading > \.inline-actions\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(actions).not.toBeNull();
        expect(actions[1]).toMatch(/flex-wrap:\s*wrap/);

        {
          const dangerZone = requireMatch(
            /\.note-editor-danger-zone\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(dangerZone).not.toBeNull();
          expect(dangerZone[1]).toMatch(/border-top:/);
        }
      });

      test("the note editor's title takes the Display voice", () => {
        expect.hasAssertions();

        expectCssBlock(
          /\.collection-title-row h1,\s*\n\.note-editor-title h1\s*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /font-size:\s*1\.3125rem/,
                /font-weight:\s*800/,
                /letter-spacing:\s*-0\.01em/,
                /text-transform:\s*uppercase/,
              ],
            },
          ],
        );
        expectCssBlock(/\.note-editor-title\s*\{(?<declarations>[^}]*)\}/, [
          { group: 1, patterns: [/display:\s*grid/] },
        ]);
      });

      test("the note editor's fields grow with the wider panel", () => {
        expect.hasAssertions();

        const fields = requireMatch(
          /#edit-note-form \.field-block > input,\s*#edit-note-form \.url-field-row > input\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(fields).not.toBeNull();
        expect(fields[1]).toMatch(/min-height:\s*44px/);
        expect(fields[1]).toMatch(/font-size:\s*0\.95rem/);
      });

      test("the note editor's textarea keeps its taller floor", () => {
        expect.hasAssertions();

        const textarea = requireMatch(
          /#edit-note-form \.field-block > textarea\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(textarea).not.toBeNull();
        expect(textarea[1]).toMatch(/min-height:\s*96px/);
        expect(textarea[1]).toMatch(/font-size:\s*0\.95rem/);
      });

      test("the scrape-conflict overlay shares the fluid frame", () => {
        expect.hasAssertions();
        // No rule reintroduces the editor's old 1200px floor, on the conflict
        // Overlay or anywhere else.
        expect(styles).not.toMatch(/calc\(1200px - 48px\)/);
        expect(styles).not.toMatch(
          /\.scrape-conflict-overlay-(?<part>frame|content)\s*\{/,
        );
      });

      test("the note editor's grids stay two columns above the breakpoint", () => {
        expect.hasAssertions();

        for (const selector of ["form-grid", "image-slot-grid"]) {
          const grid = requireMatch(
            new RegExp(`^\\.${selector}\\s*\\{([^}]*)\\}`, "m"),
          );

          expect(grid).not.toBeNull();
          expect(grid[1]).toMatch(
            /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
          );
        }
      });
    },
  registerSlideshowContentStyles =
    function registerSlideshowContentStyles(): void {
      describe("a narrow window stacks the note editor's grids and actions", () => {
        test("a narrow window stacks the note editor's grids and actions", () => {
          expect.hasAssertions();

          const narrow = atRule(styles, "@media (max-width: 900px)");

          expect(narrow).not.toBeNull();
          expect(narrow).toContain("#edit-note-form");
          expect(narrow).toContain(".image-slot-grid");
          expect(narrow).toContain(".scrape-conflict-values");
        });

        test("a narrow window relaxes the conflict panel's grid and actions", () => {
          expect.hasAssertions();

          const narrow = atRule(styles, "@media (max-width: 900px)");

          expect(narrow).not.toBeNull();
          expect(narrow).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
          expect(narrow).toMatch(
            /\.scrape-conflict-panel \.inline-actions\s*\{[^}]*flex-wrap:\s*wrap/,
          );
        });
      });

      test("the image popover scrolls instead of squeezing", () => {
        expect.hasAssertions();

        const overlay = requireMatch(
          /\.image-popover-overlay\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(overlay).not.toBeNull();
        expect(overlay[1]).toMatch(/overflow:\s*auto/);
      });

      test("the image popover keeps one room size across Fit and zoom", () => {
        expect.hasAssertions();
        // The panel's height follows the plate. A viewport-tall room for the zoom
        // View grew the panel on 1:1, and the fast wheel back to Fit could leave
        // The well collapsed around a crop of the lifted plate.
        expect(styles).not.toMatch(/\.image-popover-content--zoomed\s*\{/);

        const well = requireMatch(
          /\.image-popover-image-wrap--zoomed\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(well).not.toBeNull();
        expect(well[1]).toMatch(/overflow:\s*hidden/);
        // The well takes its height from the component's fit measurement, so no
        // Rule may size it and collapse the row to the arrows.
        expect(well[1]).not.toMatch(/height:/);

        // The lifted plate is placed and sized from state, so no rule can re-lift
        // It after React has returned to Fit.
        expect(styles).not.toMatch(
          /\.image-popover-image-wrap--zoomed img\s*\{/,
        );
      });

      test("the image popover content fits a narrow window", () => {
        expect.hasAssertions();

        expectCssBlock(/\.image-popover-content\s*\{(?<declarations>[^}]*)\}/, [
          {
            absent: [/min-width:/],
            group: 1,
            patterns: [
              /width:\s*min\(1400px,\s*96vw\)/,
              /max-width:\s*100%/,
              /margin:\s*auto/,
            ],
          },
        ]);
        expectCssBlock(/\.image-popover-topbar\s*\{(?<declarations>[^}]*)\}/, [
          { group: 1, patterns: [/flex-wrap:\s*wrap/] },
        ]);
      });

      test("the image popover zoom is one 36px scale instrument", () => {
        expect.hasAssertions();
        expect(styles).toMatch(/\.image-popover-zoom\s*\{[^}]*height:\s*36px/);

        // The known scales are one segmented block, split by a hairline, and the
        // Ladder stepper sits beside it. The split is an internal divider, so it
        // Takes the 0.1-alpha token rather than the 0.18 structural border.
        const segments = requireMatch(
          /\.image-popover-zoom-segments\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(segments).not.toBeNull();
        expect(segments[1]).toMatch(
          /border-right:\s*1px solid var\(--border-soft\)/,
        );
      });

      test("the image popover side toggle holds its pressed state", () => {
        expect.hasAssertions();

        expectCssBlock(
          /\.image-popover-sides,[^{]*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [/border-radius:\s*var\(--radius-control\)/],
            },
          ],
        );
        expectCssBlock(
          /\.image-popover-side-button\[aria-pressed="true"\][^{]*\{(?<declarations>[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /background:\s*var\(--accent-soft\)/,
                /color:\s*var\(--accent-strong\)/,
              ],
            },
          ],
        );
        expectCssBlock(
          /\.image-popover-side-button\[aria-disabled="true"\][^{]*\{(?<declarations>[^}]*)\}/,
          [{ group: 1, patterns: [/opacity:\s*0\.45/] }],
        );
      });

      test("the image popover empty state is a smaller frame", () => {
        expect.hasAssertions();

        const empty = requireMatch(
          /\.image-popover-empty-state\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(empty).not.toBeNull();
        expect(empty[1]).toMatch(/width:\s*min\(420px,\s*100%\)/);
        expect(empty[1]).toMatch(/min-height:\s*min\(30vh,\s*280px\)/);

        {
          const file = requireMatch(
            /\.image-popover-empty-file\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(file).not.toBeNull();
          expect(file[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
        }
      });

      test("the image popover content owns the on-dark text colour", () => {
        expect.hasAssertions();

        // The popover mounts standalone in the showcase, outside the slideshow
        // Scrim that used to supply the text colour: without its own colour the
        // Arrows, counter, and note label inherit the host's dark text and fade
        // Into the dark background.
        const content = requireMatch(
          /\.image-popover-content\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(content).not.toBeNull();
        expect(content[1]).toMatch(/color:\s*var\(--on-dark-text\)/);
      });

      // One room: both overlay roots map their on-dark roles onto the Editor's own
      // Neutral ladder and deep-red action ramp, so the two presentation screens
      // Read as the same app as the Table and the rest of the Editor is untouched.
      test("both overlay roots map the room to the app's neutral ladder", () => {
        expect.hasAssertions();

        const palette = roomPalette();
        verifyMatch(palette, [
          {
            group: 1,
            patterns: [
              /--on-dark-bg:\s*var\(--surface-3\)/,
              /--on-dark-bg-translucent:\s*var\(--surface-3\)/,
              /--on-dark-surface:\s*var\(--surface\)/,
              /--on-dark-text:\s*var\(--text\)/,
              /--on-dark-muted:\s*var\(--text-muted\)/,
              /--on-dark-label:\s*var\(--text-muted\)/,
              /--on-dark-border:\s*var\(--border\)/,
              /--on-dark-border-strong:\s*var\(--border-control\)/,
              /--on-dark-link:\s*var\(--accent-strong\)/,
            ],
          },
        ]);
      });

      // The room tokens are new names shared by both directions, so the seam is
      // The same whichever palette wins.
      test("the room defines its wash, plate and inset tokens", () => {
        expect.hasAssertions();

        const palette = roomPalette();

        expect(palette).not.toBeNull();
        expect(palette[1]).toMatch(
          /--on-dark-wash:\s*rgba\(37,\s*40,\s*43,\s*0\.04\)/,
        );
        expect(palette[1]).toMatch(
          /--on-dark-wash-strong:\s*rgba\(37,\s*40,\s*43,\s*0\.08\)/,
        );
        expect(palette[1]).toMatch(/--on-dark-plate:\s*var\(--surface\)/);
        expect(palette[1]).toMatch(/--on-dark-inset:\s*var\(--surface-2\)/);
      });
    },
  registerSlideshowThemeStyles = function registerSlideshowThemeStyles(): void {
    // The warm paper world is gone: no glow token, no warm focus exception, and
    // No separate plate ring. The overlays use the app's standard red ring.
    test("the room carries no warm glow or separate focus colour", () => {
      expect.hasAssertions();
      expect(styles).not.toMatch(/--on-dark-glow/);
      expect(styles).not.toMatch(/--on-dark-focus/);
      expect(styles).not.toMatch(/\.slide-images::before/);
      expect(styles).not.toMatch(
        /\.slideshow-screen--overlay \.slide-thumb-btn:focus-visible/,
      );
    });

    // The room's browser surfaces belong to the app: selection takes the Table's
    // Red wash rather than the platform blue, and the caret follows the app's
    // Accent. The overlay's scrollbar is inked from the neutral hairline too.
    test("the room owns selection, caret and scrollbar colour", () => {
      expect.hasAssertions();

      expectCssBlock(
        /\.slideshow-screen--overlay ::selection,\s*\n\.image-popover-overlay ::selection\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /background:\s*var\(--accent-wash-strong\)/,
              /color:\s*var\(--text\)/,
            ],
          },
        ],
      );
      expectCssBlock(
        /\.slideshow-screen--overlay input,\s*\n\.image-popover-overlay input\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/caret-color:\s*var\(--accent\)/] }],
      );
      expectCssBlock(
        /\.slideshow-screen--overlay,\s*\n\.image-popover-overlay\s*\{\s*scrollbar-width:\s*thin;\s*\n\s*scrollbar-color:(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/var\(--on-dark-border-strong\)\s*transparent/],
          },
        ],
      );
    });

    // The curated grade keeps the Table's catalogue bands in the room, so a 66
    // Reads as uncirculated in both surfaces. The tints are the same semantic
    // Pair, not a new room hue.
    test("the slideshow grade wears the Table's catalogue bands", () => {
      expect.hasAssertions();

      expectCssBlock(/\.slide-grade\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /border-radius:\s*var\(--radius-pill\)/,
            /font-variant-numeric:\s*tabular-nums/,
          ],
        },
      ]);
      expectCssBlock(/\.slide-grade--unc\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /color:\s*var\(--success\)/,
            /background:\s*var\(--success-bg\)/,
          ],
        },
      ]);
      expectCssBlock(/\.slide-grade--choice\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /color:\s*var\(--warning\)/,
            /background:\s*var\(--warning-bg\)/,
          ],
        },
      ]);
      expectCssBlock(/\.slide-grade--circulated\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/color:\s*var\(--on-dark-muted\)/] },
      ]);
    });

    // On paper a tag is just a tag: the slideshow takes the ordinary Ochre
    // Family instead of a dark-room wash.
    test("the slideshow tags wear the ordinary tag family", () => {
      expect.hasAssertions();

      const tag = requireMatch(
        /\.slideshow-screen \.tag\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(tag).not.toBeNull();
      expect(tag[1]).toMatch(/background:\s*var\(--tag-bg\)/);
      expect(tag[1]).toMatch(/border:\s*1px solid var\(--tag-border\)/);
      expect(tag[1]).toMatch(/color:\s*var\(--tag-text\)/);
      expect(tag[1]).not.toMatch(/rgba\(247,\s*185,\s*40/);
    });

    // The shared chrome uses the app's own control surfaces: white buttons on the
    // Grey ground, a white image mat, and neutral washes for empty states.
    test("the overlay chrome uses the app's control surfaces", () => {
      expect.hasAssertions();

      const rules = [
        [
          /\.counter-pill\s*\{(?<declarations>[^}]*)\}/,
          /background:\s*var\(--surface\)/,
        ],
        [
          /\.note-counter-label\s*\{(?<declarations>[^}]*)\}/,
          /color:\s*var\(--text-muted\)/,
        ],
        [
          /\.arrow-button\s*\{(?<declarations>[^}]*)\}/,
          /background:\s*var\(--surface\)/,
        ],
        [
          /\.slide-thumb-btn\s*\{(?<declarations>[^}]*background:[^}]*)\}/,
          /background:\s*var\(--on-dark-plate\)/,
        ],
        [
          /\.slide-thumb-placeholder\s*\{(?<declarations>[^}]*)\}/,
          /background:\s*var\(--on-dark-wash\)/,
        ],
        [
          /\.image-popover-empty-state\s*\{(?<declarations>[^}]*)\}/,
          /background:\s*var\(--on-dark-wash\)/,
        ],
        [
          /\.scraped-details-panel\s*\{(?<declarations>[^}]*)\}/,
          /background:\s*var\(--on-dark-inset\)/,
        ],
      ];

      for (const [pattern, assertion] of rules) {
        const rule = requireMatch(pattern);

        expect(rule, String(pattern)).not.toBeNull();
        expect(rule[1], String(pattern)).toMatch(assertion);
      }
    });

    test("the overlay hover states use the red action wash", () => {
      expect.hasAssertions();

      const rules = [
        [
          /\.arrow-button:hover:not\(:disabled\)\s*\{(?<declarations>[^}]*)\}/,
          /background:\s*var\(--accent-soft\)/,
        ],
        [
          /\.slide-thumb-btn:hover\s*\{\s*(?<declarations>background:[^}]*)\}/,
          /background:\s*var\(--accent-soft\)/,
        ],
        [
          /\.image-popover-zoom-button:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{(?<declarations>[^}]*)\}/,
          /background:\s*var\(--accent-soft\)/,
        ],
      ];

      for (const [pattern, assertion] of rules) {
        const rule = requireMatch(pattern);

        expect(rule, String(pattern)).not.toBeNull();
        expect(rule[1], String(pattern)).toMatch(assertion);
      }
    });

    test("no hardcoded neutral white wash remains in the two screens", () => {
      expect.hasAssertions();

      const start = styles.indexOf(".slideshow-screen--overlay {"),
        end = styles.indexOf(".url-field-row {");

      expect(start).toBeGreaterThan(-1);
      expect(end).toBeGreaterThan(start);
      expect(styles.slice(start, end)).not.toMatch(
        /rgba\(\s*255,\s*255,\s*255/,
      );
    });

    test("the slideshow panel keeps its deep floating shadow tokens", () => {
      expect.hasAssertions();
      expect(styles).toMatch(
        /--shadow-room:\s*0 30px 80px rgba\(0,\s*0,\s*0,\s*0\.36\)/,
      );

      const panel = requireMatch(
        /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(panel).not.toBeNull();
      expect(panel[1]).toMatch(/box-shadow:\s*var\(--shadow-room\)/);

      {
        const content = requireMatch(
          /\.image-popover-content\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(content).not.toBeNull();
        expect(content[1]).toMatch(
          /box-shadow:\s*var\(--shadow-room-content\)/,
        );
      }
    });

    test("the room remap stays scoped and leaves the global ink room alone", () => {
      expect.hasAssertions();
      expect(styles).toMatch(/--on-dark-bg:\s*#25282b/);
      expect(styles).toMatch(/--on-dark-text:\s*#ffffff/);

      const palette = roomPalette();

      expect(palette).not.toBeNull();
      // Accent stays the global brand red; the room only remaps roles.
      expect(palette[1]).not.toMatch(/--on-dark-accent/);
    });

    test("focus inside the overlays uses the app's red ring", () => {
      expect.hasAssertions();
      // The overlays no longer carry their own focus colour: the global 2px red
      // Ring applies, so focus reads the same as the table, menus and fields.
      expect(styles).not.toMatch(
        /\.slideshow-screen--overlay :focus-visible,\s*\n\.image-popover-overlay :focus-visible/,
      );

      const global = requireMatch(
        /:focus-visible\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(global).not.toBeNull();
      expect(global[1]).toMatch(/outline:\s*2px solid var\(--accent\)/);
    });
  },
  registerSlideshowDetailStyles =
    function registerSlideshowDetailStyles(): void {
      test("the counter keeps a visible focus ring inside the overlays", () => {
        expect.hasAssertions();

        // The shared counter zeroes the browser outline on :focus, so the overlays
        // Must put a ring back on the field where typing lands.
        const ring = requireMatch(
          /\.slideshow-screen--overlay \.note-counter-input:focus-visible,\s*\n\.image-popover-overlay \.note-counter-input:focus-visible\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(ring).not.toBeNull();
        expect(ring[1]).toMatch(/outline:\s*2px solid var\(--accent\)/);
      });

      // The shortcut bubble keeps its own dark ground; its label must stay white
      // Rather than inheriting the app's ink.
      test("the shortcut bubble stays white inside the light overlays", () => {
        expect.hasAssertions();

        const bubble = requireMatch(
          /\.slideshow-screen--overlay \[data-shortcut\]::after,\s*\n\.image-popover-overlay \[data-shortcut\]::after\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(bubble).not.toBeNull();
        expect(bubble[1]).toMatch(/color:\s*#ffffff/);
      });

      // The prototype's catalogue-page details are part of the look: a large
      // Uppercase title, muted issue and notes, and rules around the data grid.
      test("the slideshow metadata keeps the prototype hierarchy", () => {
        expect.hasAssertions();

        expectCssBlock(/\.slide-meta h1\s*\{(?<declarations>[^}]*)\}/, [
          {
            group: 1,
            patterns: [/font-size:\s*2\.1rem/, /line-height:\s*1\.12/],
          },
        ]);
        expectCssBlock(/\.slide-issue\s*\{(?<declarations>[^}]*)\}/, [
          {
            group: 1,
            patterns: [
              /color:\s*var\(--on-dark-muted\)/,
              /font-size:\s*0\.94rem/,
            ],
          },
        ]);
        expectCssBlock(/\.slide-notes\s*\{(?<declarations>[^}]*)\}/, [
          {
            group: 1,
            patterns: [/color:\s*var\(--on-dark-muted\)/, /max-width:\s*68ch/],
          },
        ]);
      });

      test("the detail grid is framed by room hairlines", () => {
        expect.hasAssertions();

        expectCssBlock(/\.detail-grid\s*\{(?<declarations>[^}]*)\}/, [
          {
            group: 1,
            patterns: [
              /border-top:\s*1px solid var\(--on-dark-border\)/,
              /border-bottom:\s*1px solid var\(--on-dark-border\)/,
              /padding:\s*14px 0/,
              /gap:\s*9px 16px/,
            ],
          },
        ]);
        expectCssBlock(/\.detail-grid strong\s*\{(?<declarations>[^}]*)\}/, [
          {
            group: 1,
            patterns: [/color:\s*var\(--on-dark-muted\)/, /font-weight:\s*600/],
          },
        ]);
      });

      test("the scraped details keep their muted and ink hierarchy", () => {
        expect.hasAssertions();

        const copy = requireMatch(
          /\.scraped-details-grid p\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(copy).not.toBeNull();
        expect(copy[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
        expect(copy[1]).toMatch(/font-size:\s*0\.86rem/);

        {
          const strong = requireMatch(
            /\.scraped-details-grid strong\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(strong).not.toBeNull();
          expect(strong[1]).toMatch(/color:\s*var\(--on-dark-text\)/);
          expect(strong[1]).toMatch(/font-weight:\s*600/);
        }
      });

      // The plates are the room now: the image column takes three fifths, the
      // Meta column two, and a plate scales with the viewport instead of the old
      // 220px cap.
      test("the slide card gives the plates the larger share and the room's height", () => {
        expect.hasAssertions();

        const card = requireMatch(/\.slide-card\s*\{(?<declarations>[^}]*)\}/);

        expect(card).not.toBeNull();
        expect(card[1]).toMatch(
          /grid-template-columns:\s*minmax\(0,\s*3fr\)\s*minmax\(0,\s*2fr\)/,
        );

        {
          const plate = requireMatch(
            /\.slide-thumb-btn img\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(plate).not.toBeNull();
          expect(plate[1]).toMatch(
            /max-height:\s*clamp\(180px,\s*calc\(\(100vh - 330px\) \/ 2\),\s*520px\)/,
          );
          expect(plate[1]).not.toMatch(/max-height:\s*220px/);
        }
      });

      // The curated scrape keeps its narrow two-column grid, and the source URL
      // Stays on one line as a host link rather than wrapping as a raw address.
      test("the curated scrape keeps a compact grid and a one-line source", () => {
        expect.hasAssertions();

        const curated = requireMatch(
          /\.slide-meta \.scraped-details-grid--curated\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(curated).not.toBeNull();
        expect(curated[1]).toMatch(/minmax\(140px,\s*1fr\)/);

        {
          const source = requireMatch(
            /\.scraped-detail-source\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(source).not.toBeNull();
          expect(source[1]).toMatch(/white-space:\s*nowrap/);
          expect(source[1]).toMatch(/text-overflow:\s*ellipsis/);
        }
      });

      test("the slideshow tags keep the prototype chip type", () => {
        expect.hasAssertions();

        const tag = requireMatch(
          /\.slideshow-screen \.tag\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(tag).not.toBeNull();
        expect(tag[1]).toMatch(/padding:\s*3px 11px/);
        expect(tag[1]).toMatch(/font-size:\s*0\.78rem/);
        expect(tag[1]).toMatch(/letter-spacing:\s*0\.01em/);

        {
          const list = requireMatch(
            /\.slideshow-screen \.tag-list\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(list).not.toBeNull();
          expect(list[1]).toMatch(/gap:\s*7px/);
        }
      });

      // The room has a distinct ochre label role in the prototype (6.2:1 on the
      // Paper panel), so eyebrows and plate labels are not the grey muted text.
      test("the room label roles use the ochre label token", () => {
        expect.hasAssertions();

        const eyebrow = requireMatch(
          /\.slideshow-screen \.eyebrow,\s*\n\.image-popover-content \.eyebrow\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(eyebrow).not.toBeNull();
        expect(eyebrow[1]).toMatch(/color:\s*var\(--on-dark-label\)/);

        {
          const label = requireMatch(
            /\.slide-thumb-label\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(label).not.toBeNull();
          expect(label[1]).toMatch(/color:\s*var\(--on-dark-label\)/);
        }
      });

      test("the slide label and popover meta keep the prototype type", () => {
        expect.hasAssertions();

        expectCssBlock(/\.slide-thumb-label\s*\{(?<declarations>[^}]*)\}/, [
          {
            group: 1,
            patterns: [
              /font-size:\s*0\.68rem/,
              /font-weight:\s*600/,
              /letter-spacing:\s*0\.12em/,
            ],
          },
        ]);
        expectCssBlock(
          /\.image-popover-note-label\s*\{(?<declarations>[^}]*color:\s*var\(--on-dark-text\)[^}]*)\}/,
          [
            {
              group: 1,
              patterns: [
                /font-size:\s*1\.2rem/,
                /font-weight:\s*800/,
                /letter-spacing:\s*-0\.01em/,
                /text-transform:\s*uppercase/,
              ],
            },
          ],
        );
      });
    },
  registerSlideshowControlStyles =
    function registerSlideshowControlStyles(): void {
      // The topbar is the identity, not chrome: the popover's arrows must sit in
      // The stage's own centring instead of the note page's sticky offset. The
      // Shared arrow stays sticky, so only the popover is released.
      test("the popover arrows are not sticky, and the shared arrow still is", () => {
        expect.hasAssertions();

        const arrow = requireMatch(
          /\.image-popover-arrow\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(arrow).not.toBeNull();
        expect(arrow[1]).toMatch(/position:\s*static/);

        {
          const shared = requireMatch(
            /\.arrow-button\s*\{(?<declarations>[^}]*)\}/,
          );

          expect(shared).not.toBeNull();
          expect(shared[1]).toMatch(/position:\s*sticky/);
        }

        // Equal specificity, so source order is what lets the popover override it.
        expect(styles.indexOf(".image-popover-arrow {")).toBeGreaterThan(
          styles.indexOf(".arrow-button {"),
        );
      });

      // Close keeps its quiet exit in both overlays: the shared 36px box stays and
      // The pill's ground and edge go, so the popover close reads exactly like the
      // Slideshow's, hover included.
      test("the popover close matches the slideshow close", () => {
        expect.hasAssertions();

        const close = requireMatch(
          /\.slideshow-close,\n\.image-popover-close\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(close).not.toBeNull();
        expect(close[1]).toMatch(/background:\s*transparent/);
        expect(close[1]).toMatch(/border-color:\s*transparent/);
        expect(close[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
      });

      test("both overlay closes inherit their shared hover pill", () => {
        expect.hasAssertions();
        // The hover is the shared pill, inherited rather than restated, so the two
        // Closes cannot drift apart.
        expect(styles).not.toMatch(/\.image-popover-close:hover/);
        expect(styles).not.toMatch(/\.slideshow-close:hover/);
      });

      // The plate hover is the app's red interaction edge, the same wash and
      // Hairline a table row or an outline pill takes.
      test("the thumbnail hover edge follows the app's red action colour", () => {
        expect.hasAssertions();

        const hover = requireMatch(
          /\.slide-thumb-btn:hover\s*\{(?<declarations>[^}]*border-color:[^}]*)\}/,
        );

        expect(hover).not.toBeNull();
        expect(hover[1]).toMatch(/border-color:\s*var\(--accent\)/);
        expect(hover[1]).toMatch(/background:\s*var\(--accent-soft\)/);
      });

      test("the showcase panel scrolls vertically instead of cropping", () => {
        expect.hasAssertions();

        const panel = requireMatch(
          /\.screen-stack\.showcase-screen > \.screen-body\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(panel).not.toBeNull();
        expect(panel[1]).toMatch(/overflow-y:\s*auto/);
      });

      // The always-editable canvas marks focus on the card body: the card inside
      // Is neutralised so it cannot stack a second ring or wash, and the cell cue
      // Is the proof frame's top and bottom rules. Moving to the menu or the
      // Ownership footer clears them there, so only one focus plane shows.
      test("the showcase cell owns the only focus cue", () => {
        expect.hasAssertions();
        expect(styles).toMatch(
          /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::after\s*\{[^}]*clip-path:\s*inset\(0 0 0 0\)/,
        );
        expect(styles).not.toMatch(
          /\.showcase-reorder-cell:has\(:focus-visible\)\s*\{[^}]*box-shadow:\s*inset 0 0 0 2px var\(--accent\)/,
        );
        expect(styles).not.toMatch(/\.showcase-screen--edit \.showcase-card/);
      });

      // A full-screen overlay owns scrolling while open: the body's bar would
      // Only scroll the dimmed app behind it, stacking a second horizontal bar
      // Under the overlay's own. The body lock leaves the overlay's bar as the
      // Single one. `:has()` needs no ref-counting, so stacked overlays stay
      // Locked until the last one closes.
      test("the body locks horizontal scrolling while an overlay is open", () => {
        expect.hasAssertions();

        const lock = requireMatch(
          /body:has\((?<overlays>[^)]*)\)\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(lock).not.toBeNull();
        expect(lock[1]).toMatch(/\.edit-note-overlay/);
        expect(lock[1]).toMatch(/\.slideshow-screen--overlay/);
        expect(lock[1]).toMatch(/\.image-popover-overlay/);
        expect(lock[2]).toMatch(/overflow-x:\s*clip/);
      });
    },
  expectRing = function expectRing(block: string, label?: string): void {
    expect(block, label).toMatch(/outline:\s*2px solid var\(--accent\)/);
    expect(block, label).toMatch(/outline-offset:\s*2px/);
  },
  zIndex = function zIndex(selector: string): number {
    // Comments can sit between rules, so read the declarations from a copy
    // Without them; a grouped selector list still counts as one rule.
    const source = styles.replaceAll(/\/\*[\s\S]*?\*\//g, "");

    for (const match of source.matchAll(
      /(?<selectors>[^{}]+)\{(?<declarations>[^{}]*)\}/g,
    )) {
      const [, selectors] = match;

      if (
        selectors
          .split(",")
          .map((part) => part.trim())
          .includes(selector)
      ) {
        return Number(/z-index:\s*(?<zIndex>\d+)/.exec(match[2])?.[1]);
      }
    }
    throw new Error(`Expected a rule for ${selector}`);
  },
  popoverWidthRule = function popoverWidthRule(
    header: string,
  ): string | undefined {
    for (let from = 0; ; from += header.length) {
      from = styles.indexOf(header, from);

      if (from < 0) {
        return undefined;
      }

      const block = atRule(styles.slice(from), header);

      if (block?.includes(".image-popover-stage") === true) {
        return block;
      }
    }
  },
  braceDepth = function braceDepth(source: string): number {
    let depth = 0;

    for (const char of source.replaceAll(/\/\*[\s\S]*?\*\//g, "")) {
      if (char === "{") {
        depth += 1;
      } else if (char === "}") {
        depth -= 1;
      }
    }

    return depth;
  };

// Vite dev serves each CSS module on its own, so a file that ends inside a
// Selector loses that rule in the browser while the production build still
// Concatenates it. Check every file closes its last top-level rule.
describe("style feature files", () => {
  test("each file ends a complete rule and balances its braces", () => {
    expect.hasAssertions();

    for (const file of STYLE_FILES) {
      const source = readFileSync(
        path.join(process.cwd(), "src", "styles", file),
        "utf8",
      );

      expect(source.trimEnd().endsWith("}"), file).toBe(true);
      expect(braceDepth(source), file).toBe(0);
    }
  });
});

describe("table styles", () => {
  registerTableRowSurfaceStyles();
  registerTableChromeStyles();
  registerTableFieldStyles();
  registerTableRailStyles();
  registerTableChipStyles();
  registerTableOverlayStyles();
  registerTableCellStyles();
  registerTableInteractionStyles();
  registerTableFieldColumnStyles();
});

// The polish pass rings every table control on the same 2px accent at a 2px
// Offset, so keyboard focus reads the same wherever it lands. `jsdom` cannot
// Resolve `:has()` or `:focus-visible`, so the contract is pinned over the
// Source.
describe("table control focus and motion", () => {
  test("the find bar rings itself while its field has focus", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      /^\.table-find-bar:has\(\.table-find-input:focus-visible\)\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/border-color:\s*var\(--accent\)/);

    expectRing(ring[1]);

    // The old rule lit the bar for any child control, ring or not.
    expect(styles).not.toMatch(/\.table-find-bar:focus-within/);
  });

  test("the scoped field takes the true ring instead of a soft glow", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      /^\.table-search--scoped:has\(\.table-search-input:focus-visible\)\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/border-color:\s*var\(--accent\)/);

    expectRing(ring[1]);

    expect(ring[1]).toMatch(/box-shadow:\s*none/);
    expect(styles).not.toMatch(/\.table-search--scoped:focus-within/);
  });

  test("the filter field and the menu rows share the 2px offset", () => {
    expect.hasAssertions();

    const field = requireMatch(
      /^\.table-filter-field:focus-visible\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(field).not.toBeNull();
    expect(field[1]).toMatch(/outline-offset:\s*2px/);

    {
      const item = requireMatch(
        /^\.row-actions-menu-item:focus-visible\s*\{(?<declarations>[^}]*outline[^}]*)\}/m,
      );

      expect(item).not.toBeNull();

      expectRing(item[1]);

      expect(item[1]).not.toMatch(/outline:\s*none/);
    }
  });

  test("the checkbox rows ring the whole row, not the 15px control", () => {
    expect.hasAssertions();

    for (const name of ["table-columns-option", "bulk-ownership-option"]) {
      const row = requireMatch(
        new RegExp(
          `^\\.${name}:has\\(input:focus-visible\\)\\s*\\{([^}]*)\\}`,
          "m",
        ),
      );

      expect(row, name).not.toBeNull();

      expectRing(row[1], name);

      {
        const input = requireMatch(
          new RegExp(`^\\.${name} input:focus-visible\\s*\\{([^}]*)\\}`, "m"),
        );

        expect(input, name).not.toBeNull();
        expect(input[1], name).toMatch(/outline:\s*none/);
      }
    }
  });

  // The grip rests in a tone that clears 4.5:1 on the rail's own ground; its
  // Row state still strengthens to ink, and hovering the row is that state.
  test("the drag handle rests readable and strengthens with its row", () => {
    expect.hasAssertions();

    const base = requireMatch(/^\.drag-handle\s*\{(?<declarations>[^}]*)\}/m);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/color:\s*var\(--text-muted\)/);

    {
      const rowState = requireMatch(
        /:is\([\s\S]*?\.named-record-row--focused\s*\)\s*\.drag-handle-dots\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(rowState).not.toBeNull();
      expect(rowState[1]).toMatch(/color:\s*var\(--text\)/);
    }

    expect(styles).not.toMatch(/\.drag-handle:hover \.drag-handle-dots/);
  });

  test("the sort, tag and row-menu motion stops under reduced motion", () => {
    expect.hasAssertions();
    // The media block that owns the table's grip is the one checked: the exact
    // Selector list and its `transition: none` cannot be satisfied by a
    // Mention in a comment or by another screen's block.
    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.sort-chevron,\s*\n\s*\.tag-suggestions-toggle svg,\s*\n\s*\.row-menu-btn \{\s*\n\s*transition: none;\s*\n\s*\}/,
    );
  });
});

// Gate 67 flags uppercase and tracked micro-type. The table span keeps only
// The eight recorded labels; these two were the last unsanctioned pair, so no
// Rule here may reintroduce them.
describe("table micro-type", () => {
  test("the / keycap borrows its look from the frame, not from tracking", () => {
    expect.hasAssertions();

    const hint = requireMatch(
      /^\.table-search--scoped \.table-search-hint\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(hint).not.toBeNull();
    expect(hint[1]).not.toMatch(/letter-spacing/);
    expect(hint[1]).not.toMatch(/text-transform/);
  });

  test("the bulk panel label speaks in sentence case", () => {
    expect.hasAssertions();

    const label = requireMatch(
      /^\.bulk-panel-label\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(label).not.toBeNull();
    expect(label[1]).toMatch(/font-size:\s*0\.78rem/);
    expect(label[1]).toMatch(/font-weight:\s*700/);
    expect(label[1]).not.toMatch(/letter-spacing/);
    expect(label[1]).not.toMatch(/text-transform/);
  });
});

describe("sidebar styles", () => {
  registerSidebarRailStyles();
  registerSidebarRowStyles();
  registerSidebarDockStyles();
  registerSidebarResponsiveStyles();
});

describe("app viewport width", () => {
  // The app follows the window instead of holding a desktop-sized floor. On a
  // Narrow browser window the main area shrinks and the Table screen's own
  // Horizontal scroller reaches every column; the Tauri shell keeps its
  // Minimum window width, so this only changes the web build.
  test("the body does not hold a fixed-width floor", () => {
    expect.hasAssertions();

    const body = requireMatch(/body\s*\{(?<declarations>[^}]*)\}/);

    expect(body).not.toBeNull();
    expect(body[1]).not.toMatch(/min-width:\s*\d+px/);
  });

  test("the body still crops the page scrollbar", () => {
    expect.hasAssertions();

    const body = requireMatch(/body\s*\{(?<declarations>[^}]*)\}/);

    expect(body).not.toBeNull();
    expect(body[1]).toMatch(/overflow:\s*hidden/);
    expect(body[1]).not.toMatch(/overflow-x:\s*auto/);
  });

  test("the app shell follows the viewport width", () => {
    expect.hasAssertions();

    const shell = requireMatch(/\.app-shell\s*\{(?<declarations>[^}]*)\}/);

    expect(shell).not.toBeNull();
    expect(shell[1]).toMatch(/width:\s*100%/);
    expect(shell[1]).not.toMatch(/min-width:\s*\d+px/);
  });
});

describe("slideshow overlay styles", () => {
  registerSlideshowFrameStyles();
  registerSlideshowLayoutStyles();
  registerSlideshowContentStyles();
  registerSlideshowThemeStyles();
  registerSlideshowDetailStyles();
  registerSlideshowControlStyles();
});

// The collection screen's head copies the prototype's page head: an 11px caps
// Eyebrow over a 21px title, so the collection name reads as the page title
// Rather than a panel heading.
describe("catalog header", () => {
  // The descendant selector is the point: a bare `.collection-eyebrow` ties
  // With the shared `.eyebrow` rule and loses the size, weight and tone to it.
  test("the Catalog eyebrow uses the caption size and the brand label voice", () => {
    expect.hasAssertions();

    const eyebrow = requireMatch(
      /\.panel-heading-copy \.collection-eyebrow\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(eyebrow).not.toBeNull();
    expect(eyebrow[1]).toMatch(/font-size:\s*0\.6875rem/);
    expect(eyebrow[1]).toMatch(/font-weight:\s*800/);
    expect(eyebrow[1]).toMatch(/letter-spacing:\s*0\.09em/);
    expect(eyebrow[1]).toMatch(/text-transform:\s*uppercase/);
  });

  test("the Catalog eyebrow uses the faint caption tone", () => {
    expect.hasAssertions();

    const eyebrow = requireMatch(
      /\.panel-heading-copy \.collection-eyebrow\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(eyebrow).not.toBeNull();
    expect(eyebrow[1]).toMatch(/color:\s*var\(--text-faint\)/);
  });

  test("the collection title wears the uppercase display voice at 21px", () => {
    expect.hasAssertions();

    const title = requireMatch(
      /\.collection-title-row h1[^{]*\{(?<declarations>[^}]*)\}/,
    );

    expect(title).not.toBeNull();
    expect(title[1]).toMatch(/font-size:\s*1\.3125rem/);
    expect(title[1]).toMatch(/font-weight:\s*800/);
    expect(title[1]).toMatch(/letter-spacing:\s*-0\.01em/);
    expect(title[1]).toMatch(/text-transform:\s*uppercase/);
  });

  // Editing in place must not move the table: the form replaces the title in
  // The same grid cell, so it takes the title's 1.5 line box (21px × 1.5) and
  // The field fills it. The shared showcase field's 18px type and 8px of
  // Vertical padding used to make the form taller than the heading.
  test("the inline rename form keeps the title's line box", () => {
    expect.hasAssertions();

    expectCssBlock(
      /\.panel-heading-copy \.collection-rename-form\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [/height:\s*1\.5em/, /font-size:\s*1\.3125rem/],
        },
      ],
    );
    expectCssBlock(
      /\.panel-heading-copy \.collection-rename-form \.showcase-name-field\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [
            /height:\s*100%/,
            /margin-left:\s*-5px/,
            /padding:\s*0\s+4px/,
            /font-size:\s*inherit/,
            /font-weight:\s*800/,
            /letter-spacing:\s*-0\.01em/,
          ],
        },
      ],
    );
  });

  // The rename control overhangs the content edge by 4px and every focus ring
  // Is painted 3px outside the box. The screen clips at the content edge, so
  // The ring was cut off on the left. The screen and its wrappers hand that
  // Band back instead, which keeps the layout where it was. A showcase's
  // Screen is its own stack, so it must take the band too: otherwise the
  // Scrolling body outgrew the screen it clips at and the native scrollbar
  // Lost its outer half.
  test("the page head leaves room for the title's focus ring", () => {
    expect.hasAssertions();

    const clip = requireMatch(
      /\.collection-screen,\s*\.collection-screen > \.screen-stack,\s*\.collection-screen \.screen-body,\s*\.showcase-screen,\s*\.showcase-screen \.screen-body\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(clip).not.toBeNull();
    expect(clip[0]).toMatch(/\.showcase-screen,/);
    expect(clip[1]).toMatch(/padding-inline:\s*8px/);
    expect(clip[1]).toMatch(/margin-inline:\s*-8px/);
  });
});

// The showcase canvas is the one scrolling body a showcase has. It scrolls
// Everything above the grids too, so its end edge is where the last row must
// Stay whole.
describe("showcase canvas", () => {
  // The canvas used to end flush at the scrollport's bottom edge, so the last
  // Card's bottom border, rounded corners and focus ring were clipped when the
  // Page was scrolled to the end.
  test("the scroller leaves a frame under the last row", () => {
    expect.hasAssertions();

    const panel = requireMatch(
      /\.screen-stack\.showcase-screen > \.screen-body\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).toMatch(/padding-block-end:\s*24px/);
  });
});

// The Add dialog's Notes tab and the standalone finder both sit in a
// .showcase-manager-backdrop scrim. The filter bar portals its field menu and
// Tag suggestions to <body>, so those surfaces must clear that scrim: painted
// Underneath it, they read as "the menu never opened" and a click on one
// Dismisses the dialog instead.
describe("showcase picker filter popovers", () => {
  test("the field menu, tag list and more-filters menu clear the scrim", () => {
    expect.hasAssertions();

    const scrim = zIndex(".showcase-manager-backdrop");

    for (const selector of [
      ".table-filter-menu.showcase-picker-popover",
      ".tags-filter-dropdown.showcase-picker-popover",
      ".table-filter-chips--popover.showcase-picker-popover",
    ]) {
      expect(zIndex(selector), selector).toBeGreaterThan(scrim);
    }
  });
});

// The Add dialog's Notes tab and the standalone finder both scroll their
// Picker body. The filter field's ring is painted outside its box, so the
// Scrollport's padding edge has to sit at least its reach (outline plus
// Offset) beyond the toolbar; a padding-only fix would shift the content.
describe("showcase picker scroll bodies", () => {
  test("both scrolling bodies reserve the filter field's ring reach", () => {
    expect.hasAssertions();

    const ring = expectCssBlock(
        /^\.table-search--scoped:has\(\.table-search-input:focus-visible\)\s*\{(?<declarations>[^}]*)\}/m,
      ),
      outline = Number(/outline:\s*(?<width>\d+)px/.exec(ring[1])?.[1]),
      offset = Number(/outline-offset:\s*(?<offset>\d+)px/.exec(ring[1])?.[1]);
    expectScrollingBodyReservesRing(".showcase-picker-body", outline, offset);
    expectScrollingBodyReservesRing(".showcase-add-body", outline, offset);
  });
});

// One primary treatment for the whole app: the deep red at rest, one step
// Brighter on hover, one darker while pressed. Add note used to carry this
// Ramp in a bespoke class; folding it into `.button-primary` is what keeps
// Every other primary call site on the same red.
describe("primary buttons", () => {
  test("the deep red ramp defines rest, hover and pressed steps", () => {
    expect.hasAssertions();

    expectStyleMatches([
      /--accent-strong:\s*#b80000/,
      /--accent-strong-hover:\s*#cc0000/,
      /--accent-strong-active:\s*#990000/,
    ]);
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
  });

  // Navigation moved with the app accent: the active edge is deep red too.
  test("an active nav link wears the app accent", () => {
    expect.hasAssertions();

    const navActive = requireMatch(
      /^\.nav-link\.active\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(navActive).not.toBeNull();
    expect(navActive[1]).toMatch(/background:\s*var\(--accent\)/);
    expect(navActive[1]).toMatch(/border-color:\s*var\(--accent\)/);
  });

  // Outside the rail, the accent itself is the deep red, so focus rings,
  // Selection, search and the bulk bar all match the primary pill.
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

  // The rail's own rules read only the rail tokens, so retinting the app
  // Accent can never drag the sidebar along with it.
  test("no sidebar rule borrows the app accent", () => {
    expect.hasAssertions();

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
  });

  // A draft row must stay distinguishable from a saved one, and its dashed
  // Hairline shares the outline slot, so keyboard focus needs its ring back.
  test("a pending draft keeps its hairline and a visible focus ring", () => {
    expect.hasAssertions();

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
    expectCssBlock(
      /\.sidebar-link--pending \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [/font-style:\s*italic/, /font-synthesis:\s*style/],
        },
      ],
    );
  });

  // Add note is just another primary button now: no bespoke class survives in
  // The CSS or in the markup.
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

describe("message styles", () => {
  // A toast floats over the screen, so it earns the lifted shadow the design
  // Reserves for chrome that leaves the page.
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

  // Floating and inline messages wear the same semantic edge: the tone is
  // Named by one token, never by a second colour written at the call site.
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

describe("image popover styles", () => {
  // The thumbnail's own letterbox is transparent, so a veil over the held
  // Plate paints the well in the panel colour instead of showing the previous
  // Note around the incoming image.
  test("the thumbnail's veil matches the popover panel", () => {
    expect.hasAssertions();

    const veil = requireMatch(
      /\.image-popover-image-wrap--warming::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(veil).not.toBeNull();
    expect(veil[1]).toMatch(/background:\s*var\(--on-dark-bg-translucent\)/);
  });

  // The thumbnail fills the well's width and can be letterboxed by the height
  // Cap, so its element box is wider than the bitmap. A box shadow drew a grey
  // Card around the image; the drop shadow follows the drawn pixels instead, so
  // The thumbnail and the settled plate wear the same shadow and it does not
  // Blink on every switch.
  test("the plate shadow follows the drawn image, not the element box", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\.image-popover-image-wrap img\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/filter:\s*drop-shadow\(/);
    expect(rule[1]).not.toMatch(/box-shadow:/);
  });

  // The popover's width queries share their breakpoints with earlier blocks,
  // So take the block that names the popover's stage rather than the first
  // (or last) block with that header.
  const popoverWidthRuleForNarrow = popoverWidthRule,
    // Both narrow queries carry a `.image-popover-arrow` block of their own and
    // Both must leave the zoomed room's height rules alone. Read them together so
    // The two width tests do not restate the same extraction and guard.
    narrowPopoverRules = function narrowPopoverRules(header: string): {
      arrow: string;
      narrow: string;
    } {
      const narrow = popoverWidthRuleForNarrow(header);

      if (narrow === undefined) {
        throw new Error(`Expected a popover width rule for ${header}`);
      }

      // The zoomed room keeps its own height rule: the width query must not
      // Reach in and reshape the stage rows.
      expect(narrow).not.toMatch(
        /image-popover-(?<part>content|image-wrap)--zoomed/,
      );

      {
        const arrow = /\.image-popover-arrow\s*\{(?<declarations>[^}]*)\}/.exec(
          narrow,
        );

        if (!arrow) {
          throw new Error("Expected an image-popover-arrow rule");
        }

        return { arrow: arrow[1], narrow };
      }
    };

  // A narrow window should not keep paying 56px per arrow: below 900px the
  // Targets step down to 40px and the stage's gutter tightens, while the
  // Layout at 900px and above keeps the roomy targets where space allows.
  test("the arrows give way below 900px", () => {
    expect.hasAssertions();

    expectCssBlock(/^\.image-popover-stage\s*\{(?<declarations>[^}]*)\}/m, [
      { group: 1, patterns: [/gap:\s*20px/] },
    ]);
    expectCssBlock(/^\.image-popover-arrow\s*\{(?<declarations>[^}]*)\}/m, [
      {
        absent: [/width:|height:/],
        group: 1,
        patterns: [/position:\s*static/],
      },
    ]);
    const { arrow, narrow } = narrowPopoverRules("@media (max-width: 900px)");
    expectValueMatches(narrow, [
      /\.image-popover-stage\s*\{[^}]*gap:\s*12px/,
      /\.image-popover-overlay\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    ]);
    expectValueMatches(arrow, [/width:\s*40px/, /height:\s*40px/]);
  });

  // At the narrow end the arrows overlay the plate so the scan keeps the
  // Panel's full width; the stage collapses to one column and nothing
  // Re-clips the plate.
  test("below 700px the arrows overlay the plate", () => {
    expect.hasAssertions();

    const { arrow, narrow } = narrowPopoverRules("@media (max-width: 700px)");

    expect(narrow).toMatch(
      /\.image-popover-stage\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );

    expect(arrow).toMatch(/position:\s*absolute/);
    expect(arrow).toMatch(/top:\s*50%/);
    expect(arrow).toMatch(/transform:\s*translateY\(-50%\)/);
    // The arrows ride above the image, its thumbnail and the warming veil.
    expect(arrow).toMatch(/z-index:\s*3/);
  });

  test("below 700px the arrows sit in the stage's corners", () => {
    expect.hasAssertions();

    const { narrow } = narrowPopoverRules("@media (max-width: 700px)");

    expect(narrow).toMatch(
      /\.image-popover-arrow:first-of-type\s*\{[^}]*left:\s*8px/,
    );
    expect(narrow).toMatch(
      /\.image-popover-arrow:last-of-type\s*\{[^}]*right:\s*8px/,
    );
    expect(narrow).not.toMatch(
      /\.image-popover-image-wrap[^{]*\{[^}]*(?<property>width|max-width|padding|overflow):/,
    );
  });
});

// The toggle's checkbox sits inside a `.field-block`, whose text-field chrome
// (a 34px floor and field padding) would otherwise stretch it until the focus
// Ring towered over a 14px box.
describe("note editor image slot styles", () => {
  test("the Generate thumbnail checkbox keeps the field's floor and padding off", () => {
    expect.hasAssertions();

    const checkbox = requireMatch(
      /\.image-generate-toggle input\[type="checkbox"\]\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(checkbox).not.toBeNull();
    expect(checkbox[1]).toMatch(/min-height:\s*0/);
    expect(checkbox[1]).toMatch(/padding:\s*0/);
  });
});
