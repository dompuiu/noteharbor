import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { STYLE_FILES, styles } from "./test/stylesSource";

// `jsdom` cannot resolve `:hover` from a stylesheet, so the hover rule is
// Pinned here as a static contract over the source instead of a rendered
// Assertion.

// Returns the whole at-rule body (nested rules included) that starts at
// `header`, so a container query's contents can be asserted without trusting
// Where the file happens to end it.
const requireMatch = function requireMatch(
    source: string,
    pattern: RegExp,
  ): RegExpMatchArray {
    const match = source.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${String(pattern)}`);
    }

    return match;
  },
  atRule = function atRule(source: string, header: string): string | undefined {
    const start = source.indexOf(header);

    if (start === -1) {
      return undefined;
    }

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
          return source.slice(start, index + 1);
        }
      }
    }

    return undefined;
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

      let depth = 0;

      for (const char of source.replaceAll(/\/\*[\s\S]*?\*\//g, "")) {
        if (char === "{") {
          depth += 1;
        } else if (char === "}") {
          depth -= 1;
        }
      }

      expect(depth, file).toBe(0);
    }
  });
});

describe("table styles", () => {
  test("defines the zebra row tint token", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--row-zebra:\s*rgba\(37,\s*40,\s*43,\s*0\.035\)/);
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
    expect(styles).toMatch(/--row-selected:\s*rgba\(184,\s*0,\s*0,\s*0\.09\)/);
    expect(styles).toMatch(/--accent-soft:\s*rgba\(184,\s*0,\s*0,\s*0\.07\)/);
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
  test("hover, focus, the cursor and selection drop the zebra stripe", () => {
    expect.hasAssertions();

    const states = requireMatch(
      styles,
      /\.table-row-link--zebra:hover,\s*\n[\s\S]*?\{([^}]*)\}/,
    );

    expect(states).not.toBeNull();
    expect(states[0]).toMatch(/:focus-visible/);
    expect(states[0]).toMatch(/:has\(:focus-visible\)/);
    expect(states[0]).toMatch(/\.table-row-link--active/);
    expect(states[0]).toMatch(/\.table-row-link--selected/);
    expect(states[1]).toMatch(/background:\s*transparent/);
  });

  // A selected row must not lose its wash when the pointer or keyboard cursor
  // Arrives: the selection tint stays, while the cursor adds its own ring.
  test("a selected row keeps its tint on hover, focus and the keyboard cursor", () => {
    expect.hasAssertions();

    const tint = requireMatch(
      styles,
      /\.table-row-link--selected:hover > td,[\s\S]*?\{([^}]*)\}/,
    );

    expect(tint).not.toBeNull();
    expect(tint[0]).toMatch(/:focus-visible/);
    expect(tint[0]).toMatch(/:has\(:focus-visible\)/);
    expect(tint[0]).toMatch(/\.table-row-link--active/);
    expect(tint[1]).toMatch(/background-color:\s*var\(--row-selected\)/);

    {
      const pinned = requireMatch(
        styles,
        /\.table-row-link--selected:hover > \.table-sticky-cell,[\s\S]*?\{([^}]*)\}/,
      );

      expect(pinned).not.toBeNull();
      expect(pinned[0]).toMatch(/\.table-row-link--active/);
      expect(pinned[1]).toMatch(/background-color:\s*var\(--surface\)/);
      expect(pinned[1]).toMatch(/linear-gradient\(var\(--row-selected\)/);
    }
  });

  // A hovered zebra row must not paint a different tint on the pinned block
  // Than on the scrolling cells: the stripe is cleared on the row, so the
  // Pinned cells only lay the accent wash over the opaque surface. A stripe
  // Repeated here would make hovered striped rows darker than plain ones.
  test("hover, focus and the cursor paint one tint on every cell", () => {
    expect.hasAssertions();

    const pinned = requireMatch(
      styles,
      /\.table-row-link:hover > \.table-sticky-cell,[\s\S]*?\{([^}]*)\}/,
    );

    expect(pinned).not.toBeNull();
    expect(pinned[0]).toMatch(/:focus-visible/);
    expect(pinned[0]).toMatch(/:has\(:focus-visible\)/);
    expect(pinned[0]).toMatch(/\.table-row-link--active/);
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

  // The accent edge marks the row's outer left edge. It lives on the drag
  // Cell's `::before`, not the checkbox cell, and the drag cell pins so the
  // Edge stays put while the columns pan. The handle paints an opaque surface
  // Over the whole cell, so the edge is a pseudo-element stacked above it,
  // Outside the interaction rules and never in the way of the drag target.
  // Keeping it off `::after` leaves the end-of-block divider untouched on
  // Selected rows.
  test("the selected edge sits on the pinned drag cell above the handle", () => {
    expect.hasAssertions();

    const cell = requireMatch(styles, /td\.drag-cell\s*\{([^}]*)\}/);

    expect(cell).not.toBeNull();
    expect(cell[1]).toMatch(/position:\s*sticky/);

    {
      const edge = requireMatch(
        styles,
        /\.table-row-link--selected > td\.drag-cell::before,[\s\S]*?\{([^}]*)\}/,
      );

      expect(edge).not.toBeNull();
      expect(edge[1]).toMatch(/content:\s*""/);
      expect(edge[1]).toMatch(/position:\s*absolute/);
      expect(edge[1]).toMatch(/inset:\s*0/);
      expect(edge[1]).toMatch(/z-index:\s*1/);
      expect(edge[1]).toMatch(/pointer-events:\s*none/);
    }

    {
      const accent = requireMatch(
        styles,
        /\.table-row-link--selected > td\.drag-cell::before\s*\{([^}]*)\}/,
      );

      expect(accent).not.toBeNull();
      expect(accent[1]).toMatch(
        /linear-gradient\(var\(--accent\),\s*var\(--accent\)\)\s*left\s*\/\s*3px\s+100%/,
      );
    }

    // The end-of-block divider is owned by the pinned-cell rule scoped to the
    // Last pinned column, so no selected-row override may replace it.
    expect(styles).not.toMatch(
      /\.table-row-link--selected > td\.drag-cell::after/,
    );
    expect(styles).toMatch(
      /\.table-sticky-cell\.table-sticky-end::after\s*\{[^}]*right:\s*0;[^}]*width:\s*1px;[^}]*background:\s*var\(--border-soft\)/,
    );
    // Every pinned cell must not paint a divider of its own: the column
    // Hairlines come from the model's classes, and only the last pinned
    // Column adds the block's end marker.
    expect(styles).not.toMatch(/\.table-sticky-cell::after\s*\{/);
    expect(styles).not.toMatch(/\.table-sticky-lead/);
  });

  // Keyboard focus on a row checkbox is a halo behind the box, not an offset
  // Outline around it. The native control paints a square white background
  // Behind its rounded border, so those corners would show as notches inside
  // The halo; clipping the control removes them, and the halo is painted on
  // The cell because `clip-path` would clip a shadow on the input.
  test("the row checkbox draws focus as a clipped halo on the cell", () => {
    expect.hasAssertions();

    const clipped = requireMatch(
      styles,
      /\.table-sticky-cell\.align-center > input\[type="checkbox"\]\s*\{([^}]*)\}/,
    );

    expect(clipped).not.toBeNull();
    expect(clipped[1]).toMatch(/clip-path:\s*inset\(0 round 4px\)/);
    expect(clipped[1]).toMatch(/z-index:\s*1/);

    // Collapsing the cell's strut centres the inline checkbox on the halo.
    // The `:has` guard keeps the centred thumbnail column on its own rhythm.
    {
      const cell = requireMatch(
        styles,
        /\.table-sticky-cell\.align-center:has\(> input\[type="checkbox"\]\)\s*\{([^}]*)\}/,
      );

      expect(cell).not.toBeNull();
      expect(cell[1]).toMatch(/line-height:\s*0/);
      // The whole 44px cell is the pointer target, so it shows the hand.
      expect(cell[1]).toMatch(/cursor:\s*pointer/);
    }

    {
      const reset = requireMatch(
        styles,
        /\.table-sticky-cell\.align-center > input\[type="checkbox"\]:focus-visible\s*\{([^}]*)\}/,
      );

      expect(reset).not.toBeNull();
      expect(reset[1]).toMatch(/outline:\s*none/);
    }

    {
      const halo = requireMatch(
        styles,
        /\.table-sticky-cell\.align-center:has\(\s*>\s*input\[type="checkbox"\]:focus-visible\s*\)::before\s*\{([^}]*)\}/,
      );

      expect(halo).not.toBeNull();
      expect(halo[1]).toMatch(/position:\s*absolute/);
      expect(halo[1]).toMatch(/background:\s*var\(--accent-halo\)/);
      expect(halo[1]).toMatch(/pointer-events:\s*none/);
    }
  });

  // The bulk bar is an overlay, not a layout band: it reserves no flex slot,
  // So showing it never pushes the scroller or leaves a gap below the table.
  // The shell is its containing block, so the pill stays inside the card.
  test("the bulk bar floats over the rows inside the table shell", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.table-shell\s*\{[^}]*position:\s*relative/);
    expect(styles).toMatch(
      /\.table-shell\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column/,
    );

    const bar = requireMatch(styles, /\.table-bulk-bar\s*\{([^}]*)\}/);

    expect(bar).not.toBeNull();
    expect(bar[1]).toMatch(/position:\s*absolute/);
    expect(bar[1]).toMatch(/bottom:/);
    expect(bar[1]).toMatch(/left:\s*50%/);
    expect(bar[1]).toMatch(/transform:\s*translateX\(-50%\)/);

    {
      const separator = requireMatch(
        styles,
        /\.table-bulk-bar-separator\s*\{([^}]*)\}/,
      );

      expect(separator).not.toBeNull();
      expect(separator[1]).toMatch(/width:\s*1px/);
    }

    {
      const clear = requireMatch(
        styles,
        /\.table-bulk-bar \.table-bulk-bar-clear\s*\{([^}]*)\}/,
      );

      expect(clear).not.toBeNull();
      expect(clear[1]).toMatch(/width:\s*30px/);
      expect(clear[1]).toMatch(/padding:\s*0/);
    }
  });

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

    const gutter = requireMatch(styles, /\.table-gutter-cell\s*\{([^}]*)\}/);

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

    const track = requireMatch(styles, /\.table-vtrack\s*\{([^}]*)\}/),
      thumb = requireMatch(styles, /\.table-vthumb\s*\{([^}]*)\}/);

    expect(track).not.toBeNull();
    expect(track[1]).toMatch(/background:\s*var\(--scroll-track\)/);
    expect(thumb).not.toBeNull();
    expect(thumb[1]).toMatch(/background:\s*var\(--scroll-thumb\)/);
  });

  // The footer is a band below the table card, not an overlay and not part of
  // The bordered shell: it keeps its own fixed-size slot, on one line.
  test("the footer hint sits outside the table shell", () => {
    expect.hasAssertions();

    const hint = requireMatch(styles, /\.table-footer-hint\s*\{([^}]*)\}/);

    expect(hint).not.toBeNull();
    expect(hint[1]).toMatch(/flex:\s*0\s+0\s+auto/);
    expect(hint[1]).not.toMatch(/position:\s*absolute/);
    expect(hint[1]).not.toMatch(/border-top/);
    expect(hint[1]).toMatch(/white-space:\s*nowrap/);
    // The summary keeps the left edge and the keys the right one.
    expect(hint[1]).toMatch(/justify-content:\s*space-between/);

    // The sentence owns the band's spare width and gives way first, so the
    // Keys never wrap under it.
    {
      const summary = requireMatch(
        styles,
        /^\.table-footer-summary\s*\{([^}]*)\}/m,
      );

      expect(summary).not.toBeNull();
      expect(summary[1]).toMatch(/flex:\s*1\s+1\s+0/);
      expect(summary[1]).toMatch(/min-width:\s*0/);
      expect(summary[1]).toMatch(/text-overflow:\s*ellipsis/);
      expect(summary[1]).toMatch(/font-variant-numeric:\s*tabular-nums/);
      expect(summary[1]).not.toMatch(/clip:\s*rect/);
    }

    // The reorder report and the keys share the right edge.
    {
      const right = requireMatch(
        styles,
        /^\.table-footer-right\s*\{([^}]*)\}/m,
      );

      expect(right).not.toBeNull();
      expect(right[1]).toMatch(/display:\s*flex/);
      expect(right[1]).toMatch(/flex:\s*0\s+0\s+auto/);
      expect(right[1]).toMatch(/margin-left:\s*auto/);
    }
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

    const focus = requireMatch(
      styles,
      /\.sort-button:focus-visible\s*\{([^}]*)\}/,
    );

    expect(focus).not.toBeNull();
    expect(focus[1]).toMatch(/background:\s*var\(--accent-soft\)/);
    expect(focus[1]).toMatch(/color:\s*var\(--accent-strong\)/);
    expect(styles).toMatch(
      /\.sort-button:focus-visible\s+\.sort-chevron\s*\{\s*opacity:\s*0\.45/,
    );
    expect(styles).toMatch(
      /\.sort-button--active:focus-visible\s+\.sort-chevron\s*\{\s*opacity:\s*1/,
    );
    // Equal specificity, so only source order keeps a focused sorted column
    // From dimming its own caret.
    expect(
      styles.indexOf(".sort-button--active:focus-visible .sort-chevron"),
    ).toBeGreaterThan(
      styles.indexOf(".sort-button:focus-visible .sort-chevron"),
    );

    // `atRule` returns the whole guard, nested rules included, so this cannot
    // Pass by matching only the guard's opening line.
    {
      const hoverBlock = atRule(styles, "@media (hover: hover)");

      expect(hoverBlock).not.toBeNull();
      expect(hoverBlock).not.toMatch(/\.sort-button:focus-visible/);
    }
  });

  // The prototype's sort control sits on the label, not on the whole column
  // Head: it hugs the text and is pulled 6px left so the label still lines up
  // With the cell padding.
  test("sort buttons hug their label instead of filling the cell", () => {
    expect.hasAssertions();

    const button = requireMatch(styles, /\.sort-button\s*\{([^}]*)\}/);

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
      styles,
      /\.table-order-cell \.sort-button\s*\{([^}]*)\}/,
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

  test("a filled column filter stands out with the accent border", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.filter-input--active/);
    expect(styles).toMatch(/\.tags-filter-combobox:has\(\.tags-filter-chip\)/);
  });

  // The scoped filter field is table chrome now, so it sits on the same 36px
  // Band as the column filters instead of the old 40px toolbar bar. It is a
  // Fixed 400px: the rail's primary control, so neither the hint's length nor
  // The trailing cluster decides its width.
  test("the scoped field matches the column filters' height and flex basis", () => {
    expect.hasAssertions();

    const search = requireMatch(styles, /^\.table-search-input\s*\{([^}]*)\}/m);

    expect(search).not.toBeNull();
    expect(search[1]).toMatch(/height:\s*36px/);

    {
      const scoped = requireMatch(
        styles,
        /^\.table-search--scoped\s*\{([^}]*)\}/m,
      );

      expect(scoped).not.toBeNull();
      // The field is the rail's primary control and its basis, but it may give
      // Way to 280px when the identity and the cluster need the line.
      expect(scoped[1]).toMatch(/flex:\s*0 1 400px/);
      expect(scoped[1]).toMatch(/width:\s*min\(400px,\s*100%\)/);
      expect(scoped[1]).toMatch(/min-width:\s*280px/);
      expect(scoped[1]).toMatch(/height:\s*36px/);
    }

    {
      const filter = requireMatch(styles, /\.filter-input\s*\{([^}]*)\}/);

      expect(filter).not.toBeNull();
      expect(filter[1]).toMatch(/min-height:\s*36px/);
      expect(filter[1]).toMatch(/padding:\s*0\s+10px/);
      expect(filter[1]).toMatch(/line-height:\s*normal/);
    }

    {
      const tags = requireMatch(
        styles,
        /\.tags-filter-chips-scroll\s*\{([^}]*)\}/,
      );

      expect(tags).not.toBeNull();
      expect(tags[1]).toMatch(/min-height:\s*34px/);
    }

    // The borderless input inside the tags combobox must not inherit the
    // Outer filter's 36px min-height, or the combobox would grow past 36px.
    {
      const tagsInput = requireMatch(
        styles,
        /\.tags-filter-combobox \.tags-filter-input\s*\{([^}]*)\}/,
      );

      expect(tagsInput).not.toBeNull();
      expect(tagsInput[1]).toMatch(/min-height:\s*0/);
    }
  });

  // Every select is the "Add a tag" combobox, so the four selects across the
  // Editor share one box, one chevron and one option list — never a native
  // Control or a second, drifting menu style.
  test("every select wears the tag field's combobox chrome", () => {
    expect.hasAssertions();

    const wrap = requireMatch(styles, /^\.select-wrap\s*\{([^}]*)\}/m);

    expect(wrap).not.toBeNull();
    expect(wrap[1]).toMatch(/display:\s*flex/);
    expect(wrap[1]).toMatch(/min-height:\s*36px/);
    expect(wrap[1]).toMatch(/border:\s*1px solid var\(--border-control\)/);
    expect(wrap[1]).toMatch(/border-radius:\s*var\(--radius-control\)/);
    expect(wrap[1]).toMatch(/background:\s*var\(--surface\)/);

    {
      const input = requireMatch(
        styles,
        /^\.select-wrap \.select-input\s*\{([^}]*)\}/m,
      );

      expect(input).not.toBeNull();
      expect(input[1]).toMatch(/border:\s*0/);
      expect(input[1]).toMatch(/background:\s*transparent/);
      expect(input[1]).toMatch(/padding:\s*3px 2px 3px 10px/);
    }

    // The chevron is the tag field's own toggle, so hover, focus and the
    // Open-state rotation cannot drift between the two.
    expect(styles).toMatch(/\.select-toggle\s*\{\s*margin-right:\s*6px/);
    expect(styles).toMatch(
      /\.tag-suggestions-toggle:hover\s*\{\s*background:\s*var\(--accent-soft\)/,
    );
  });

  // The placeholder takes the same AA tone as every other quiet field. The
  // Prototype's lighter hint tone measured 2.34:1 on this ground.
  test("the filter input placeholder uses the AA-safe tone", () => {
    expect.hasAssertions();

    const placeholder = requireMatch(
      styles,
      /^\.table-search-input::placeholder\s*\{([^}]*)\}/m,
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

    const hint = requireMatch(styles, /^\.table-filter-hint\s*\{([^}]*)\}/m);

    expect(hint).not.toBeNull();
    expect(hint[1]).toMatch(/grid-area:\s*chips/);
    expect(hint[1]).toMatch(/min-width:\s*0/);
    expect(hint[1]).toMatch(/white-space:\s*nowrap/);
    expect(hint[1]).toMatch(/overflow:\s*hidden/);
    expect(styles).toMatch(
      /^\.table-filter-hint > span\s*\{[^}]*text-overflow:\s*ellipsis/m,
    );
    expect(styles).not.toMatch(/\.table-filter-help/);
    expect(styles).not.toMatch(/\.table-filter-menu--note/);

    // Both connectors are one role: the word that joins two chips, 11px/600 in
    // Sentence case at the muted tone. Only their side padding differs.
    {
      const connectors = requireMatch(
        styles,
        /^\.table-filter-or,\s*\.table-filter-and\s*\{([^}]*)\}/m,
      );

      expect(connectors).not.toBeNull();
      expect(connectors[1]).toMatch(/color:\s*var\(--text-muted\)/);
      expect(connectors[1]).toMatch(/font-size:\s*0\.6875rem/);
      expect(connectors[1]).toMatch(/font-weight:\s*600/);
      expect(connectors[1]).toMatch(/letter-spacing:\s*0\.06em/);
      expect(connectors[1]).not.toMatch(/font-style:\s*italic/);
      expect(connectors[1]).not.toMatch(/text-transform:\s*uppercase/);
    }
  });

  // The commit mode lives inside the field as a pointer button, not a chip:
  // Hover turns it accent red and keyboard focus repeats the app's 2px ring.
  test("the filter mode control is a pointer button with a hover and focus ring", () => {
    expect.hasAssertions();

    const mode = requireMatch(styles, /^\.table-filter-mode\s*\{([^}]*)\}/m);

    expect(mode).not.toBeNull();
    expect(mode[1]).toMatch(/cursor:\s*pointer/);
    expect(mode[1]).toMatch(/font-size:\s*0\.6875rem/);
    expect(mode[1]).toMatch(/font-weight:\s*600/);
    // No chip surface, so it can never read as an active filter.
    expect(mode[1]).not.toMatch(/background:\s*var\(--tag-bg\)/);

    {
      const icon = requireMatch(
        styles,
        /^\.table-filter-mode-icon\s*\{([^}]*)\}/m,
      );

      expect(icon).not.toBeNull();
      expect(icon[1]).toMatch(/width:\s*10px/);
      expect(icon[1]).toMatch(/height:\s*10px/);
    }

    {
      const hover = requireMatch(
        styles,
        /^\.table-filter-mode:hover\s*\{([^}]*)\}/m,
      );

      expect(hover).not.toBeNull();
      expect(hover[1]).toMatch(/color:\s*var\(--accent-strong\)/);
    }

    {
      const focus = requireMatch(
        styles,
        /^\.table-filter-mode:focus-visible\s*\{([^}]*)\}/m,
      );

      expect(focus).not.toBeNull();
      expect(focus[1]).toMatch(/outline:\s*2px solid var\(--accent\)/);
    }
  });

  // The filters describe only the table, so they are the card's own head: the
  // Field leads, the chips take the space the controls leave, and the trailing
  // Cluster keeps the right edge of the field's line — the controls never drop
  // Below it, because the chips are the part allowed to move. Rail padding
  // Stays above the field's focus glow, which
  // `.table-shell { overflow: hidden }` would otherwise crop.
  test("the filter bar rides in the table card's rail", () => {
    expect.hasAssertions();

    const rail = requireMatch(styles, /^\.table-rail\s*\{([^}]*)\}/m);

    expect(rail).not.toBeNull();
    // A three-cell grid, so a line break can never move the controls: the
    // Chips' own row is a template switch, not a wrap.
    expect(rail[1]).toMatch(/display:\s*grid/);
    expect(rail[1]).toMatch(/grid-template-areas:\s*"field chips actions"/);
    expect(rail[1]).toMatch(
      /grid-template-columns:\s*minmax\(280px,\s*400px\)\s+minmax\(0,\s*1fr\)\s+auto/,
    );
    expect(rail[1]).toMatch(/align-items:\s*center/);
    expect(rail[1]).toMatch(/gap:\s*8px 12px/);
    expect(rail[1]).toMatch(/padding:\s*6px 10px/);
    expect(rail[1]).toMatch(/flex:\s*0 0 auto/);
    expect(rail[1]).toMatch(/border-bottom:\s*1px solid var\(--border\)/);
    expect(rail[1]).toMatch(/background:\s*var\(--surface-2\)/);
    expect(rail[1]).not.toMatch(/overflow:\s*hidden/);

    // The title and the status left the rail for the heading and the footer:
    // The rail is the view's controls only.
    expect(styles).not.toMatch(/^\.table-rail-identity/m);
    expect(styles).not.toMatch(/^\.table-rail-title/m);
    expect(styles).not.toMatch(/^\.table-rail-status/m);

    {
      const actions = requireMatch(
        styles,
        /^\.table-rail-actions\s*\{([^}]*)\}/m,
      );

      expect(actions).not.toBeNull();
      expect(actions[1]).toMatch(/display:\s*flex/);
      expect(actions[1]).toMatch(/gap:\s*8px/);
      expect(actions[1]).toMatch(/grid-area:\s*actions/);
      expect(actions[1]).toMatch(/justify-self:\s*end/);
      // DOM order is field, chips, controls, so Tab still walks that way.
      expect(actions[1]).toMatch(/order:\s*3/);
    }

    // The primary action leads the cluster, so it is reached before the view
    // Controls while Columns still owns the card's right edge. Every pill in
    // The cluster shares one icon gap and one line.
    {
      const railButton = requireMatch(
        styles,
        /^\.table-rail-actions \.button\s*\{([^}]*)\}/m,
      );

      expect(railButton).not.toBeNull();
      expect(railButton[1]).toMatch(/gap:\s*6px/);
      expect(railButton[1]).toMatch(/white-space:\s*nowrap/);
    }

    // The shared hover badge opens downward here: the rail is inside the
    // Shell's overflow clip, so the default badge above the button would vanish.
    {
      const addNoteBadge = requireMatch(
        styles,
        /\.table-rail-actions \[data-shortcut\]::after\s*\{([^}]*)\}/,
      );

      expect(addNoteBadge).not.toBeNull();
      expect(addNoteBadge[1]).toMatch(/top:\s*calc\(100% \+ 8px\)/);
      expect(addNoteBadge[1]).toMatch(/bottom:\s*auto/);
    }

    // The chips sit in the middle cell while they fit there, and the plan
    // Keeps them to one line with the `+N` chip carrying the rest.
    {
      const chips = requireMatch(
        styles,
        /^\.table-filter-chips\s*\{([^}]*)\}/m,
      );

      expect(chips).not.toBeNull();
      expect(chips[1]).toMatch(/flex-wrap:\s*nowrap/);
      expect(chips[1]).toMatch(/grid-area:\s*chips/);
      expect(chips[1]).toMatch(/gap:\s*4px/);
      expect(chips[1]).toMatch(/margin:\s*0/);
      expect(chips[1]).not.toMatch(/min-height/);
    }

    // The planner's own-line verdict rewrites the template: the controls keep
    // The field's row and the chips get both columns beneath.
    {
      const ownLine = requireMatch(
        styles,
        /^\.table-rail--chips-own-line\s*\{([^}]*)\}/m,
      );

      expect(ownLine).not.toBeNull();
      expect(ownLine[1]).toMatch(
        /grid-template-areas:\s*"field actions"\s+"chips chips"/,
      );
      expect(ownLine[1]).toMatch(
        /grid-template-columns:\s*minmax\(280px,\s*400px\)\s+minmax\(0,\s*1fr\)/,
      );
    }

    // The old toolbar band left with the filter bar that used it.
    expect(styles).not.toMatch(/\.toolbar-row--table-controls/);
  });

  // The rail keeps its one line at every working width. The controls shed
  // Their words, then their controls, rather than wrapping; the chip line is
  // Outside these queries because it is always its own row.
  test("a narrow card sheds words before it wraps", () => {
    expect.hasAssertions();

    const shell = requireMatch(styles, /^\.table-shell\s*\{([^}]*)\}/m);

    expect(shell).not.toBeNull();
    expect(shell[1]).toMatch(/container-type:\s*inline-size/);
    expect(shell[1]).toMatch(/container-name:\s*table-shell/);

    {
      const tight = atRule(
        styles,
        "@container table-shell (max-width: 1279px)",
      );

      expect(tight).not.toBeNull();
      expect(tight).toMatch(
        /\.table-find-toggle-label\s*\{[^}]*display:\s*none/,
      );
      expect(tight).toMatch(/\.table-find-toggle\s*\{[^}]*width:\s*36px/);
    }

    {
      const narrow = atRule(
        styles,
        "@container table-shell (max-width: 959px)",
      );

      expect(narrow).not.toBeNull();
      expect(narrow).toMatch(
        /\.table-rail-button-label\s*\{[^}]*display:\s*none/,
      );
      expect(narrow).toMatch(
        /\.table-reset-toggle,\s*\.table-columns-toggle\s*\{[^}]*display:\s*none/,
      );
      expect(narrow).toMatch(
        /\.table-rail-actions \.button\s*\{[^}]*width:\s*36px/,
      );
    }

    // The count and the sort live in the footer, outside this query container,
    // So no rail query hides half of them any more.
    expect(
      atRule(styles, "@container table-shell (max-width: 1079px)"),
    ).toBeUndefined();
    expect(styles).not.toMatch(/\.table-status-count/);

    // The old 1120 order hack is gone, and no query forces the chip row: the
    // Planner decides the wrap from the measured line.
    expect(styles).not.toMatch(/@container table-shell \(max-width: 1120px\)/);
    expect(styles).not.toMatch(/@container table-shell \(max-width: 900px\)/);
  });

  test("the row actions pin to the right edge with a mirrored shadow", () => {
    expect.hasAssertions();

    const pin = requireMatch(
      styles,
      /^\.table-sticky-cell--end\s*\{([^}]*)\}/m,
    );

    expect(pin).not.toBeNull();
    expect(pin[1]).toMatch(/left:\s*auto/);
    expect(pin[1]).toMatch(/right:\s*var\(--table-sticky-right,\s*0px\)/);
    expect(pin[1]).toMatch(/background-color:\s*var\(--surface\)/);

    {
      const head = requireMatch(
        styles,
        /^thead \.table-sticky-cell--end\s*\{([^}]*)\}/m,
      );

      expect(head).not.toBeNull();
      expect(head[1]).toMatch(/z-index:\s*5/);
      expect(head[1]).toMatch(/background-color:\s*var\(--surface-3\)/);
    }

    // Mirrored edge and shadow: the hairline always, the shadow only while
    // The data columns have somewhere to pan to under the pin.
    expect(styles).toMatch(
      /\.table-sticky-cell--end\.table-sticky-end-right::before\s*\{[^}]*left:\s*0/,
    );

    {
      const shadow = requireMatch(
        styles,
        /\.table-scroll-x\.is-overflowing:not\(\.is-scrolled-end\)\s*\n\s*\.table-sticky-end-right::before\s*\{([^}]*)\}/,
      );

      expect(shadow).not.toBeNull();
      expect(shadow[1]).toMatch(/box-shadow:\s*-6px 0 10px -6px/);
    }
  });

  test("the bulk pill extends the scroll range instead of hiding the last row", () => {
    expect.hasAssertions();

    const reserve = requireMatch(
      styles,
      /^\.table-scroll-content\.has-bulk-bar\s*\{([^}]*)\}/m,
    );

    expect(reserve).not.toBeNull();
    // 42px pill + 16px inset + 6px of air.
    expect(reserve[1]).toMatch(/padding-bottom:\s*64px/);
  });

  test("find floats over the view instead of taking the rail", () => {
    expect.hasAssertions();

    const find = requireMatch(styles, /^\.table-find-bar\s*\{([^}]*)\}/m);

    expect(find).not.toBeNull();
    // A card in the viewport's corner: absolutely placed, capped at 560px and
    // Lifted off the rows with the shared shadow.
    expect(find[1]).toMatch(/position:\s*absolute/);
    expect(find[1]).toMatch(/top:\s*7px/);
    expect(find[1]).toMatch(/right:\s*12px/);
    expect(find[1]).toMatch(/z-index:\s*6/);
    expect(find[1]).toMatch(/width:\s*min\(560px,\s*calc\(100% - 24px\)\)/);
    expect(find[1]).toMatch(/box-shadow:\s*var\(--shadow-md\)/);
  });

  // A connector names the chip that follows it, so prefix and chip wrap as one
  // Unit: a line may start with "AND Company PM" but never ends on a bare
  // "and". One chip per unit is also what lets a long run of ORed values wrap
  // Between chips instead of overflowing under the rail's controls.
  test("a connector travels with its chip", () => {
    expect.hasAssertions();

    const unit = requireMatch(styles, /^\.table-filter-unit\s*\{([^}]*)\}/m);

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
    expect(styles).toMatch(
      /\.table-scroll-content\.is-empty-view\s*\{\s*height:\s*100%/,
    );
    expect(styles).toMatch(
      /\.table-scroll-content\.is-empty-view\s*>\s*table\s*\{[^}]*height:\s*100%/,
    );

    const cell = requireMatch(styles, /^\.table-empty-cell\s*\{([^}]*)\}/m);

    expect(cell).not.toBeNull();
    expect(cell[1]).toMatch(/vertical-align:\s*middle/);
    // The frame owns the inline insets now, so the cell must not add its own.
    expect(cell[1]).toMatch(/padding:\s*32px 0/);

    {
      const frame = requireMatch(styles, /^\.table-empty-frame\s*\{([^}]*)\}/m);

      expect(frame).not.toBeNull();
      expect(frame[1]).toMatch(/position:\s*sticky/);
      expect(frame[1]).toMatch(/left:\s*0/);
      expect(frame[1]).toMatch(/width:\s*min\(100%,\s*100cqw\)/);
      expect(frame[1]).toMatch(/padding:\s*0 16px/);
    }
  });

  // A body cell is one line. The virtualizer places rows at a fixed 45px and
  // Never measures them, so a pasted 200-character denomination would wrap its
  // Row past its own slot and shift every row below it. The cell clips with an
  // Ellipsis instead; the full value travels in the cell's title.
  test("body cells clip a long value to one line", () => {
    expect.hasAssertions();

    const cells = requireMatch(styles, /^\.table-row-link > td\s*\{([^}]*)\}/m);

    expect(cells).not.toBeNull();
    expect(cells[1]).toMatch(/overflow:\s*hidden/);
    expect(cells[1]).toMatch(/text-overflow:\s*ellipsis/);
    expect(cells[1]).toMatch(/white-space:\s*nowrap/);

    // The empty view's cell wraps its message and must not inherit the clip.
    {
      const emptyCell = requireMatch(
        styles,
        /^\.table-empty-cell\s*\{([^}]*)\}/m,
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
      styles,
      /^\.table-row-link > \.table-thumb-cell\s*\{([^}]*)\}/m,
    );

    expect(thumb).not.toBeNull();
    expect(thumb[1]).toMatch(/text-overflow:\s*clip/);
  });

  // A filter value pasted from a grading page can be longer than the rail. The
  // Unit caps itself at the chip line, the chip gives way, and the value ends
  // In an ellipsis so its remove cross stays on the card.
  test("a long filter value clips inside its chip", () => {
    expect.hasAssertions();

    const unit = requireMatch(styles, /^\.table-filter-unit\s*\{([^}]*)\}/m);

    expect(unit).not.toBeNull();
    expect(unit[1]).toMatch(/max-width:\s*100%/);

    {
      const chip = requireMatch(styles, /^\.table-filter-chip\s*\{([^}]*)\}/m);

      expect(chip).not.toBeNull();
      expect(chip[1]).toMatch(/flex:\s*0 1 auto/);
      expect(chip[1]).toMatch(/min-width:\s*0/);
    }

    {
      const value = requireMatch(
        styles,
        /^\.table-filter-chip-value\s*\{([^}]*)\}/m,
      );

      expect(value).not.toBeNull();
      expect(value[1]).toMatch(/overflow:\s*hidden/);
      expect(value[1]).toMatch(/text-overflow:\s*ellipsis/);
      expect(value[1]).toMatch(/white-space:\s*nowrap/);
    }

    {
      const remove = requireMatch(
        styles,
        /^\.table-filter-chip-remove\s*\{([^}]*)\}/m,
      );

      expect(remove).not.toBeNull();
      expect(remove[1]).toMatch(/flex:\s*0 0 auto/);
    }
  });

  // A failed load keeps the table's footprint instead of leaving the page as a
  // Single red line, and its message can carry an unbroken server path.
  test("the load-error panel keeps the card and wraps its detail", () => {
    expect.hasAssertions();

    // The shell is the card and keeps the rail at the top; the body centres
    // Itself in the space the rail leaves, so the shell must not recentre or
    // Shrink that rail.
    const shell = requireMatch(styles, /^\.table-shell\s*\{([^}]*)\}/m);

    expect(shell).not.toBeNull();
    expect(shell[1]).toMatch(/flex-direction:\s*column/);

    // Neither state may recentre the shell: the rail is the card's head.
    expect(styles).not.toMatch(/^\.table-loading\s*\{/m);
    expect(styles).not.toMatch(/^\.table-load-error\s*\{/m);

    {
      const body = requireMatch(
        styles,
        /^\.table-load-error-body\s*\{([^}]*)\}/m,
      );

      expect(body).not.toBeNull();
      expect(body[1]).toMatch(/margin:\s*auto/);
    }

    // The shell centres nothing: the rail must stay the card's head.
    expect(styles).not.toMatch(/^\.table-load-error\s*\{/m);

    {
      const detail = requireMatch(
        styles,
        /^\.table-load-error-detail\s*\{([^}]*)\}/m,
      );

      expect(detail).not.toBeNull();
      expect(detail[1]).toMatch(/overflow-wrap:\s*anywhere/);
    }
  });

  // The editor's tag row and the filter row share one Clear all, so the hover
  // Stays in the warm accent family and no second, drifting rule exists.
  test("clear-all hover stays in the accent family", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      styles,
      /\.table-filter-clear-all:hover\s*\{([^}]*)\}/,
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
      styles,
      /\.tags-filter-chip\s+\.table-filter-chip-value\s*\{([^}]*)\}/,
    );

    expect(value).not.toBeNull();
    expect(value[1]).toMatch(/cursor:\s*default/);
    expect(value[1]).toMatch(/font-weight:\s*600/);
  });

  // The tags field has no in-place editor, so keyboard focus rings the whole
  // Chip. It wears the app's normal 2px accent ring with a clear gap, the same
  // Way a focused tag reads in the table.
  test("keyboard focus rings the whole tag chip with a gap", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      styles,
      /\.tags-filter-chip:has\(:focus-visible\)\s*\{([^}]*)\}/,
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
      styles,
      /\.tags-filter-chips-scroll\s*\{([^}]*)\}/,
    );

    expect(scroll).not.toBeNull();
    expect(scroll[1]).toMatch(/padding:\s*5px\s+8px/);
  });

  // Suggestions below the editor's tags field are the same chip as the ones
  // Above it: the button carries `.table-filter-chip` for the surface, and
  // This rule only adds the padding the chip's inner value would supply.
  test("tag suggestions use the filter chip surface", () => {
    expect.hasAssertions();

    const chip = requireMatch(styles, /\.table-filter-chip\s*\{([^}]*)\}/);

    expect(chip).not.toBeNull();
    expect(chip[1]).toMatch(/height:\s*24px/);
    expect(chip[1]).toMatch(/border-radius:\s*7px/);
    expect(chip[1]).toMatch(/background:\s*var\(--tag-bg\)/);
    expect(chip[1]).toMatch(/color:\s*var\(--tag-text\)/);

    {
      const button = requireMatch(styles, /^\.suggestion-tag\s*\{([^}]*)\}/m);

      expect(button).not.toBeNull();
      expect(button[1]).toMatch(/padding:\s*0\s+8px/);
      expect(button[1]).toMatch(/font-size:\s*0\.75rem/);
      expect(button[1]).toMatch(/font-weight:\s*600/);
      expect(button[1]).toMatch(/cursor:\s*pointer/);
    }

    // No second surface of its own: the `.tag` pill must not repaint it.
    expect(styles).not.toMatch(/\.tag\.suggestion-tag\s*\{/);
  });

  // A filter that gains a value must keep the same surface as an empty one:
  // The accent border marks it filled, and the field never changes colour as
  // The user types. Locking this in stops the tint from creeping back.
  test("a filled column filter marks itself with the border only", () => {
    expect.hasAssertions();

    const rule = requireMatch(styles, /\.filter-input--active[^{]*\{([^}]*)\}/);

    expect(rule).not.toBeNull();
    // The tags combobox keys off the same rule.
    expect(rule[0]).toMatch(/\.tags-filter-combobox:has\(\.tags-filter-chip\)/);
    expect(rule[1]).toMatch(/border-color:\s*var\(--accent\)/);
    // No fill property at all (background / background-color).
    expect(rule[1]).not.toMatch(/^\s*background(?:-color)?\s*:/m);
  });

  test("label-row headers use wide-tracked caps", () => {
    expect.hasAssertions();

    const head = requireMatch(styles, /\.table-shell thead th\s*\{([^}]*)\}/);

    expect(head).not.toBeNull();
    expect(head[1]).toMatch(/font-weight:\s*700/);
    expect(head[1]).toMatch(/font-size:\s*0\.6875rem/);
    expect(head[1]).toMatch(/letter-spacing:\s*0\.08em/);
    expect(head[1]).toMatch(/text-transform:\s*uppercase/);
    // 11px caps are small text, so the caption has to clear 4.5:1 on the
    // Header band: the umber token does, the prototype's #8a755a did not.
    expect(head[1]).toMatch(/color:\s*var\(--text-muted\)/);
  });

  // A single-class align-* rule is weaker than `.table-shell thead th`, so an
  // Explicit text-align here would silently left-align the right-aligned `#`
  // Header and the centred thumbnail header. The same goes for tracking: the
  // Older first-child rule outranks the band, so it must not declare any.
  test("the header band leaves alignment and tracking to their owners", () => {
    expect.hasAssertions();

    const head = requireMatch(styles, /\.table-shell thead th\s*\{([^}]*)\}/);

    expect(head).not.toBeNull();
    expect(head[1]).not.toMatch(/text-align:/);

    {
      const firstChild = requireMatch(
        styles,
        /thead tr:first-child th\s*\{([^}]*)\}/,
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

    const chip = requireMatch(styles, /\.table-filter-chip\s*\{([^}]*)\}/);

    expect(chip).not.toBeNull();
    expect(chip[1]).toMatch(/background:\s*var\(--tag-bg\)/);
    expect(chip[1]).toMatch(/color:\s*var\(--tag-text\)/);
    expect(chip[1]).toMatch(/border:\s*1px solid var\(--tag-border\)/);

    {
      const label = requireMatch(
        styles,
        /\.table-filter-facet-label\s*\{([^}]*)\}/,
      );

      expect(label).not.toBeNull();
      expect(label[1]).toMatch(/color:\s*var\(--text-muted\)/);
    }

    {
      const negated = requireMatch(
        styles,
        /\.table-filter-chip--negated\s*\{([^}]*)\}/,
      );

      expect(negated).not.toBeNull();
      expect(negated[1]).toMatch(/var\(--danger\)/);
    }

    // A negation has to outrank the tag family, or a `!tag` would lose its
    // Danger ground.
    expect(styles.indexOf(".table-filter-chip {")).toBeLessThan(
      styles.indexOf(".table-filter-chip--negated {"),
    );
  });

  // The chip row's metrics: a 24px unit around the 24px value chip, 12px
  // Labels and an 11px "and" separator. A wrapped chip line is therefore the
  // 24px row plus the chips' 8px row-gap, matching the ADR's 32px.
  test("the chip row's metrics", () => {
    expect.hasAssertions();

    const unit = requireMatch(styles, /\.table-filter-unit\s*\{([^}]*)\}/);

    expect(unit).not.toBeNull();
    expect(unit[1]).toMatch(/height:\s*24px/);
    expect(unit[1]).toMatch(/gap:\s*5px/);

    {
      const chip = requireMatch(styles, /\.table-filter-chip\s*\{([^}]*)\}/);

      expect(chip).not.toBeNull();
      expect(chip[1]).toMatch(/height:\s*24px/);
    }

    {
      const label = requireMatch(
        styles,
        /\.table-filter-facet-label\s*\{([^}]*)\}/,
      );

      expect(label).not.toBeNull();
      expect(label[1]).toMatch(/font-size:\s*0\.75rem/);
      expect(label[1]).toMatch(/font-weight:\s*650/);
    }

    // The two connectors share one rule; only their side padding differs.
    {
      const and = requireMatch(
        styles,
        /(?<!\.table-filter-or,\n)\.table-filter-and \{([^}]*)\}/,
      );

      expect(and).not.toBeNull();
      expect(and[1]).toMatch(/padding:\s*0\s+8px/);
    }

    {
      const or = requireMatch(styles, /\.table-filter-or \{([^}]*)\}/);

      expect(or).not.toBeNull();
      expect(or[1]).toMatch(/padding:\s*0\s+3px/);
    }

    {
      const clear = requireMatch(
        styles,
        /\.table-filter-clear-all\s*\{([^}]*)\}/,
      );

      expect(clear).not.toBeNull();
      expect(clear[1]).toMatch(/color:\s*var\(--accent\)/);
      expect(clear[1]).toMatch(/margin-left:\s*6px/);
    }

    // The remove cross is drawn, not typed, so it centres in its 17px target.
    {
      const cross = requireMatch(
        styles,
        /\.table-filter-chip-remove svg\s*\{([^}]*)\}/,
      );

      expect(cross).not.toBeNull();
      expect(cross[1]).toMatch(/display:\s*block/);
      expect(cross[1]).toMatch(/width:\s*8px/);
    }
  });

  // Tabbing to a filter chip's remove cross should light it up exactly like a
  // Mouse hover: the same round Ochre wash. It is its own target, so it gets
  // Its own ring, separate from the value's ring beside it.
  test("keyboard focus on a chip cross matches its hover state", () => {
    expect.hasAssertions();

    const button = requireMatch(
      styles,
      /^\.table-filter-chip-remove\s*\{([^}]*)\}/m,
    );

    expect(button).not.toBeNull();
    // A circle, not a rounded square: the wash follows the 17px exit.
    expect(button[1]).toMatch(/border-radius:\s*var\(--radius-pill\)/);

    {
      const fill = requireMatch(
        styles,
        /\.table-filter-chip-remove:hover,\s*\.table-filter-chip-remove:focus-visible\s*\{([^}]*)\}/,
      );

      expect(fill).not.toBeNull();
      expect(fill[1]).toMatch(/background:\s*var\(--tag-wash\)/);
      expect(fill[1]).toMatch(/color:\s*var\(--tag-text\)/);
    }

    {
      const ring = requireMatch(
        styles,
        /\.table-filter-chip-remove:focus-visible\s*\{\s*outline:\s*2px solid var\(--tag-text\)/,
      );

      expect(ring).not.toBeNull();
    }
  });

  // The value is what the filter chip is for, so editing it rings the whole
  // Chip: a 2px Ochre outline, 2px off the border, that a focused tag in the
  // Table wears. The cross keeps its own ring of the same tone.
  test("editing a filter chip rings the whole chip", () => {
    expect.hasAssertions();

    const value = requireMatch(
      styles,
      /^\.table-filter-chip-value\s*\{([^}]*)\}/m,
    );

    expect(value).not.toBeNull();
    expect(value[1]).toMatch(/height:\s*22px/);
    expect(value[1]).toMatch(/border-radius:\s*6px 0 0 6px/);

    {
      const ring = requireMatch(
        styles,
        /\.table-filter-chip:has\(\.table-filter-chip-value:focus-visible\),[^{]*\{([^}]*)\}/,
      );

      expect(ring).not.toBeNull();
      expect(ring[0]).toMatch(/\.table-filter-chip-input:focus-visible/);
      expect(ring[1]).toMatch(/outline:\s*2px solid var\(--tag-text\)/);
      expect(ring[1]).toMatch(/outline-offset:\s*2px/);
    }

    // The slice itself draws no second, inset ring.
    expect(styles).toMatch(
      /\.table-filter-chip \.table-filter-chip-value:focus-visible\s*\{\s*outline:\s*none/,
    );
  });

  // Tag suggestions float on their own surface, and the create arm is split
  // Off by a dashed rule.
  test("tag suggestions keep the floating list look", () => {
    expect.hasAssertions();

    const dropdown = requireMatch(
      styles,
      /\.tags-filter-dropdown\s*\{([^}]*)\}/,
    );

    expect(dropdown).not.toBeNull();
    expect(dropdown[1]).toMatch(/border-radius:\s*var\(--radius-md\)/);
    expect(dropdown[1]).toMatch(/box-shadow:\s*var\(--shadow-md\)/);

    {
      const create = requireMatch(
        styles,
        /\.tags-filter-option--create\s*\{([^}]*)\}/,
      );

      expect(create).not.toBeNull();
      expect(create[1]).toMatch(/font-weight:\s*700/);
    }

    {
      const rule = requireMatch(
        styles,
        /\.tags-filter-option--create::before\s*\{([^}]*)\}/,
      );

      expect(rule).not.toBeNull();
      expect(rule[1]).toMatch(
        /border-top:\s*1px dashed var\(--border-control\)/,
      );
    }
  });

  // A long tag list must not fall back to the platform's chunky bar: the
  // Dropdown draws a slim rounded thumb, and Firefox gets the thin variant.
  test("tag suggestion lists scroll with a slim custom bar", () => {
    expect.hasAssertions();

    const dropdown = requireMatch(
      styles,
      /\.tags-filter-dropdown\s*\{([^}]*)\}/,
    );

    expect(dropdown).not.toBeNull();
    expect(dropdown[1]).toMatch(/scrollbar-width:\s*thin/);
    expect(dropdown[1]).toMatch(/scrollbar-color:/);

    {
      const bar = requireMatch(
        styles,
        /\.tags-filter-dropdown::-webkit-scrollbar\s*\{([^}]*)\}/,
      );

      expect(bar).not.toBeNull();
      expect(bar[1]).toMatch(/width:\s*8px/);
    }

    {
      const thumb = requireMatch(
        styles,
        /\.tags-filter-dropdown::-webkit-scrollbar-thumb\s*\{([^}]*)\}/,
      );

      expect(thumb).not.toBeNull();
      expect(thumb[1]).toMatch(/border-radius:\s*var\(--radius-pill\)/);
      expect(thumb[1]).toMatch(/background:\s*var\(--border-control\)/);
      expect(thumb[1]).toMatch(/background-clip:\s*padding-box/);
    }
  });

  // A matched substring is marked in place: the row explains itself without
  // Changing cell metrics.
  test("matched text is marked without moving the cell", () => {
    expect.hasAssertions();

    const mark = requireMatch(styles, /\.table-shell mark\s*\{([^}]*)\}/);

    expect(mark).not.toBeNull();
    expect(mark[1]).toMatch(/background:/);
    expect(mark[1]).not.toMatch(/padding:\s*0\s+\d+px\s+0\s+\d+px/);
  });

  // The column picker is portalled so the table's scroll containers cannot
  // Clip it, exactly like the row actions menu.
  test("the column picker floats above the table in a portal", () => {
    expect.hasAssertions();

    const menu = requireMatch(styles, /\.table-columns-menu\s*\{([^}]*)\}/);

    expect(menu).not.toBeNull();
    expect(menu[1]).toMatch(/position:\s*fixed/);
    expect(menu[1]).toMatch(/z-index:\s*\d+/);
  });

  // The Note editor's image cards reuse the row actions menu. Its panel is
  // Portalled to <body>, so it has to clear the opaque edit-note overlay or
  // The card's Delete/Undo items would paint underneath it.
  test("the actions menu clears the edit-note overlay", () => {
    expect.hasAssertions();

    const menu = requireMatch(styles, /\.row-actions-menu\s*\{([^}]*)\}/),
      overlay = requireMatch(styles, /\.edit-note-overlay\s*\{([^}]*)\}/),
      menuZ = Number(/z-index:\s*(\d+)/.exec(menu[1])?.[1]),
      overlayZ = Number(/z-index:\s*(\d+)/.exec(overlay[1])?.[1]);

    expect(menuZ).toBeGreaterThan(overlayZ);
  });

  // The row action button is always visible: hiding it until hover made the
  // Menu undiscoverable at rest. `jsdom` cannot resolve :hover, so the contract
  // Is pinned here as a static check over the stylesheet.
  test("row actions stay visible without hover", () => {
    expect.hasAssertions();

    const base = requireMatch(styles, /\.row-menu-btn\s*\{([^}]*)\}/);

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
      styles,
      /\.table-scroll-content\s*\{([^}]*)\}/,
    );

    expect(wrapper).not.toBeNull();
    expect(wrapper[1]).not.toMatch(/(?:^|[;\s])overflow(?:-[xy])?\s*:/);
  });

  // The renderer computes every column width and writes it to the <colgroup>.
  // A CSS width on a first-row cell would override that <col> and restart the
  // Proportional stretch of the fixed identity columns.
  test("the tags column never fixes its own width", () => {
    expect.hasAssertions();

    const tags = requireMatch(styles, /\.tags-column\s*\{([^}]*)\}/);

    expect(tags).not.toBeNull();
    expect(tags[1]).not.toMatch(/(?:^|[^a-z-])(?:max-)?width:/i);
  });

  // The chip plan fills the column exactly, so the chips sit flush against
  // This box and a bare clip shaves their focus ring off. The list must reserve
  // The ring's reach (outline width plus offset) as padding and cancel it with
  // An equal negative margin so the chips keep their planned width.
  test("the tags list reserves room for the chip focus ring", () => {
    expect.hasAssertions();

    const ring = requireMatch(styles, /^:focus-visible\s*\{([^}]*)\}/m),
      list = requireMatch(styles, /\.tag-list-clip\s*\{([^}]*)\}/),
      cell = requireMatch(styles, /tbody td\s*\{([^}]*)\}/);

    expect(ring).not.toBeNull();
    expect(list).not.toBeNull();
    expect(cell).not.toBeNull();

    {
      const outline = Number(/outline:\s*(\d+)px/.exec(ring[1])?.[1]),
        offset = Number(/outline-offset:\s*(\d+)px/.exec(ring[1])?.[1]),
        padding = Number(/padding:\s*(\d+)px/.exec(list[1])?.[1]),
        margin = Number(/margin:\s*-(\d+)px/.exec(list[1])?.[1]),
        cellPadding = Number(/padding:\s*0\s+(\d+)px/.exec(cell[1])?.[1]);

      expect(padding).toBeGreaterThanOrEqual(outline + offset);
      // The negative margin cancels the padding, so no chip width is stolen.
      expect(margin).toBe(padding);
      // The ring still lands inside the cell, which is what clips the row.
      expect(cellPadding).toBeGreaterThanOrEqual(outline + offset);
    }

    expect(list[1]).toMatch(/overflow:\s*hidden/);
  });

  test("the compact control columns use a few pixels of horizontal padding", () => {
    expect.hasAssertions();

    const order = requireMatch(styles, /\.table-order-cell\s*\{([^}]*)\}/);

    expect(order).not.toBeNull();
    expect(order[1]).toMatch(/padding-left:\s*4px/);
    expect(order[1]).toMatch(/padding-right:\s*4px/);

    {
      const thumb = requireMatch(styles, /\.table-thumb-cell\s*\{([^}]*)\}/);

      expect(thumb).not.toBeNull();
      expect(thumb[1]).toMatch(/padding-left:\s*6px/);
      expect(thumb[1]).toMatch(/padding-right:\s*6px/);
    }

    {
      const actions = requireMatch(
        styles,
        /\.table-actions-cell\s*\{([^}]*)\}/,
      );

      expect(actions).not.toBeNull();
      expect(actions[1]).toMatch(/padding-left:\s*4px/);
      expect(actions[1]).toMatch(/padding-right:\s*4px/);
      // The cell holds a single control, so it stays on one line instead of
      // Wrapping into a taller row.
      expect(actions[1]).toMatch(/white-space:\s*nowrap/);
    }
  });

  test("the drag handle column is 24px wide", () => {
    expect.hasAssertions();

    const drag = requireMatch(styles, /\.drag-cell\s*\{([^}]*)\}/);

    expect(drag).not.toBeNull();
    expect(drag[1]).toMatch(/width:\s*24px/);
    expect(drag[1]).toMatch(/min-width:\s*24px/);
    expect(drag[1]).toMatch(/max-width:\s*24px/);
  });

  // Pinned identity cells: sticky against the pan, opaque so the columns
  // Sliding underneath never show through.
  test("pins identity cells with an opaque background", () => {
    expect.hasAssertions();

    const cell = requireMatch(styles, /\.table-sticky-cell\s*\{([^}]*)\}/);

    expect(cell).not.toBeNull();
    expect(cell[1]).toMatch(/position:\s*sticky/);
    expect(cell[1]).toMatch(/z-index:\s*2/);
    expect(cell[1]).toMatch(/background-color:\s*var\(--surface\)/);
    // The per-column offset is written by the renderer from stickyOffsets().
    // The table scroller is the scrollport for both axes, so native sticky
    // Keeps the cell fixed with no scroll offset folded in.
    expect(cell[1]).toMatch(/left:\s*var\(--table-sticky-left,?\s*0px\)/);
    expect(cell[1]).not.toMatch(/table-sticky-scroll-x/);
  });

  // The sticky header owns the top of the table: pinned body cells stay
  // Underneath it even though they stack above the scrolling columns.
  test("pinned header cells stack above the pinned body cells", () => {
    expect.hasAssertions();

    const head = requireMatch(
      styles,
      /thead \.table-sticky-cell\s*\{([^}]*)\}/,
    );

    expect(head).not.toBeNull();
    expect(head[1]).toMatch(/z-index:\s*5/);
    // The header keeps its own surface instead of the row surface.
    expect(head[1]).toMatch(/background-color:\s*var\(--surface-3\)/);

    {
      const thead = requireMatch(styles, /\nthead\s*\{([^}]*)\}/);

      expect(thead).not.toBeNull();

      {
        const theadZ = Number(/z-index:\s*(\d+)/.exec(thead[1])?.[1]);

        expect(theadZ).toBeGreaterThan(2);
      }
    }
  });

  test("the table header sits on the darker prototype surface", () => {
    expect.hasAssertions();

    const head = requireMatch(styles, /\.table-shell thead th\s*\{([^}]*)\}/);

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

    const cell = requireMatch(
      styles,
      /\.table-row-link:has\(\.table-thumb-preview\.is-visible\) > \.table-thumb-cell\s*\{([^}]*)\}/,
    );

    expect(cell).not.toBeNull();

    {
      const cellZ = Number(/z-index:\s*(\d+)/.exec(cell[1])?.[1]);

      expect(cellZ).toBeGreaterThan(2);

      {
        const thead = requireMatch(styles, /\nthead\s*\{([^}]*)\}/);

        expect(thead).not.toBeNull();

        {
          const theadZ = Number(/z-index:\s*(\d+)/.exec(thead[1])?.[1]);

          expect(theadZ).toBeGreaterThan(cellZ);
        }
      }
    }
  });

  // The edge shadow marks the pinned block while it is panned; at rest the
  // Permanent hairline on the last pinned cell is the only separator.
  test("the pan shadow only exists while the table is horizontally scrolled", () => {
    expect.hasAssertions();

    const rules = requireMatch(
        styles,
        /[^{}]*\.table-sticky-end::after[^{]*\{[^}]*\}/g,
      ),
      // The resting hairline is one of these rules; the shadow must belong only
      // To the scrolled state.
      shadowRules = rules.filter((rule) => /box-shadow:/.test(rule));

    expect(shadowRules).toHaveLength(1);
    expect(shadowRules[0]).toMatch(/\.table-scroll-x\.is-scrolled-x/);
  });

  test("only the last pinned cell carries a resting hairline", () => {
    expect.hasAssertions();

    const hairline = requireMatch(
      styles,
      /\.table-sticky-cell\.table-sticky-end::after\s*\{([^}]*)\}/,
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
      /\.table-row-link:hover > \.table-sticky-cell[^{]*\{([^}]*)\}/,
      /\.table-row-link--selected > \.table-sticky-cell\s*\{([^}]*)\}/,
      /\.table-row-link--find-current > \.table-sticky-cell\s*\{([^}]*)\}/,
    ]) {
      const match = requireMatch(styles, rule);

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
      styles,
      /\.table-row-link--active > td[^{]*\{([^}]*box-shadow[^}]*)\}/,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/inset 0 1px 0 var\(--accent\)/);

    {
      const cell = requireMatch(styles, /\.table-sticky-cell\s*\{([^}]*)\}/);

      expect(cell[1]).not.toMatch(/outline:/);
      expect(cell[1]).not.toMatch(/overflow:\s*hidden/);
    }
  });

  // The handle fills its whole cell in every defined state. Focusing a row
  // Used to inset and round it, which made it narrower and shorter than the
  // Handle on the rows around it.
  test("the drag handle keeps its full size and square shape when a row is focused", () => {
    expect.hasAssertions();

    // The base handle fills the cell and stays square; no row state may
    // Override that with an inset or a rounded corner.
    const base = requireMatch(styles, /^\.drag-handle\s*\{([^}]*)\}/m);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/inset:\s*0/);
    expect(base[1]).toMatch(/border-radius:\s*0/);
    // The base handle must not open a stacking context that would cover the
    // Ring painted above it (see the next test).
    expect(base[1]).not.toMatch(/z-index/);

    expect(styles).not.toMatch(
      /\.(?:table-row-link|named-record-row)[^{}]*\.drag-handle[^{]*\{[^}]*(?:inset:|border-radius)/,
    );
    // A selected row is one of those states: its accent edge replaces the
    // Handle shape, it does not round or inset it.
    expect(styles).not.toMatch(
      /\.table-row-link--selected[^{}]*\.drag-handle[^{]*\{[^}]*(?:inset:|border-radius)/,
    );
  });

  // A drag begins with a press. Without this the press can start a text
  // Selection across the row before the browser claims the gesture, which
  // Paints a blue smear over the grip the user is holding.
  test("the handle never starts a text selection", () => {
    expect.hasAssertions();

    const base = requireMatch(styles, /^\.drag-handle\s*\{([^}]*)\}/m);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/user-select:\s*none/);
    expect(base[1]).toMatch(/-webkit-user-select:\s*none/);
  });

  // The grab is the one direct-manipulation moment in the table, so it gets
  // Its own mark: pressing the handle takes the grip to the accent instead of
  // Leaving it on the resting tone.
  test("pressing the handle marks the grip", () => {
    expect.hasAssertions();

    const active = requireMatch(styles, /\.drag-handle:active\s*\{([^}]*)\}/);

    expect(active).not.toBeNull();
    expect(active[1]).toMatch(/cursor:\s*grabbing/);

    {
      const dots = requireMatch(
        styles,
        /\.drag-handle:active \.drag-handle-dots\s*\{([^}]*)\}/,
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

    const table = requireMatch(
      styles,
      /\.table-row-link--dragging\s*\{([^}]*)\}/,
    );

    expect(table).not.toBeNull();
    expect(table[1]).toMatch(/opacity:\s*0\.38/);
    expect(table[1]).toMatch(/transition:\s*opacity 0\.12s ease/);

    {
      const named = requireMatch(styles, /^\.named-record-row\s*\{([^}]*)\}/m);

      expect(named).not.toBeNull();
      expect(named[1]).toMatch(/opacity 0\.12s ease/);
    }

    {
      const namedDragging = requireMatch(
        styles,
        /\.named-record-row--dragging\s*\{([^}]*)\}/,
      );

      expect(namedDragging).not.toBeNull();
      expect(namedDragging[1]).toMatch(/opacity:\s*0\.38/);
    }
  });

  // The grip is the same control in both tables, so it is the same size in
  // Both: one 24px column, expressed once per table and kept equal here.
  test("both tables give the reorder rail the same 24px column", () => {
    expect.hasAssertions();

    const table = requireMatch(styles, /\.drag-cell\s*\{([^}]*)\}/);

    expect(table).not.toBeNull();

    for (const property of ["width", "min-width", "max-width"]) {
      expect(table[1]).toMatch(new RegExp(`${property}:\\s*24px`));
    }

    {
      const named = requireMatch(
        styles,
        /\.named-records-table td\.named-records-drag-cell\s*\{([^}]*)\}/,
      );

      expect(named).not.toBeNull();

      for (const property of ["width", "min-width", "max-width"]) {
        expect(named[1]).toMatch(new RegExp(`${property}:\\s*24px`));
      }

      expect(named[1]).not.toMatch(/26px/);
    }
  });

  // Decoration, not state: under a reduced-motion preference the grip's tone
  // And the dragged row's fade land in a single frame.
  test("the new table motion respects reduced-motion", () => {
    expect.hasAssertions();

    const reduce = requireMatch(
      styles,
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/,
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
      styles,
      /\.table-drop-placeholder-line\s*\{([^}]*)\}/,
    );

    expect(line).not.toBeNull();
    expect(line[1]).toMatch(/margin:\s*0;/);
  });

  // The handle's opaque fill hides the drag cell's own inset shadow, so the
  // Cell's share of the row ring has to be painted above the handle.
  test("the drag cell repaints the row ring above the handle", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      styles,
      /\.table-row-link:focus-visible > td\.drag-cell::before,[^{]*\{([^}]*box-shadow[^}]*)\}/,
    );

    expect(ring).not.toBeNull();
    expect(ring[0]).toMatch(/:has\(:focus-visible\)/);
    expect(ring[0]).toMatch(/\.table-row-link--active/);
    expect(ring[1]).toMatch(/inset 0 1px 0 var\(--accent\)/);
    expect(ring[1]).toMatch(/inset 0 -1px 0 var\(--accent\)/);
    expect(ring[1]).toMatch(/inset 1px 0 0 var\(--accent\)/);
  });

  // The collections table has the same reorder handle and needs the same
  // Treatment; keep the two from drifting apart.
  test("the named-records drag cell repaints its row ring above the handle", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      styles,
      /\.named-record-row:focus-visible > td\.named-records-drag-cell::before,[\s\S]*?\{([^}]*)\}/,
    );

    expect(ring).not.toBeNull();
    expect(ring[0]).toMatch(/:has\(:focus-visible\)/);
    expect(ring[0]).toMatch(/\.named-record-row--focused/);
    expect(ring[1]).toMatch(/content:\s*""/);
    expect(ring[1]).toMatch(/position:\s*absolute/);
    expect(ring[1]).toMatch(/inset:\s*0/);
    expect(ring[1]).toMatch(/inset 0 1px 0 var\(--accent\)/);
    expect(ring[1]).toMatch(/inset 0 -1px 0 var\(--accent\)/);
    expect(ring[1]).toMatch(/inset 1px 0 0 var\(--accent\)/);
    expect(ring[1]).toMatch(/pointer-events:\s*none/);
    expect(ring[1]).toMatch(/z-index:\s*1/);
  });

  // Scanning: alignment comes from the column model, so the stylesheet owns
  // The three hooks and the cells carry the model's choice. Numbers line up
  // Through tabular figures rather than centred text.
  test("text aligns left, numbers right and control columns centre", () => {
    expect.hasAssertions();

    const base = requireMatch(styles, /th,\s*td\s*\{([^}]*)\}/);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/text-align:\s*left/);
    expect(base[1]).toMatch(/font-variant-numeric:\s*tabular-nums/);

    expect(styles).toMatch(/\.align-left\s*\{\s*text-align:\s*left/);
    expect(styles).toMatch(/\.align-right\s*\{\s*text-align:\s*right/);
    expect(styles).toMatch(/\.align-center\s*\{\s*text-align:\s*center/);
    // The sort control hugs its label, so the column's alignment is carried by
    // The cell's text-align plus a compensating pull on the label's own edge.
    expect(styles).toMatch(
      /\.align-right \.sort-button\s*\{\s*margin-right:\s*-6px;\s*margin-left:\s*0/,
    );
  });

  // Columns flex with the viewport, so a wide window leaves a lot of air
  // Between a short value and the next column. A hairline on every field
  // Column keeps the grid legible; the drag handle shares the selection
  // Cell's control group, and the pinned block draws its own end divider.
  test("hairlines divide every field column", () => {
    expect.hasAssertions();

    const rules = requireMatch(
      styles,
      /th:is\([\s\S]*?\)\s*,\s*td:is\([\s\S]*?\)\s*\{([^}]*)\}/,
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
    expect(rules[1]).toMatch(/border-right:\s*1px solid var\(--border-soft\)/);
  });

  test("body rows are 45px at 13.5px text", () => {
    expect.hasAssertions();

    const bodyCells = requireMatch(styles, /tbody td\s*\{([^}]*)\}/);

    expect(bodyCells).not.toBeNull();
    expect(bodyCells[1]).toMatch(/height:\s*45px/);
    expect(bodyCells[1]).toMatch(/padding:\s*0\s+12px/);
    expect(bodyCells[1]).toMatch(/font-size:\s*13\.5px/);
  });

  test("the drop placeholder stays a thin gap, not a body row", () => {
    expect.hasAssertions();

    const placeholder = requireMatch(
      styles,
      /\.table-drop-placeholder-row td\s*\{([^}]*)\}/,
    );

    expect(placeholder).not.toBeNull();
    expect(placeholder[1]).toMatch(/height:\s*auto/);
  });

  test("thumbnails are 56x32 with a hairline ring", () => {
    expect.hasAssertions();

    const thumb = requireMatch(styles, /\.table-thumb\s*\{([^}]*)\}/);

    expect(thumb).not.toBeNull();
    expect(thumb[1]).toMatch(/width:\s*56px/);
    expect(thumb[1]).toMatch(/height:\s*32px/);
    expect(thumb[1]).toMatch(/object-fit:\s*contain/);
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

    const filterChip = requireMatch(
        styles,
        /\.table-filter-chip\s*\{([^}]*)\}/,
      ),
      tag = requireMatch(styles, /\.table-tag\s*\{([^}]*)\}/);

    expect(filterChip).not.toBeNull();
    expect(tag).not.toBeNull();

    for (const prop of [
      /border:\s*1px solid var\(--tag-border\)/,
      /border-radius:\s*7px/,
      /background:\s*var\(--tag-bg\)/,
      /color:\s*var\(--tag-text\)/,
    ]) {
      expect(filterChip[1]).toMatch(prop);
      expect(tag[1]).toMatch(prop);
    }

    // No alpha in the tag ground: the row tint must not bleed through.
    expect(styles).toMatch(/--tag-bg:\s*#[0-9a-f]{6}/i);

    // The table tag is the whole chip: compact padding, no removable cross.
    expect(tag[1]).toMatch(/padding:\s*2px\s+8px/);
    expect(tag[1]).toMatch(/font-size:\s*0\.72rem/);
    expect(tag[1]).not.toMatch(/padding:\s*0\s+1px\s+0\s+0/);

    // The overflow affordance stays a dashed, muted ghost so it reads as a
    // Control rather than a real tag.
    {
      const more = requireMatch(
        styles,
        /\.table-tag\.table-tag--more\s*\{([^}]*)\}/,
      );

      expect(more).not.toBeNull();
      expect(more[1]).toMatch(
        /border:\s*1px\s+dashed\s+var\(--tag-border-hover\)/,
      );
      expect(more[1]).toMatch(/background:\s*transparent/);
      expect(more[1]).toMatch(/color:\s*var\(--tag-text-muted\)/);
    }
  });

  // The chip is a value: its label and its cross carry the tag tones, while the
  // Actions around it — the focus ring, the cross's hover, "Clear all" — stay
  // In the accent family.
  test("filter chip labels carry the tag tones", () => {
    expect.hasAssertions();

    const value = requireMatch(
      styles,
      /^\.table-filter-chip-value\s*\{([^}]*)\}/m,
    );

    expect(value).not.toBeNull();
    expect(value[1]).toMatch(/color:\s*var\(--tag-text\)/);

    {
      const input = requireMatch(
        styles,
        /^\.table-filter-chip-input\s*\{([^}]*)\}/m,
      );

      expect(input).not.toBeNull();
      expect(input[1]).toMatch(/color:\s*var\(--tag-text\)/);
    }

    {
      const cross = requireMatch(
        styles,
        /^\.table-filter-chip-remove\s*\{([^}]*)\}/m,
      );

      expect(cross).not.toBeNull();
      expect(cross[1]).toMatch(/color:\s*var\(--tag-text-muted\)/);
    }

    // The negation repaints the value, and its rule has to come after the base.
    expect(
      styles.indexOf(".table-filter-chip--negated .table-filter-chip-value"),
    ).toBeGreaterThan(styles.indexOf(".table-filter-chip-value {"));
  });

  test("the chevron appears on hover and marks the sorted direction", () => {
    expect.hasAssertions();

    const chevron = requireMatch(styles, /\.sort-chevron\s*\{([^}]*)\}/);

    expect(chevron).not.toBeNull();
    expect(chevron[1]).toMatch(/flex:\s*0\s+0\s+auto/);
    // Hidden at rest so every sortable header can carry one.
    expect(chevron[1]).toMatch(/opacity:\s*0/);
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
});

// The polish pass rings every table control on the same 2px accent at a 2px
// Offset, so keyboard focus reads the same wherever it lands. `jsdom` cannot
// Resolve `:has()` or `:focus-visible`, so the contract is pinned over the
// Source.
describe("table control focus and motion", () => {
  const expectRing = function expectRing(block: string, label?: string) {
    expect(block, label).toMatch(/outline:\s*2px solid var\(--accent\)/);
    expect(block, label).toMatch(/outline-offset:\s*2px/);
  };

  test("the find bar rings itself while its field has focus", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      styles,
      /^\.table-find-bar:has\(\.table-find-input:focus-visible\)\s*\{([^}]*)\}/m,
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
      styles,
      /^\.table-search--scoped:has\(\.table-search-input:focus-visible\)\s*\{([^}]*)\}/m,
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
      styles,
      /^\.table-filter-field:focus-visible\s*\{([^}]*)\}/m,
    );

    expect(field).not.toBeNull();
    expect(field[1]).toMatch(/outline-offset:\s*2px/);

    {
      const item = requireMatch(
        styles,
        /^\.row-actions-menu-item:focus-visible\s*\{([^}]*outline[^}]*)\}/m,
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
        styles,
        new RegExp(
          `^\\.${name}:has\\(input:focus-visible\\)\\s*\\{([^}]*)\\}`,
          "m",
        ),
      );

      expect(row, name).not.toBeNull();

      expectRing(row[1], name);

      {
        const input = requireMatch(
          styles,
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

    const base = requireMatch(styles, /^\.drag-handle\s*\{([^}]*)\}/m);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/color:\s*var\(--text-muted\)/);

    {
      const rowState = requireMatch(
        styles,
        /:is\([\s\S]*?\.named-record-row--focused\s*\)\s*\.drag-handle-dots\s*\{([^}]*)\}/,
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
      styles,
      /^\.table-search--scoped \.table-search-hint\s*\{([^}]*)\}/m,
    );

    expect(hint).not.toBeNull();
    expect(hint[1]).not.toMatch(/letter-spacing/);
    expect(hint[1]).not.toMatch(/text-transform/);
  });

  test("the bulk panel label speaks in sentence case", () => {
    expect.hasAssertions();

    const label = requireMatch(styles, /^\.bulk-panel-label\s*\{([^}]*)\}/m);

    expect(label).not.toBeNull();
    expect(label[1]).toMatch(/font-size:\s*0\.78rem/);
    expect(label[1]).toMatch(/font-weight:\s*700/);
    expect(label[1]).not.toMatch(/letter-spacing/);
    expect(label[1]).not.toMatch(/text-transform/);
  });
});

describe("sidebar styles", () => {
  // The rail is the shell's one dark band. Its colours live in a named
  // Token set so the treatment can be retoned in one place; the rules must
  // Never hardcode a wash or a surface of their own.
  test("the rail reads its colours from the rail palette tokens", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--rail-bg:\s*#2c3a45/);

    const rail = requireMatch(styles, /\.sidebar\s*\{([^}]*)\}/);

    expect(rail).not.toBeNull();
    expect(rail[1]).toMatch(/background:\s*var\(--rail-bg\)/);
    expect(rail[1]).toMatch(/color:\s*var\(--rail-fg\)/);
    expect(rail[1]).toMatch(/border-right:\s*1px solid var\(--rail-line\)/);

    {
      const link = requireMatch(styles, /\.sidebar-link\s*\{([^}]*)\}/);

      expect(link).not.toBeNull();
      expect(link[1]).toMatch(/color:\s*var\(--rail-muted\)/);
      expect(link[1]).not.toMatch(/rgba\(255/);
    }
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

    const links = requireMatch(styles, /\.sidebar-group-links\s*\{([^}]*)\}/);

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
  test("keeps the category marker visible on the quiet rail when collapsed", () => {
    expect.hasAssertions();

    const marker = requireMatch(styles, /\.sidebar-group-ic\s*\{([^}]*)\}/);

    expect(marker).not.toBeNull();
    expect(marker[1]).toMatch(/background:\s*var\(--rail-marker\)/);
    expect(marker[1]).toMatch(/color:\s*var\(--rail-muted\)/);
    expect(marker[1]).toMatch(/border-radius:\s*50%/);
    // The name, not the marker, is what hides.
    expect(styles).not.toMatch(
      /\.sidebar-dock \.sidebar-group-label\s*\{[^}]*display:\s*none/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock:not\(\.sidebar-dock--open\):not\(\.sidebar-dock--pinned\):not\(\s*:hover\s*\):not\(:has\(:focus-visible\)\)\s+\.sidebar-group-label[^{]*\{[^}]*justify-content:\s*center/,
    );
  });

  // Opening the rail must not shift the marker. The label's padding is fixed
  // Across states, and only the name toggles, so hover never moves the icon.
  test("the category marker does not jump when the rail expands", () => {
    expect.hasAssertions();

    const label = requireMatch(styles, /\.sidebar-group-label\s*\{([^}]*)\}/);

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

    const moves = requireMatch(styles, /\.sidebar-row-moves\s*\{([^}]*)\}/);

    expect(moves).not.toBeNull();
    expect(moves[1]).toMatch(/display:\s*inline-flex/);
    expect(moves[1]).toMatch(/visibility:\s*hidden/);
    expect(styles).toMatch(
      /\.sidebar-row:is\(:hover, :focus-within\) \.sidebar-row-moves\s*\{[^}]*visibility:\s*visible/,
    );

    // WCAG 2.2 target size: both one-step buttons are 24x24.
    {
      const button = requireMatch(
        styles,
        /\.sidebar-move-button\s*\{([^}]*)\}/,
      );

      expect(button).not.toBeNull();
      expect(button[1]).toMatch(/width:\s*24px/);
      expect(button[1]).toMatch(/height:\s*24px/);
    }
  });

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
    const label = requireMatch(styles, /\.sidebar-link-label\s*\{([^}]*)\}/);

    expect(label).not.toBeNull();
    expect(label[1]).toMatch(/min-width:\s*0/);
    expect(label[1]).toMatch(/overflow:\s*hidden/);
    expect(label[1]).toMatch(/text-overflow:\s*ellipsis/);

    // The flex chain into the label must be allowed to shrink.
    {
      const row = requireMatch(styles, /\.sidebar-row\s*\{([^}]*)\}/);

      expect(row).not.toBeNull();
      expect(row[1]).toMatch(/min-width:\s*0/);
    }
  });

  test("long names never widen the expanded rail", () => {
    expect.hasAssertions();

    // The overlay rail is fixed at 288px: a long name ellipsises inside its
    // Row rather than widening the overlay over the table.
    const expanded = requireMatch(
      styles,
      /\.sidebar-dock:hover:not\(\.sidebar-dock--pinned\) \.sidebar,\s*\n?\s*\.sidebar-dock:has\(:focus-visible\):not\(\.sidebar-dock--pinned\) \.sidebar\s*\{([^}]*)\}/,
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

    const row = requireMatch(styles, /\.sidebar-row\s*\{([^}]*)\}/);

    expect(row).not.toBeNull();
    expect(row[1]).toMatch(/cursor:\s*grab/);
  });

  test("row wrappers span the links block like the links do", () => {
    expect.hasAssertions();

    // The links block keeps the collapsed rail's `align-items: center`.
    // Plain links are immune via their own `width: 100%`; the row wrapper
    // Needs the same, or it shrink-wraps and centres itself instead of
    // Lining up with the links.
    const row = requireMatch(styles, /\.sidebar-row\s*\{([^}]*)\}/);

    expect(row).not.toBeNull();
    expect(row[1]).toMatch(/width:\s*100%/);
  });

  test("the rail width transition carries no interpolate-size hint", () => {
    expect.hasAssertions();

    // Both ends of the transition are pixel lengths now, so WebKit animates
    // The rail like every other WebView. `interpolate-size` is a Chromium-only
    // Crutch for keyword widths and must not come back.
    const sidebar = requireMatch(styles, /\.sidebar\s*\{([^}]*)\}/);

    expect(sidebar).not.toBeNull();
    expect(sidebar[1]).toMatch(/transition:[\s\S]*?width 0\.18s/);
    expect(sidebar[1]).not.toMatch(/interpolate-size\s*:/);
  });

  test("the expanding labels fade and slide in", () => {
    expect.hasAssertions();
    // The rail's width is fixed, so the labels carry the expand motion.
    expect(styles).toMatch(/@keyframes\s+sidebar-label-in/);

    const expandedLabels = requireMatch(
      styles,
      /\.sidebar-dock:hover \.sidebar-link-label,[\s\S]*?\{([^}]*)\}/,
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
      styles,
      /\.sidebar-dock\.sidebar-dock--open:not\(\.sidebar-dock--pinned\) \.sidebar\s*\{([^}]*)\}/,
    );

    expect(open).not.toBeNull();
    expect(open[1]).toMatch(/width:\s*var\(--sidebar-expanded-width\)/);
  });

  test("the keyboard-open class shows the labels with the entrance", () => {
    expect.hasAssertions();

    const labels = requireMatch(
      styles,
      /\.sidebar-dock\.sidebar-dock--open \.sidebar-link-label,[\s\S]*?\{([^}]*)\}/,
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
      styles,
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/\.sidebar[\s,{]/);
    expect(block[1]).toMatch(/transition:\s*none/);
  });

  test("the reduced-motion block drops the pinned label entrance too", () => {
    expect.hasAssertions();

    const block = requireMatch(
      styles,
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/sidebar-dock--pinned \.sidebar-link-label/);
  });

  // Collapsed, every collection and showcase row carries a second line of
  // Identity under its shared glyph: the note count in tabular figures, or
  // The name's initials. The expanding rail swaps it for the readable name.
  test("the collapsed identity mark uses tabular figures and yields to the name", () => {
    expect.hasAssertions();

    const mark = requireMatch(styles, /\.sidebar-link-mark\s*\{([^}]*)\}/);

    expect(mark).not.toBeNull();
    expect(mark[1]).toMatch(/font-variant-numeric:\s*tabular-nums/);

    {
      const collapsed = requireMatch(
        styles,
        /\.sidebar-dock \.sidebar-link-mark\s*\{([^}]*)\}/,
      );

      expect(collapsed).not.toBeNull();
      expect(collapsed[1]).toMatch(/display:\s*block/);
    }

    {
      const expanded = requireMatch(
        styles,
        /\.sidebar-dock:hover \.sidebar-link-mark,[\s\S]*?\{([^}]*)\}/,
      );

      expect(expanded).not.toBeNull();
      expect(expanded[1]).toMatch(/display:\s*none/);
    }

    expect(styles).toMatch(
      /\.sidebar-dock.sidebar-dock--open \.sidebar-link-mark/,
    );
  });

  // The mark overlays the glyph instead of sharing its column, so the rail's
  // Rows keep one height and never jump as hover or focus swaps the mark for
  // The name.
  test("the collapsed mark overlays the glyph instead of growing the row", () => {
    expect.hasAssertions();

    const mark = requireMatch(styles, /\.sidebar-link-mark\s*\{([^}]*)\}/);

    expect(mark).not.toBeNull();
    expect(mark[1]).toMatch(/position:\s*absolute/);

    {
      const link = requireMatch(
        styles,
        /\.sidebar-dock \.sidebar-link\s*\{([^}]*)\}/,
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
      styles,
      /\.sidebar-dock--pinned \.sidebar-link-label,[\s\S]*?\{([^}]*)\}/,
    );

    expect(labels).not.toBeNull();
    expect(labels[0]).toMatch(/\.sidebar-group-name/);
    expect(labels[1]).toMatch(/display:\s*block/);
    expect(styles).toMatch(
      /\.sidebar-dock--pinned \.sidebar-pin\s*\{[^}]*display:\s*inline-flex/,
    );
  });

  test("the pin toggle appears with the labels, never on the bare rail", () => {
    expect.hasAssertions();

    const pin = requireMatch(styles, /\.sidebar-pin\s*\{([^}]*)\}/);

    expect(pin).not.toBeNull();
    expect(pin[1]).toMatch(/display:\s*none/);
    expect(styles).toMatch(/\.sidebar-dock:hover \.sidebar-pin/);
    expect(styles).toMatch(/\.sidebar-dock\.sidebar-dock--open \.sidebar-pin/);
  });

  // The app follows the window with no breakpoint-specific shell layout: a
  // Narrow window shrinks the main area and the rail, and there is no
  // Narrow-screen drawer to conflict with the "b" rail shortcut. The Note
  // Editor's form grids do stack at a narrow width (see the note editor
  // Suite); no width-based query may reach the shell.
  test("width-based queries never reshape the shell", () => {
    expect.hasAssertions();

    const headers = requireMatch(styles, /@media[^{]*\bwidth\b[^{]*\{/g);

    // The Note editor's one query exists; the shell stays out of all of them.
    expect(headers.length).toBeGreaterThan(0);

    for (const header of headers) {
      const block = atRule(styles, header);

      expect(block).not.toBeNull();
      expect(block).not.toMatch(/\.sidebar|drawer|app-shell|\.app-main|#root/);
    }
  });

  test("has no drawer, hamburger, or backdrop selectors", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(/drawer-open/);
    expect(styles).not.toMatch(/\.sidebar-hamburger/);
    expect(styles).not.toMatch(/\.sidebar-backdrop/);
  });
});

describe("app viewport width", () => {
  // The app follows the window instead of holding a desktop-sized floor. On a
  // Narrow browser window the main area shrinks and the Table screen's own
  // Horizontal scroller reaches every column; the Tauri shell keeps its
  // Minimum window width, so this only changes the web build.
  test("the body does not hold a fixed-width floor", () => {
    expect.hasAssertions();

    const body = requireMatch(styles, /body\s*\{([^}]*)\}/);

    expect(body).not.toBeNull();
    expect(body[1]).not.toMatch(/min-width:\s*\d+px/);
  });

  test("the body still crops the page scrollbar", () => {
    expect.hasAssertions();

    const body = requireMatch(styles, /body\s*\{([^}]*)\}/);

    expect(body).not.toBeNull();
    expect(body[1]).toMatch(/overflow:\s*hidden/);
    expect(body[1]).not.toMatch(/overflow-x:\s*auto/);
  });

  test("the app shell follows the viewport width", () => {
    expect.hasAssertions();

    const shell = requireMatch(styles, /\.app-shell\s*\{([^}]*)\}/);

    expect(shell).not.toBeNull();
    expect(shell[1]).toMatch(/width:\s*100%/);
    expect(shell[1]).not.toMatch(/min-width:\s*\d+px/);
  });
});

describe("slideshow overlay styles", () => {
  const roomPalette = function roomPalette() {
    return requireMatch(
      styles,
      /\.slideshow-screen--overlay,\s*\n\.image-popover-overlay\s*\{([^}]*)\}/,
    );
  };

  // The slideshow floats over the app like the image preview: a full-viewport
  // Scrim with the slideshow panel on top, so the sidebar stays visible and
  // Hoverable behind it instead of being covered by an opaque panel.
  test("scrims the viewport with the image-preview tint", () => {
    expect.hasAssertions();

    const overlay = requireMatch(
      styles,
      /\.slideshow-screen--overlay\s*\{([^}]*)\}/,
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
      styles,
      /\.slideshow-screen--overlay \.slideshow-panel\s*\{([^}]*)\}/,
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

    const panel = requireMatch(
      styles,
      /\.slideshow-screen--overlay \.slideshow-panel\s*\{([^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).toMatch(/height:\s*calc\(100dvh - 32px\)/);
    expect(panel[1]).toMatch(/display:\s*flex/);
    expect(panel[1]).toMatch(/overflow:\s*hidden/);

    {
      const card = requireMatch(
        styles,
        /\.slideshow-screen--overlay \.slide-card\s*\{([^}]*)\}/,
      );

      expect(card).not.toBeNull();
      expect(card[1]).toMatch(/overflow-y:\s*auto/);
    }

    {
      const wide = atRule(styles, "@media (min-width: 1101px)");

      expect(wide).not.toBeNull();
      expect(wide).toMatch(
        /\.slideshow-screen--overlay \.slide-card\s*\{[^}]*overflow:\s*hidden/,
      );
      expect(wide).toMatch(/grid-auto-rows:\s*minmax\(0,\s*1fr\)/);
      expect(wide).toMatch(/position:\s*absolute/);
      expect(wide).toMatch(/object-fit:\s*contain/);
    }
  });

  // The slideshow is fluid: it has no floor, so a 1024px window keeps the
  // Page and both turns reachable instead of scrolling the overlay sideways.
  test("the slideshow panel is fluid instead of holding a floor", () => {
    expect.hasAssertions();

    const panel = requireMatch(
      styles,
      /\.slideshow-screen--overlay \.slideshow-panel\s*\{([^}]*)\}/,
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
      styles,
      /@media \(max-width: 1100px\)\s*\{([\s\S]*?)\n\}/,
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

    const topbar = requireMatch(styles, /\.slideshow-topbar\s*\{([^}]*)\}/);

    expect(topbar).not.toBeNull();
    expect(topbar[1]).toMatch(/flex-wrap:\s*wrap/);

    {
      const actions = requireMatch(
        styles,
        /\.slideshow-topbar-actions\s*\{([^}]*)\}/,
      );

      expect(actions).not.toBeNull();
      expect(actions[1]).toMatch(/flex-wrap:\s*wrap/);
    }
  });

  // Both turns stay reachable at a short window: the foot sticks to the room.
  test("the neighbour turns stay pinned to the room", () => {
    expect.hasAssertions();

    const foot = requireMatch(styles, /\.slideshow-foot\s*\{([^}]*)\}/);

    expect(foot).not.toBeNull();
    expect(foot[1]).toMatch(/position:\s*sticky/);
    expect(foot[1]).toMatch(/bottom:\s*0/);
  });

  // Spacing follows the documented 4px base with 8/12/16/24/32 as the working
  // Steps, so the catalogue page's new rules must not introduce their own
  // 1/2/5/10/20px rhythm.
  test("the catalogue page's spacing snaps to the documented steps", () => {
    expect.hasAssertions();

    const progress = requireMatch(styles, /\.slideshow-progress\s*\{([^}]*)\}/);

    expect(progress).not.toBeNull();
    expect(progress[1]).toMatch(/gap:\s*4px/);

    {
      const turnText = requireMatch(
        styles,
        /\.slideshow-turn-text\s*\{([^}]*)\}/,
      );

      expect(turnText).not.toBeNull();
      expect(turnText[1]).toMatch(/gap:\s*4px/);
    }

    {
      const foot = requireMatch(styles, /\.slideshow-foot\s*\{([^}]*)\}/);

      expect(foot).not.toBeNull();
      expect(foot[1]).toMatch(/margin-top:\s*24px/);
    }

    {
      const chip = requireMatch(
        styles,
        /\.slideshow-filter-chip\s*\{([^}]*)\}/,
      );

      expect(chip).not.toBeNull();
      expect(chip[1]).toMatch(/padding:\s*4px 12px/);
    }
  });

  // The turn's direction reads as the presentation room label — 600 weight at
  // 0.68rem with 0.12em tracking — instead of an invented third label step.
  test("the turn direction wears the presentation room label", () => {
    expect.hasAssertions();

    const direction = requireMatch(
      styles,
      /\.slideshow-turn-direction\s*\{([^}]*)\}/,
    );

    expect(direction).not.toBeNull();
    expect(direction[1]).toMatch(/font-size:\s*0\.68rem/);
    expect(direction[1]).toMatch(/font-weight:\s*600/);
    expect(direction[1]).toMatch(/letter-spacing:\s*0\.12em/);
  });

  test("the edit-note overlay keeps its own vertical scroll", () => {
    expect.hasAssertions();

    const overlay = requireMatch(styles, /\.edit-note-overlay\s*\{([^}]*)\}/);

    expect(overlay).not.toBeNull();
    expect(overlay[1]).toMatch(/overflow:\s*auto/);
    expect(overlay[1]).not.toMatch(/overflow-y/);
  });

  test("the edit-note frame is fluid instead of holding a floor", () => {
    expect.hasAssertions();

    const frame = requireMatch(
      styles,
      /\.edit-note-overlay-frame\s*\{([^}]*)\}/,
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
      styles,
      /\.edit-note-overlay-content\s*\{([^}]*)\}/,
    );

    expect(content).not.toBeNull();
    expect(content[1]).toMatch(
      /width:\s*min\(100%,\s*var\(--note-editor-width\)\)/,
    );
  });

  test("the note editor's routed screen matches the overlay width", () => {
    expect.hasAssertions();

    const screen = requireMatch(styles, /\.note-editor-screen\s*\{([^}]*)\}/);

    expect(screen).not.toBeNull();
    expect(screen[1]).toMatch(/width:\s*auto/);
    expect(screen[1]).toMatch(/margin:\s*0\s+-24px/);

    {
      const panel = requireMatch(
        styles,
        /\.note-editor-screen > \.panel\s*\{([^}]*)\}/,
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

    const screen = requireMatch(styles, /\.note-editor-screen\s*\{([^}]*)\}/);

    expect(screen).not.toBeNull();
    expect(screen[1]).toMatch(/overflow-y:\s*auto/);
    expect(screen[1]).toMatch(/padding:\s*0 24px 28px/);

    {
      const panel = requireMatch(
        styles,
        /\.note-editor-screen > \.panel\s*\{([^}]*)\}/,
      );

      expect(panel).not.toBeNull();
      expect(panel[1]).toMatch(/overflow:\s*visible/);
      expect(panel[1]).toMatch(/flex:\s*0 0 auto/);
    }
  });

  test("the note editor's action row wraps and Delete stands apart", () => {
    expect.hasAssertions();

    const actions = requireMatch(
      styles,
      /\.note-editor-heading > \.inline-actions\s*\{([^}]*)\}/,
    );

    expect(actions).not.toBeNull();
    expect(actions[1]).toMatch(/flex-wrap:\s*wrap/);

    {
      const dangerZone = requireMatch(
        styles,
        /\.note-editor-danger-zone\s*\{([^}]*)\}/,
      );

      expect(dangerZone).not.toBeNull();
      expect(dangerZone[1]).toMatch(/border-top:/);
    }
  });

  test("the note editor's title takes the Display voice", () => {
    expect.hasAssertions();

    const title = requireMatch(
      styles,
      /\.collection-title-row h1,\s*\n\.note-editor-title h1\s*\{([^}]*)\}/,
    );

    expect(title).not.toBeNull();
    expect(title[1]).toMatch(/font-size:\s*1\.3125rem/);
    expect(title[1]).toMatch(/font-weight:\s*800/);
    expect(title[1]).toMatch(/letter-spacing:\s*-0\.01em/);
    expect(title[1]).toMatch(/text-transform:\s*uppercase/);

    {
      const caption = requireMatch(styles, /\.note-editor-title\s*\{([^}]*)\}/);

      expect(caption).not.toBeNull();
      expect(caption[1]).toMatch(/display:\s*grid/);
    }
  });

  test("the note editor's fields grow with the wider panel", () => {
    expect.hasAssertions();

    const fields = requireMatch(
      styles,
      /#edit-note-form \.field-block > input,\s*#edit-note-form \.url-field-row > input\s*\{([^}]*)\}/,
    );

    expect(fields).not.toBeNull();
    expect(fields[1]).toMatch(/min-height:\s*44px/);
    expect(fields[1]).toMatch(/font-size:\s*0\.95rem/);
  });

  test("the note editor's textarea keeps its taller floor", () => {
    expect.hasAssertions();

    const textarea = requireMatch(
      styles,
      /#edit-note-form \.field-block > textarea\s*\{([^}]*)\}/,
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
      /\.scrape-conflict-overlay-(frame|content)\s*\{/,
    );
  });

  test("the note editor's grids stay two columns above the breakpoint", () => {
    expect.hasAssertions();

    for (const selector of ["form-grid", "image-slot-grid"]) {
      const grid = requireMatch(
        styles,
        new RegExp(`^\\.${selector}\\s*\\{([^}]*)\\}`, "m"),
      );

      expect(grid).not.toBeNull();
      expect(grid[1]).toMatch(
        /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
      );
    }
  });

  test("a narrow window stacks the note editor's grids and actions", () => {
    expect.hasAssertions();

    const narrow = atRule(styles, "@media (max-width: 900px)");

    expect(narrow).not.toBeNull();
    expect(narrow).toContain("#edit-note-form");
    expect(narrow).toContain(".image-slot-grid");
    expect(narrow).toContain(".scrape-conflict-values");
    expect(narrow).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    expect(narrow).toMatch(
      /\.scrape-conflict-panel \.inline-actions\s*\{[^}]*flex-wrap:\s*wrap/,
    );
  });

  test("the image popover scrolls instead of squeezing", () => {
    expect.hasAssertions();

    const overlay = requireMatch(
      styles,
      /\.image-popover-overlay\s*\{([^}]*)\}/,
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
      styles,
      /\.image-popover-image-wrap--zoomed\s*\{([^}]*)\}/,
    );

    expect(well).not.toBeNull();
    expect(well[1]).toMatch(/overflow:\s*hidden/);
    // The well takes its height from the component's fit measurement, so no
    // Rule may size it and collapse the row to the arrows.
    expect(well[1]).not.toMatch(/height:/);

    // The lifted plate is placed and sized from state, so no rule can re-lift
    // It after React has returned to Fit.
    expect(styles).not.toMatch(/\.image-popover-image-wrap--zoomed img\s*\{/);
  });

  test("the image popover content fits a narrow window", () => {
    expect.hasAssertions();

    const content = requireMatch(
      styles,
      /\.image-popover-content\s*\{([^}]*)\}/,
    );

    expect(content).not.toBeNull();
    // Fluid up to 1400px, but never wider than the overlay's padding box, so
    // A 1024px window fits without a horizontal scroll.
    expect(content[1]).toMatch(/width:\s*min\(1400px,\s*96vw\)/);
    expect(content[1]).toMatch(/max-width:\s*100%/);
    expect(content[1]).toMatch(/margin:\s*auto/);
    expect(content[1]).not.toMatch(/min-width:/);

    {
      const topbar = requireMatch(
        styles,
        /\.image-popover-topbar\s*\{([^}]*)\}/,
      );

      expect(topbar).not.toBeNull();
      expect(topbar[1]).toMatch(/flex-wrap:\s*wrap/);
    }
  });

  test("the image popover zoom is one 36px scale instrument", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.image-popover-zoom\s*\{[^}]*height:\s*36px/);

    // The known scales are one segmented block, split by a hairline, and the
    // Ladder stepper sits beside it. The split is an internal divider, so it
    // Takes the 0.1-alpha token rather than the 0.18 structural border.
    const segments = requireMatch(
      styles,
      /\.image-popover-zoom-segments\s*\{([^}]*)\}/,
    );

    expect(segments).not.toBeNull();
    expect(segments[1]).toMatch(
      /border-right:\s*1px solid var\(--border-soft\)/,
    );
  });

  test("the image popover side toggle holds its pressed state", () => {
    expect.hasAssertions();

    const sides = requireMatch(
      styles,
      /\.image-popover-sides,[^{]*\{([^}]*)\}/,
    );

    expect(sides).not.toBeNull();
    expect(sides[1]).toMatch(/border-radius:\s*var\(--radius-control\)/);

    {
      const pressed = requireMatch(
        styles,
        /\.image-popover-side-button\[aria-pressed="true"\][^{]*\{([^}]*)\}/,
      );

      expect(pressed).not.toBeNull();
      expect(pressed[1]).toMatch(/background:\s*var\(--accent-soft\)/);
      expect(pressed[1]).toMatch(/color:\s*var\(--accent-strong\)/);
    }

    // A side with no image dims rather than disappearing.
    {
      const missing = requireMatch(
        styles,
        /\.image-popover-side-button\[aria-disabled="true"\][^{]*\{([^}]*)\}/,
      );

      expect(missing).not.toBeNull();
      expect(missing[1]).toMatch(/opacity:\s*0\.45/);
    }
  });

  test("the image popover empty state is a smaller frame", () => {
    expect.hasAssertions();

    const empty = requireMatch(
      styles,
      /\.image-popover-empty-state\s*\{([^}]*)\}/,
    );

    expect(empty).not.toBeNull();
    expect(empty[1]).toMatch(/width:\s*min\(420px,\s*100%\)/);
    expect(empty[1]).toMatch(/min-height:\s*min\(30vh,\s*280px\)/);

    {
      const file = requireMatch(
        styles,
        /\.image-popover-empty-file\s*\{([^}]*)\}/,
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
      styles,
      /\.image-popover-content\s*\{([^}]*)\}/,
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

    expect(palette).not.toBeNull();
    expect(palette[1]).toMatch(/--on-dark-bg:\s*var\(--surface-3\)/);
    expect(palette[1]).toMatch(
      /--on-dark-bg-translucent:\s*var\(--surface-3\)/,
    );
    expect(palette[1]).toMatch(/--on-dark-surface:\s*var\(--surface\)/);
    expect(palette[1]).toMatch(/--on-dark-text:\s*var\(--text\)/);
    expect(palette[1]).toMatch(/--on-dark-muted:\s*var\(--text-muted\)/);
    expect(palette[1]).toMatch(/--on-dark-label:\s*var\(--text-muted\)/);
    expect(palette[1]).toMatch(/--on-dark-border:\s*var\(--border\)/);
    expect(palette[1]).toMatch(
      /--on-dark-border-strong:\s*var\(--border-control\)/,
    );
    expect(palette[1]).toMatch(/--on-dark-link:\s*var\(--accent-strong\)/);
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

    const selection = requireMatch(
      styles,
      /\.slideshow-screen--overlay ::selection,\s*\n\.image-popover-overlay ::selection\s*\{([^}]*)\}/,
    );

    expect(selection).not.toBeNull();
    expect(selection[1]).toMatch(/background:\s*var\(--accent-wash-strong\)/);
    expect(selection[1]).toMatch(/color:\s*var\(--text\)/);

    {
      const caret = requireMatch(
        styles,
        /\.slideshow-screen--overlay input,\s*\n\.image-popover-overlay input\s*\{([^}]*)\}/,
      );

      expect(caret).not.toBeNull();
      expect(caret[1]).toMatch(/caret-color:\s*var\(--accent\)/);
    }

    {
      const scrollbar = requireMatch(
        styles,
        /\.slideshow-screen--overlay,\s*\n\.image-popover-overlay\s*\{\s*scrollbar-width:\s*thin;\s*\n\s*scrollbar-color:([^}]*)\}/,
      );

      expect(scrollbar).not.toBeNull();
      expect(scrollbar[1]).toMatch(
        /var\(--on-dark-border-strong\)\s*transparent/,
      );
    }
  });

  // The curated grade keeps the Table's catalogue bands in the room, so a 66
  // Reads as uncirculated in both surfaces. The tints are the same semantic
  // Pair, not a new room hue.
  test("the slideshow grade wears the Table's catalogue bands", () => {
    expect.hasAssertions();

    const base = requireMatch(styles, /\.slide-grade\s*\{([^}]*)\}/);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/border-radius:\s*var\(--radius-pill\)/);
    expect(base[1]).toMatch(/font-variant-numeric:\s*tabular-nums/);

    {
      const unc = requireMatch(styles, /\.slide-grade--unc\s*\{([^}]*)\}/);

      expect(unc).not.toBeNull();
      expect(unc[1]).toMatch(/color:\s*var\(--success\)/);
      expect(unc[1]).toMatch(/background:\s*var\(--success-bg\)/);
    }

    {
      const choice = requireMatch(
        styles,
        /\.slide-grade--choice\s*\{([^}]*)\}/,
      );

      expect(choice).not.toBeNull();
      expect(choice[1]).toMatch(/color:\s*var\(--warning\)/);
      expect(choice[1]).toMatch(/background:\s*var\(--warning-bg\)/);
    }

    {
      const circulated = requireMatch(
        styles,
        /\.slide-grade--circulated\s*\{([^}]*)\}/,
      );

      expect(circulated).not.toBeNull();
      expect(circulated[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
    }
  });

  // On paper a tag is just a tag: the slideshow takes the ordinary Ochre
  // Family instead of a dark-room wash.
  test("the slideshow tags wear the ordinary tag family", () => {
    expect.hasAssertions();

    const tag = requireMatch(styles, /\.slideshow-screen \.tag\s*\{([^}]*)\}/);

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
      [/\.counter-pill\s*\{([^}]*)\}/, /background:\s*var\(--surface\)/],
      [/\.note-counter-label\s*\{([^}]*)\}/, /color:\s*var\(--text-muted\)/],
      [/\.arrow-button\s*\{([^}]*)\}/, /background:\s*var\(--surface\)/],
      [
        /\.slide-thumb-btn\s*\{([^}]*background:[^}]*)\}/,
        /background:\s*var\(--on-dark-plate\)/,
      ],
      [
        /\.slide-thumb-placeholder\s*\{([^}]*)\}/,
        /background:\s*var\(--on-dark-wash\)/,
      ],
      [
        /\.image-popover-empty-state\s*\{([^}]*)\}/,
        /background:\s*var\(--on-dark-wash\)/,
      ],
      [
        /\.scraped-details-panel\s*\{([^}]*)\}/,
        /background:\s*var\(--on-dark-inset\)/,
      ],
    ];

    for (const [pattern, assertion] of rules) {
      const rule = requireMatch(styles, pattern);

      expect(rule, String(pattern)).not.toBeNull();
      expect(rule[1], String(pattern)).toMatch(assertion);
    }
  });

  test("the overlay hover states use the red action wash", () => {
    expect.hasAssertions();

    const rules = [
      [
        /\.arrow-button:hover:not\(:disabled\)\s*\{([^}]*)\}/,
        /background:\s*var\(--accent-soft\)/,
      ],
      [
        /\.slide-thumb-btn:hover\s*\{\s*(background:[^}]*)\}/,
        /background:\s*var\(--accent-soft\)/,
      ],
      [
        /\.image-popover-zoom-button:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{([^}]*)\}/,
        /background:\s*var\(--accent-soft\)/,
      ],
    ];

    for (const [pattern, assertion] of rules) {
      const rule = requireMatch(styles, pattern);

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
    expect(styles.slice(start, end)).not.toMatch(/rgba\(\s*255,\s*255,\s*255/);
  });

  test("the slideshow panel keeps its deep floating shadow tokens", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /--shadow-room:\s*0 30px 80px rgba\(0,\s*0,\s*0,\s*0\.36\)/,
    );

    const panel = requireMatch(
      styles,
      /\.slideshow-screen--overlay \.slideshow-panel\s*\{([^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).toMatch(/box-shadow:\s*var\(--shadow-room\)/);

    {
      const content = requireMatch(
        styles,
        /\.image-popover-content\s*\{([^}]*)\}/,
      );

      expect(content).not.toBeNull();
      expect(content[1]).toMatch(/box-shadow:\s*var\(--shadow-room-content\)/);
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

    const global = requireMatch(styles, /:focus-visible\s*\{([^}]*)\}/);

    expect(global).not.toBeNull();
    expect(global[1]).toMatch(/outline:\s*2px solid var\(--accent\)/);
  });

  test("the counter keeps a visible focus ring inside the overlays", () => {
    expect.hasAssertions();

    // The shared counter zeroes the browser outline on :focus, so the overlays
    // Must put a ring back on the field where typing lands.
    const ring = requireMatch(
      styles,
      /\.slideshow-screen--overlay \.note-counter-input:focus-visible,\s*\n\.image-popover-overlay \.note-counter-input:focus-visible\s*\{([^}]*)\}/,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/outline:\s*2px solid var\(--accent\)/);
  });

  // The shortcut bubble keeps its own dark ground; its label must stay white
  // Rather than inheriting the app's ink.
  test("the shortcut bubble stays white inside the light overlays", () => {
    expect.hasAssertions();

    const bubble = requireMatch(
      styles,
      /\.slideshow-screen--overlay \[data-shortcut\]::after,\s*\n\.image-popover-overlay \[data-shortcut\]::after\s*\{([^}]*)\}/,
    );

    expect(bubble).not.toBeNull();
    expect(bubble[1]).toMatch(/color:\s*#ffffff/);
  });

  // The prototype's catalogue-page details are part of the look: a large
  // Uppercase title, muted issue and notes, and rules around the data grid.
  test("the slideshow metadata keeps the prototype hierarchy", () => {
    expect.hasAssertions();

    const title = requireMatch(styles, /\.slide-meta h1\s*\{([^}]*)\}/);

    expect(title).not.toBeNull();
    expect(title[1]).toMatch(/font-size:\s*2\.1rem/);
    expect(title[1]).toMatch(/line-height:\s*1\.12/);

    {
      const issue = requireMatch(styles, /\.slide-issue\s*\{([^}]*)\}/);

      expect(issue).not.toBeNull();
      expect(issue[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
      expect(issue[1]).toMatch(/font-size:\s*0\.94rem/);
    }

    {
      const notes = requireMatch(styles, /\.slide-notes\s*\{([^}]*)\}/);

      expect(notes).not.toBeNull();
      expect(notes[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
      expect(notes[1]).toMatch(/max-width:\s*68ch/);
    }
  });

  test("the detail grid is framed by room hairlines", () => {
    expect.hasAssertions();

    const grid = requireMatch(styles, /\.detail-grid\s*\{([^}]*)\}/);

    expect(grid).not.toBeNull();
    expect(grid[1]).toMatch(/border-top:\s*1px solid var\(--on-dark-border\)/);
    expect(grid[1]).toMatch(
      /border-bottom:\s*1px solid var\(--on-dark-border\)/,
    );
    expect(grid[1]).toMatch(/padding:\s*14px 0/);
    expect(grid[1]).toMatch(/gap:\s*9px 16px/);

    {
      const strong = requireMatch(styles, /\.detail-grid strong\s*\{([^}]*)\}/);

      expect(strong).not.toBeNull();
      expect(strong[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
      expect(strong[1]).toMatch(/font-weight:\s*600/);
    }
  });

  test("the scraped details keep their muted and ink hierarchy", () => {
    expect.hasAssertions();

    const copy = requireMatch(styles, /\.scraped-details-grid p\s*\{([^}]*)\}/);

    expect(copy).not.toBeNull();
    expect(copy[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
    expect(copy[1]).toMatch(/font-size:\s*0\.86rem/);

    {
      const strong = requireMatch(
        styles,
        /\.scraped-details-grid strong\s*\{([^}]*)\}/,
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

    const card = requireMatch(styles, /\.slide-card\s*\{([^}]*)\}/);

    expect(card).not.toBeNull();
    expect(card[1]).toMatch(
      /grid-template-columns:\s*minmax\(0,\s*3fr\)\s*minmax\(0,\s*2fr\)/,
    );

    {
      const plate = requireMatch(styles, /\.slide-thumb-btn img\s*\{([^}]*)\}/);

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
      styles,
      /\.slide-meta \.scraped-details-grid--curated\s*\{([^}]*)\}/,
    );

    expect(curated).not.toBeNull();
    expect(curated[1]).toMatch(/minmax\(140px,\s*1fr\)/);

    {
      const source = requireMatch(
        styles,
        /\.scraped-detail-source\s*\{([^}]*)\}/,
      );

      expect(source).not.toBeNull();
      expect(source[1]).toMatch(/white-space:\s*nowrap/);
      expect(source[1]).toMatch(/text-overflow:\s*ellipsis/);
    }
  });

  test("the slideshow tags keep the prototype chip type", () => {
    expect.hasAssertions();

    const tag = requireMatch(styles, /\.slideshow-screen \.tag\s*\{([^}]*)\}/);

    expect(tag).not.toBeNull();
    expect(tag[1]).toMatch(/padding:\s*3px 11px/);
    expect(tag[1]).toMatch(/font-size:\s*0\.78rem/);
    expect(tag[1]).toMatch(/letter-spacing:\s*0\.01em/);

    {
      const list = requireMatch(
        styles,
        /\.slideshow-screen \.tag-list\s*\{([^}]*)\}/,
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
      styles,
      /\.slideshow-screen \.eyebrow,\s*\n\.image-popover-content \.eyebrow\s*\{([^}]*)\}/,
    );

    expect(eyebrow).not.toBeNull();
    expect(eyebrow[1]).toMatch(/color:\s*var\(--on-dark-label\)/);

    {
      const label = requireMatch(styles, /\.slide-thumb-label\s*\{([^}]*)\}/);

      expect(label).not.toBeNull();
      expect(label[1]).toMatch(/color:\s*var\(--on-dark-label\)/);
    }
  });

  test("the slide label and popover meta keep the prototype type", () => {
    expect.hasAssertions();

    const label = requireMatch(styles, /\.slide-thumb-label\s*\{([^}]*)\}/);

    expect(label).not.toBeNull();
    expect(label[1]).toMatch(/font-size:\s*0\.68rem/);
    expect(label[1]).toMatch(/font-weight:\s*600/);
    expect(label[1]).toMatch(/letter-spacing:\s*0\.12em/);

    // The popover note is its headline, so it takes the uppercase Title voice
    // Rather than the panel-heading weight it wore as a caption.
    {
      const noteLabel = requireMatch(
        styles,
        /\.image-popover-note-label\s*\{([^}]*color:\s*var\(--on-dark-text\)[^}]*)\}/,
      );

      expect(noteLabel).not.toBeNull();
      expect(noteLabel[1]).toMatch(/font-size:\s*1\.2rem/);
      expect(noteLabel[1]).toMatch(/font-weight:\s*800/);
      expect(noteLabel[1]).toMatch(/letter-spacing:\s*-0\.01em/);
      expect(noteLabel[1]).toMatch(/text-transform:\s*uppercase/);
    }
  });

  // The topbar is the identity, not chrome: the popover's arrows must sit in
  // The stage's own centring instead of the note page's sticky offset. The
  // Shared arrow stays sticky, so only the popover is released.
  test("the popover arrows are not sticky, and the shared arrow still is", () => {
    expect.hasAssertions();

    const arrow = requireMatch(styles, /\.image-popover-arrow\s*\{([^}]*)\}/);

    expect(arrow).not.toBeNull();
    expect(arrow[1]).toMatch(/position:\s*static/);

    {
      const shared = requireMatch(styles, /\.arrow-button\s*\{([^}]*)\}/);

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
      styles,
      /\.slideshow-close,\n\.image-popover-close\s*\{([^}]*)\}/,
    );

    expect(close).not.toBeNull();
    expect(close[1]).toMatch(/background:\s*transparent/);
    expect(close[1]).toMatch(/border-color:\s*transparent/);
    expect(close[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);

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
      styles,
      /\.slide-thumb-btn:hover\s*\{([^}]*border-color:[^}]*)\}/,
    );

    expect(hover).not.toBeNull();
    expect(hover[1]).toMatch(/border-color:\s*var\(--accent\)/);
    expect(hover[1]).toMatch(/background:\s*var\(--accent-soft\)/);
  });

  test("the showcase panel scrolls vertically instead of cropping", () => {
    expect.hasAssertions();

    const panel = requireMatch(
      styles,
      /\.screen-stack\.showcase-screen > \.screen-body\s*\{([^}]*)\}/,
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

    const lock = requireMatch(styles, /body:has\(([^)]*)\)\s*\{([^}]*)\}/);

    expect(lock).not.toBeNull();
    expect(lock[1]).toMatch(/\.edit-note-overlay/);
    expect(lock[1]).toMatch(/\.slideshow-screen--overlay/);
    expect(lock[1]).toMatch(/\.image-popover-overlay/);
    expect(lock[2]).toMatch(/overflow-x:\s*clip/);
  });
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
      styles,
      /\.panel-heading-copy \.collection-eyebrow\s*\{([^}]*)\}/,
    );

    expect(eyebrow).not.toBeNull();
    expect(eyebrow[1]).toMatch(/font-size:\s*0\.6875rem/);
    expect(eyebrow[1]).toMatch(/font-weight:\s*800/);
    expect(eyebrow[1]).toMatch(/letter-spacing:\s*0\.09em/);
    expect(eyebrow[1]).toMatch(/text-transform:\s*uppercase/);
    expect(eyebrow[1]).toMatch(/color:\s*var\(--text-faint\)/);
  });

  test("the collection title wears the uppercase display voice at 21px", () => {
    expect.hasAssertions();

    const title = requireMatch(
      styles,
      /\.collection-title-row h1[^{]*\{([^}]*)\}/,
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

    const form = requireMatch(
      styles,
      /\.panel-heading-copy \.collection-rename-form\s*\{([^}]*)\}/,
    );

    expect(form).not.toBeNull();
    // The form keeps the title's own 1.5em line box, so the heading — and the
    // Table under it — does not grow while a name is edited.
    expect(form[1]).toMatch(/height:\s*1\.5em/);
    expect(form[1]).toMatch(/font-size:\s*1\.3125rem/);

    {
      const field = requireMatch(
        styles,
        /\.panel-heading-copy \.collection-rename-form \.showcase-name-field\s*\{([^}]*)\}/,
      );

      expect(field).not.toBeNull();
      expect(field[1]).toMatch(/height:\s*100%/);
      expect(field[1]).toMatch(/margin-left:\s*-5px/);
      expect(field[1]).toMatch(/padding:\s*0\s+4px/);
      expect(field[1]).toMatch(/font-size:\s*inherit/);
      expect(field[1]).toMatch(/font-weight:\s*800/);
      expect(field[1]).toMatch(/letter-spacing:\s*-0\.01em/);
    }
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
      styles,
      /\.collection-screen,\s*\.collection-screen > \.screen-stack,\s*\.collection-screen \.screen-body,\s*\.showcase-screen,\s*\.showcase-screen \.screen-body\s*\{([^}]*)\}/,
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
      styles,
      /\.screen-stack\.showcase-screen > \.screen-body\s*\{([^}]*)\}/,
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
  const zIndex = function zIndex(selector: string): number {
    // Comments can sit between rules, so read the declarations from a copy
    // Without them; a grouped selector list still counts as one rule.
    const source = styles.replaceAll(/\/\*[\s\S]*?\*\//g, ""),
      rule = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
        ([, selectors]) =>
          selectors
            .split(",")
            .map((part) => part.trim())
            .includes(selector),
      );
    if (!rule) {
      throw new Error(`Expected a rule for ${selector}`);
    }

    return Number(/z-index:\s*(\d+)/.exec(rule[2])?.[1]);
  };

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

    const ring = requireMatch(
      styles,
      /^\.table-search--scoped:has\(\.table-search-input:focus-visible\)\s*\{([^}]*)\}/m,
    );

    expect(ring).not.toBeNull();

    {
      const outline = Number(/outline:\s*(\d+)px/.exec(ring[1])?.[1]),
        offset = Number(/outline-offset:\s*(\d+)px/.exec(ring[1])?.[1]);

      // Read every side of a box shorthand, so a padding-only token cannot
      // Hide a broken inline edge.
      let sides = function sides(block: string, property: string): number[] {
        const value = new RegExp(`${property}:\\s*([^;]+);`).exec(block)?.[1];

        if (value == undefined) {
          throw new Error(`Expected ${property} on the rule`);
        }

        {
          const [top, right = top, bottom = top, left = right] = value
            .trim()
            .split(/\s+/)
            .map((part) => Number(/-?\d+(?:\.\d+)?/.exec(part)?.[0]));

          return [top, right, bottom, left];
        }
      };

      for (const selector of [".showcase-picker-body", ".showcase-add-body"]) {
        const body = requireMatch(
          styles,
          new RegExp(
            // eslint-disable-next-line unicorn/prefer-string-raw -- literal replacement satisfies unicorn-js/no-unsafe-string-replacement
            `^${selector.replaceAll(".", "\\.")}\\s*\\{([^}]*)\\}`,
            "m",
          ),
        );

        expect(body, selector).not.toBeNull();
        expect(body[1], selector).toMatch(/overflow-y:\s*auto/);

        {
          const padding = sides(body[1], "padding"),
            margin = sides(body[1], "margin");
          for (const value of padding) {
            expect(value, `${selector} padding`).toBeGreaterThanOrEqual(
              outline + offset,
            );
          }

          // The negative margin cancels the padding, so nothing moves.
          expect(margin, `${selector} margin`).toEqual(
            padding.map((value) => -value),
          );
        }
      }
    }
  });
});

// One primary treatment for the whole app: the deep red at rest, one step
// Brighter on hover, one darker while pressed. Add note used to carry this
// Ramp in a bespoke class; folding it into `.button-primary` is what keeps
// Every other primary call site on the same red.
describe("primary buttons", () => {
  test("the deep red ramp defines rest, hover and pressed steps", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--accent-strong:\s*#b80000/);
    expect(styles).toMatch(/--accent-strong-hover:\s*#cc0000/);
    expect(styles).toMatch(/--accent-strong-active:\s*#990000/);

    const states = {
      "": "--accent-strong",
      ":active": "--accent-strong-active",
      ":hover": "--accent-strong-hover",
    };

    for (const [state, token] of Object.entries(states)) {
      const rule = requireMatch(
        styles,
        new RegExp(`^\\.button-primary${state}\\s*\\{([^}]*)\\}`, "m"),
      );

      expect(rule).not.toBeNull();

      {
        const body = rule[1];

        expect(body).toMatch(new RegExp(`background:\\s*var\\(${token}\\)`));
        expect(body).toMatch(new RegExp(`border-color:\\s*var\\(${token}\\)`));
        // No primary state may fall back to the brand red fill.
        expect(body).not.toMatch(/var\(--accent\)/);
        expect(body).not.toMatch(/#e60000/);
      }
    }
  });

  // Navigation moved with the app accent: the active edge is deep red too.
  test("an active nav link wears the app accent", () => {
    expect.hasAssertions();

    const navActive = requireMatch(
      styles,
      /^\.nav-link\.active\s*\{([^}]*)\}/m,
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

    const sidebarRules = [...styles.matchAll(/^\.sidebar[^{]*\{([^}]*)\}/gm)];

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

    const pending = requireMatch(
      styles,
      /\.sidebar-link--pending\s*\{([^}]*)\}/,
    );

    expect(pending).not.toBeNull();
    expect(pending[1]).toMatch(
      /outline:\s*1px dashed var\(--rail-control-border\)/,
    );
    expect(pending[1]).not.toMatch(/color:/);
    expect(styles).toMatch(
      /\.sidebar-link--pending:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--rail-accent\)/,
    );

    {
      const pendingLabel = requireMatch(
        styles,
        /\.sidebar-link--pending \.sidebar-link-label,[\s\S]*?\{([^}]*)\}/,
      );

      expect(pendingLabel).not.toBeNull();
      expect(pendingLabel[1]).toMatch(/font-style:\s*italic/);
      // The root disables synthesis and Inter ships roman only, so the pending
      // Rules must opt back in for the italic to render as a slant.
      expect(pendingLabel[1]).toMatch(/font-synthesis:\s*style/);
    }
  });

  // Add note is just another primary button now: no bespoke class survives in
  // The CSS or in the markup.
  test("Add note wears the shared primary class", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(/\.table-add-note/);

    const table = readFileSync(
        path.join(process.cwd(), "src", "components", "NotesTable.tsx"),
        "utf8",
      ),
      button = readFileSync(
        path.join(process.cwd(), "src", "components", "AddNoteButton.tsx"),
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
      styles,
      /\.image-popover-image-wrap--warming::after\s*\{([^}]*)\}/,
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
      styles,
      /\.image-popover-image-wrap img\s*\{([^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/filter:\s*drop-shadow\(/);
    expect(rule[1]).not.toMatch(/box-shadow:/);
  });

  // The popover's width queries share their breakpoints with earlier blocks,
  // So take the block that names the popover's stage rather than the first
  // (or last) block with that header.
  const popoverWidthRule = function popoverWidthRule(
      header: string,
    ): string | undefined {
      for (let from = 0; ; from += header.length) {
        from = styles.indexOf(header, from);

        if (from < 0) {
          return undefined;
        }

        const block = atRule(styles.slice(from), header);

        if (block?.includes(".image-popover-stage")) {
          return block;
        }
      }
    },
    // Both narrow queries carry a `.image-popover-arrow` block of their own and
    // Both must leave the zoomed room's height rules alone. Read them together so
    // The two width tests do not restate the same extraction and guard.
    narrowPopoverRules = function narrowPopoverRules(header: string): {
      arrow: string;
      narrow: string;
    } {
      const narrow = popoverWidthRule(header);

      if (narrow == undefined) {
        throw new Error(`Expected a popover width rule for ${header}`);
      }

      // The zoomed room keeps its own height rule: the width query must not
      // Reach in and reshape the stage rows.
      expect(narrow).not.toMatch(/image-popover-(content|image-wrap)--zoomed/);

      {
        const arrow = /\.image-popover-arrow\s*\{([^}]*)\}/.exec(narrow);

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

    const base = requireMatch(styles, /^\.image-popover-stage\s*\{([^}]*)\}/m);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/gap:\s*20px/);

    // Above the query the arrow has no size of its own: it keeps the shared
    // 56px round target. It does pin `position: static` so it does not inherit
    // The slideshow's sticky offset, but nothing may give it a box.
    {
      const arrowBase = requireMatch(
        styles,
        /^\.image-popover-arrow\s*\{([^}]*)\}/m,
      );

      expect(arrowBase).not.toBeNull();
      expect(arrowBase[1]).not.toMatch(/width:|height:/);
      expect(arrowBase[1]).toMatch(/position:\s*static/);
    }

    {
      const { arrow, narrow } = narrowPopoverRules("@media (max-width: 900px)");

      expect(narrow).toMatch(/\.image-popover-stage\s*\{[^}]*gap:\s*12px/);
      expect(arrow).toMatch(/width:\s*40px/);
      expect(arrow).toMatch(/height:\s*40px/);

      // The scrim's auto track grows to the panel's `96vw`, losing the right
      // Gutter (and running past the viewport below 600px); one definite
      // Column bounds it to the padding box so the panel stays centred.
      expect(narrow).toMatch(
        /\.image-popover-overlay\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
      );
    }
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

    expect(narrow).toMatch(
      /\.image-popover-arrow:first-of-type\s*\{[^}]*left:\s*8px/,
    );
    expect(narrow).toMatch(
      /\.image-popover-arrow:last-of-type\s*\{[^}]*right:\s*8px/,
    );
    expect(narrow).not.toMatch(
      /\.image-popover-image-wrap[^{]*\{[^}]*(width|max-width|padding|overflow):/,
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
      styles,
      /\.image-generate-toggle input\[type="checkbox"\]\s*\{([^}]*)\}/,
    );

    expect(checkbox).not.toBeNull();
    expect(checkbox[1]).toMatch(/min-height:\s*0/);
    expect(checkbox[1]).toMatch(/padding:\s*0/);
  });
});
