import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";

let { styles } = stylesSourceModule;

// `jsdom` cannot evaluate `prefers-reduced-motion`, so the note card's swap
// Motion is pinned here over the stylesheet source: the two faces cross-fade,
// And the reduced-motion block drops that transition (presentation spec §8).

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
  expectGroupingMetaStyles = function expectGroupingMetaStyles(
    meta: string,
  ): void {
    expect(meta).toMatch(/min-height:\s*34px/);
    expect(meta).toMatch(/padding:\s*2px 11px 6px/);
  };

describe("showcase empty-state styles", () => {
  test("the empty box is a dashed container with centered copy", () => {
    expect.hasAssertions();

    const box = requireMatch(
      styles,
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/border:\s*2px\s+dashed/);
    expect(box[1]).toMatch(/text-align:\s*center/);
  });

  test("the empty box stacks its copy and action in a column", () => {
    expect.hasAssertions();

    const box = requireMatch(
      styles,
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/display:\s*flex/);
    expect(box[1]).toMatch(/flex-direction:\s*column/);
  });

  test("the empty box middle-centers its copy and action", () => {
    expect.hasAssertions();

    const box = requireMatch(
      styles,
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/align-items:\s*center/);
    expect(box[1]).toMatch(/justify-content:\s*center/);
    expect(box[1]).toMatch(/gap:\s*\d/);
  });

  test("a filtered empty level is a quiet notice, not a dashed drop zone", () => {
    expect.hasAssertions();

    const quiet = requireMatch(
      styles,
      /\n\.showcase-empty-box--quiet\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(quiet).not.toBeNull();
    expect(quiet[1]).not.toMatch(/dashed/);
    expect(quiet[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
  });

  test("the add affordances are flat ghost surfaces, not dashed placeholders", () => {
    expect.hasAssertions();

    const ghost = requireMatch(
      styles,
      /\n\.showcase-ghost-add\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(ghost).not.toBeNull();
    expect(ghost[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
    expect(ghost[1]).toMatch(/background:\s*var\(--surface\)/);
    expect(ghost[1]).toMatch(/flex-direction:\s*column/);
    expect(ghost[1]).not.toMatch(/dashed/);
  });

  test("the ghost plus sits in a circle and fills red on hover", () => {
    expect.hasAssertions();

    const plus = requireMatch(
      styles,
      /\n\.showcase-ghost-add-plus\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(plus).not.toBeNull();
    expect(plus[1]).toMatch(/width:\s*34px/);
    expect(plus[1]).toMatch(/height:\s*34px/);
    expect(plus[1]).toMatch(/border-radius:\s*50%/);
    expect(styles).toMatch(
      /\.showcase-ghost-add:hover \.showcase-ghost-add-plus\s*\{[^}]*background:\s*var\(--accent-strong\)/,
    );
  });

  test("the root and empty-state variants read as one-line bars", () => {
    expect.hasAssertions();

    const bars = requireMatch(
      styles,
      /\.showcase-ghost-add--bar,\s*\n\.showcase-ghost-add--centered\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bars).not.toBeNull();
    expect(bars[1]).toMatch(/flex-direction:\s*row/);
    expect(bars[1]).toMatch(/min-height:\s*56px/);
    expect(bars[1]).toMatch(/text-align:\s*left/);
  });

  test("the centered ghost bar matches the empty-state button width", () => {
    expect.hasAssertions();

    const centered = [
      ...styles.matchAll(
        /\n\.showcase-ghost-add--centered\s*\{(?<declarations>[^}]*)\}/g,
      ),
    ].at(-1);

    if (!centered) {
      throw new Error("Expected a centered ghost bar rule");
    }

    expect(centered[1]).toMatch(/max-width:\s*320px/);
    expect(centered[1]).toMatch(/margin:\s*0\s+auto/);
    expect(centered[1]).toMatch(/justify-content:\s*center/);
    expect(centered[1]).toMatch(/text-align:\s*center/);
  });
});

describe("showcase note/grouping card heights", () => {
  describe("the folio header takes the catalog card's top-line metrics", () => {
    test("the folio header takes the catalog card's height and rule", () => {
      expect.hasAssertions();

      const head = requireMatch(
        styles,
        /\n\.showcase-grouping-head\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(head).not.toBeNull();
      expect(head[1]).toMatch(/height:\s*34px/);
      expect(head[1]).toMatch(
        /border-bottom:\s*1px solid var\(--border-soft\)/,
      );
    });

    test("the grouping header variants inset their labels", () => {
      expect.hasAssertions();

      const grip = requireMatch(
          styles,
          /\n\.showcase-grouping--grip \.showcase-grouping-head\s*\{(?<declarations>[^}]*)\}/,
        ),
        menu = requireMatch(
          styles,
          /\n\.showcase-grouping--menu \.showcase-grouping-head\s*\{(?<declarations>[^}]*)\}/,
        );

      expect(grip).not.toBeNull();
      expect(menu).not.toBeNull();
      expect(grip[1]).toMatch(/padding-left:\s*40px/);
      expect(menu[1]).toMatch(/padding-right:\s*32px/);
    });
  });

  describe("the reorder cell is a window: a bar, then the photo, one frame", () => {
    test("the reorder cell gives the bar and photo their own frame", () => {
      expect.hasAssertions();

      const cell = requireMatch(
        styles,
        /\n\.showcase-reorder-cell\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(cell).not.toBeNull();
      expect(cell[1]).toMatch(/padding:\s*0 0 6px/);
      expect(cell[1]).not.toMatch(/padding-top/);
    });

    test("the reorder bar and title keep one line", () => {
      expect.hasAssertions();

      const bar = requireMatch(
          styles,
          /\n\.showcase-reorder-bar\s*\{(?<declarations>[^}]*)\}/,
        ),
        title = requireMatch(
          styles,
          /\n\.showcase-reorder-title\s*\{(?<declarations>[^}]*)\}/,
        );

      expect(bar).not.toBeNull();
      expect(title).not.toBeNull();
      expect(bar[1]).toMatch(/height:\s*34px/);
      expect(bar[1]).toMatch(/border-bottom:\s*1px solid var\(--border-soft\)/);
      expect(title[1]).toMatch(/text-overflow:\s*ellipsis/);
    });
  });

  test("the card fills its reorder cell so cell and content end together", () => {
    expect.hasAssertions();

    const fill = requireMatch(
      styles,
      /\.showcase-reorder-cell > \.showcase-card,[\s\S]*?\.showcase-reorder-cell > \.showcase-cell > \.showcase-card\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(fill).not.toBeNull();
    expect(fill[1]).toMatch(/flex:\s*1/);
    // One frame per item: the cell owns the border, the card inside never
    // Paints a second one.
    expect(fill[1]).toMatch(/border-color:\s*transparent/);
    expect(fill[1]).toMatch(/background:\s*transparent/);
  });

  test("the level's add action closes the grid as one slim row", () => {
    expect.hasAssertions();

    // A card-sized empty tile read as a missing specimen; the add action is a
    // One-line bar spanning the whole row instead.
    const bar = requireMatch(
      styles,
      /\n\.showcase-grid > \.showcase-ghost-add--bar\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bar).not.toBeNull();
    expect(bar[1]).toMatch(/grid-column:\s*1\s*\/\s*-1/);
    expect(styles).not.toMatch(/\n\.showcase-add-card\s*\{/);
  });

  describe("the grouping cover sits on the catalog photo plate", () => {
    test("the grouping cover keeps the catalog plate's phone proportions", () => {
      expect.hasAssertions();

      const well = requireMatch(
        styles,
        /\n\.showcase-grouping-well\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(well).not.toBeNull();
      expect(well[1]).toMatch(/width:\s*calc\(100% - 20px\)/);
      expect(well[1]).toMatch(/aspect-ratio:\s*2 \/ 1/);
      expect(well[1]).toMatch(/margin:\s*10px 10px 0/);
    });

    test("the grouping cover wears the catalog plate's rule and ground", () => {
      expect.hasAssertions();

      const well = requireMatch(
        styles,
        /\n\.showcase-grouping-well\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(well).not.toBeNull();
      expect(well[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
      expect(well[1]).toMatch(/background:\s*var\(--surface-2\)/);
    });
  });

  describe("the contents and action rows mirror catalog metadata and ownership", () => {
    test("the contents row mirrors catalog metadata", () => {
      expect.hasAssertions();

      const meta = requireMatch(
        styles,
        /\n\.showcase-grouping-meta\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(meta).not.toBeNull();

      expectGroupingMetaStyles(meta[1]);
    });

    test("the action row matches catalog ownership metrics", () => {
      expect.hasAssertions();

      const action = requireMatch(
        styles,
        /\n\.showcase-grouping-action\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(action).not.toBeNull();
      expect(action[1]).toMatch(/min-height:\s*28px/);
      expect(action[1]).toMatch(/border-top:\s*1px solid var\(--border-soft\)/);
      expect(action[1]).toMatch(/text-transform:\s*uppercase/);
      expect(action[1]).toMatch(/color:\s*var\(--text-muted\)/);
    });

    test("the action row turns accent on group hover", () => {
      expect.hasAssertions();

      expect(styles).toMatch(
        /\.showcase-card--grouping:hover \.showcase-grouping-action,[\s\S]*?color:\s*var\(--accent-strong\)/,
      );
    });
  });

  describe("the auction rail uses the rail-label split", () => {
    test("the rail stacks its body under the header", () => {
      expect.hasAssertions();

      const rail = requireMatch(
          styles,
          /\n\.showcase-card--grouping-rail\s*\{(?<declarations>[^}]*)\}/,
        ),
        body = requireMatch(
          styles,
          /\n\.showcase-grouping-rail-body\s*\{(?<declarations>[^}]*)\}/,
        );

      expect(rail).not.toBeNull();
      expect(body).not.toBeNull();
      expect(rail[1]).toMatch(/min-height:\s*176px/);
      expect(body[1]).toMatch(/flex:\s*0 0 var\(--grouping-rail-width\)/);
    });

    test("the rail's count and handle sit in their slots", () => {
      expect.hasAssertions();

      const count = requireMatch(
          styles,
          /\n\.showcase-grouping-rail-count\s*\{(?<declarations>[^}]*)\}/,
        ),
        handle = requireMatch(
          styles,
          /\n\.showcase-grouping--rail > \.showcase-reorder-handle\s*\{(?<declarations>[^}]*)\}/,
        );

      expect(count).not.toBeNull();
      expect(handle).not.toBeNull();
      expect(count[1]).toMatch(/font-size:\s*1\.45rem/);
      expect(handle[1]).toMatch(/right:\s*calc\(/);
    });
  });

  // The identity column is a share of the card, not a fixed strip: a wide
  // Card's photo gives the extra width to the text instead of keeping it.
  test("the rail's identity column grows with a wide card", () => {
    expect.hasAssertions();

    const grid = requireMatch(
      styles,
      /\n\.showcase-grid\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(grid).not.toBeNull();
    expect(grid[1]).toMatch(
      /--showcase-rail-width:\s*clamp\(132px,\s*30%,\s*240px\)/,
    );

    // Every rail card reads the one value, so groupings and catalog cards keep
    // A single identity line in a row.
    {
      const catalog = requireMatch(
          styles,
          /\n\.showcase-catalog-rail\s*\{(?<declarations>[^}]*)\}/,
        ),
        grouping = requireMatch(
          styles,
          /\n\.showcase-grouping--rail\s*\{(?<declarations>[^}]*)\}/,
        );

      expect(catalog).not.toBeNull();
      expect(grouping).not.toBeNull();
      expect(catalog[1]).toMatch(
        /flex:\s*0 0 var\(--showcase-rail-width(?:,\s*132px)?\)/,
      );
      expect(grouping[1]).toMatch(
        /--grouping-rail-width:\s*var\(--showcase-rail-width(?:,\s*132px)?\)/,
      );
    }
  });

  // The rail stack has the vertical room the folio's fixed row lacks, so the
  // Contents list breaks across lines instead of ending in an ellipsis.
  test("the rail contents list wraps instead of truncating", () => {
    expect.hasAssertions();

    const summary = requireMatch(
      styles,
      /\.showcase-grouping--rail \.showcase-grouping-summary\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(summary).not.toBeNull();
    expect(summary[1]).toMatch(/white-space:\s*normal/);
    expect(summary[1]).toMatch(/overflow:\s*visible/);
    expect(summary[1]).toMatch(/text-overflow:\s*clip/);
  });
});

describe("showcase note-card flip control", () => {
  test("the flip control pins to the image's bottom-right corner", () => {
    expect.hasAssertions();

    const flip = requireMatch(
      styles,
      /\n\.showcase-card-flip\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(flip).not.toBeNull();
    expect(flip[1]).toMatch(/position:\s*absolute/);
    expect(flip[1]).toMatch(/right:\s*8px/);
    expect(flip[1]).toMatch(/bottom:\s*8px/);
  });
});

describe("showcase focus: proof frame", () => {
  describe("keyboard focus rules the item instead of drawing a frame ring", () => {
    test("keyboard focus rules the item instead of drawing a frame ring", () => {
      expect.hasAssertions();
      expect(styles).not.toMatch(
        /\.showcase-reorder-cell:has\(:focus-visible\)\s*\{[^}]*box-shadow:\s*inset 0 0 0 2px var\(--accent\)/,
      );
      expect(styles).not.toMatch(/\.showcase-cell-marks/);
    });

    test("keyboard focus draws the proof frame's two rules", () => {
      expect.hasAssertions();

      const top = requireMatch(
          styles,
          /\n\.showcase-reorder-cell::before\s*\{(?<declarations>[^}]*)\}/,
        ),
        bottom = requireMatch(
          styles,
          /\n\.showcase-reorder-cell::after\s*\{(?<declarations>[^}]*)\}/,
        );

      expect(top).not.toBeNull();
      expect(bottom).not.toBeNull();
      expect(top[1]).toMatch(/border-top:\s*2px solid var\(--accent\)/);
      expect(bottom[1]).toMatch(/border-bottom:\s*2px solid var\(--accent\)/);
    });
  });

  test("the top rule follows the cell's rounded corners", () => {
    expect.hasAssertions();

    const rule = requireMatch(
        styles,
        /\n\.showcase-reorder-cell::before\s*\{(?<declarations>[^}]*)\}/,
      ),
      hover = requireMatch(
        styles,
        /\.showcase-reorder-cell:hover::before\s*\{(?<declarations>[^}]*)\}/,
      );

    expect(rule).not.toBeNull();
    expect(hover).not.toBeNull();
    expect(rule[1]).toMatch(
      /border-radius:\s*var\(--radius-md\) var\(--radius-md\) 0 0/,
    );
    expect(rule[1]).toMatch(/clip-path:\s*inset\(0 100% 0 0\)/);
    expect(hover[1]).toMatch(/clip-path:\s*inset\(0 0 0 0\)/);
  });

  test("the bottom rule mirrors the corner radius and sweeps the other way", () => {
    expect.hasAssertions();

    const bottom = requireMatch(
      styles,
      /\n\.showcase-reorder-cell::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bottom).not.toBeNull();
    expect(bottom[1]).toMatch(/bottom:\s*0/);
    expect(bottom[1]).toMatch(
      /border-radius:\s*0 0 var\(--radius-md\) var\(--radius-md\)/,
    );
    expect(bottom[1]).toMatch(/clip-path:\s*inset\(0 0 0 100%\)/);
  });

  test("card focus holds the top rule and completes the bottom rule", () => {
    expect.hasAssertions();

    const frame = requireMatch(
      styles,
      /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::before,\s*\n?\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(frame).not.toBeNull();
    expect(frame[1]).toMatch(/clip-path:\s*inset\(0 0 0 0\)/);
  });

  test("the frame belongs to the card body, not the cell's other controls", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell:has\(:focus-visible\)::/,
    );
  });

  test("the catalog code turns accent while the card holds focus", () => {
    expect.hasAssertions();

    const code = requireMatch(
      styles,
      /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)\s+\.showcase-catalog-code\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(code).not.toBeNull();
    expect(code[1]).toMatch(/color:\s*var\(--accent-strong\)/);
  });

  test("the inner card never paints a second ring or wash", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      styles,
      /\.showcase-reorder-cell \.showcase-card:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/background:\s*transparent/);
    expect(rule[1]).toMatch(/box-shadow:\s*none/);
  });

  test("the grouping keeps the cell's single frame, never a spine", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(
      /\.showcase-card--grouping\s*\{[^}]*box-shadow:\s*inset 3px 0 0/,
    );
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell \.showcase-card--grouping:focus-visible/,
    );
  });

  test("the ownership footer marks its row instead of tracing a second edge", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      styles,
      /\n\.showcase-card-state--footer:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/box-shadow:\s*inset 0 2px 0 var\(--accent\)/);
    expect(rule[1]).toMatch(/background:\s*var\(--accent-soft\)/);
    expect(rule[1]).toMatch(/outline:\s*none/);
    // No semantic fill: focus is a red marker, never a button ground.
    expect(rule[1]).not.toMatch(
      /background:\s*var\(--(?:success|accent-strong)\)/,
    );
  });

  test("the owned footer keeps its state colour while focused", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      styles,
      /\n\.showcase-card-state--owned\.showcase-card-state--footer:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/color:\s*var\(--success\)/);
    expect(rule[1]).toMatch(/box-shadow:\s*inset 0 2px 0 var\(--accent\)/);
    expect(rule[1]).not.toMatch(/background:\s*var\(--success\)/);
  });
});

describe("showcase note-card motion", () => {
  test("the front and back faces cross-fade", () => {
    expect.hasAssertions();

    const face = requireMatch(
      styles,
      /\n\.showcase-card-face\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(face).not.toBeNull();
    expect(face[1]).toMatch(/transition:\s*opacity/);
  });

  test("reduced motion stops the swap cross-fade", () => {
    expect.hasAssertions();

    const block = requireMatch(
      styles,
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(
      /\.showcase-card-face\s*\{[^}]*transition:\s*none/,
    );
  });

  test("reduced motion lands the proof frame without the sweep", () => {
    expect.hasAssertions();

    const block = requireMatch(
      styles,
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/\.showcase-reorder-cell::before/);
    expect(block[1]).toMatch(/\.showcase-reorder-cell::after/);
    expect(block[1]).toMatch(/transition:\s*none/);
  });
});

describe("showcase drill breadcrumb", () => {
  test("the trail keeps a gap from the filter bar's rule", () => {
    expect.hasAssertions();

    const breadcrumb = requireMatch(
      styles,
      /\n\.showcase-breadcrumb\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(breadcrumb).not.toBeNull();
    expect(breadcrumb[1]).toMatch(/margin:\s*12px\s+0\s+16px/);
  });
});
