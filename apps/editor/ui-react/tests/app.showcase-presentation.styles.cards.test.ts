import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";
// `jsdom` cannot evaluate `prefers-reduced-motion`, so the note card's swap
// Motion is pinned here over the stylesheet source: the two faces cross-fade,
// And the reduced-motion block drops that transition (presentation spec §8).

const { styles } = stylesSourceModule,
  requireMatch = function requireMatch(
    pattern: Readonly<RegExp>,
  ): readonly string[] {
    const match = styles.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${pattern.source}`);
    }

    return match;
  },
  expectGroupingMetaStyles = function expectGroupingMetaStyles(
    meta: string,
  ): void {
    expect(meta).toMatch(/min-height:\s*34px/);
    expect(meta).toMatch(/padding:\s*2px 11px 6px/);
  };

describe("showcase note/grouping card heights", () => {
  describe("the folio header takes the catalog card's top-line metrics", () => {
    test("the folio header takes the catalog card's height and rule", () => {
      expect.hasAssertions();

      const head = requireMatch(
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
          /\n\.showcase-grouping--grip \.showcase-grouping-head\s*\{(?<declarations>[^}]*)\}/,
        ),
        menu = requireMatch(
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
        /\n\.showcase-reorder-cell\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(cell).not.toBeNull();
      expect(cell[1]).toMatch(/padding:\s*0 0 6px/);
      expect(cell[1]).not.toMatch(/padding-top/);
    });

    test("the reorder bar and title keep one line", () => {
      expect.hasAssertions();

      const bar = requireMatch(
          /\n\.showcase-reorder-bar\s*\{(?<declarations>[^}]*)\}/,
        ),
        title = requireMatch(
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
        /\n\.showcase-grouping-meta\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(meta).not.toBeNull();

      expectGroupingMetaStyles(meta[1]);
    });

    test("the action row matches catalog ownership metrics", () => {
      expect.hasAssertions();

      const action = requireMatch(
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
          /\n\.showcase-card--grouping-rail\s*\{(?<declarations>[^}]*)\}/,
        ),
        body = requireMatch(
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
          /\n\.showcase-grouping-rail-count\s*\{(?<declarations>[^}]*)\}/,
        ),
        handle = requireMatch(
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

    const grid = requireMatch(/\n\.showcase-grid\s*\{(?<declarations>[^}]*)\}/);

    expect(grid).not.toBeNull();
    expect(grid[1]).toMatch(
      /--showcase-rail-width:\s*clamp\(132px,\s*30%,\s*240px\)/,
    );

    // Every rail card reads the one value, so groupings and catalog cards keep
    // A single identity line in a row.
    {
      const catalog = requireMatch(
          /\n\.showcase-catalog-rail\s*\{(?<declarations>[^}]*)\}/,
        ),
        grouping = requireMatch(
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
      /\.showcase-grouping--rail \.showcase-grouping-summary\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(summary).not.toBeNull();
    expect(summary[1]).toMatch(/white-space:\s*normal/);
    expect(summary[1]).toMatch(/overflow:\s*visible/);
    expect(summary[1]).toMatch(/text-overflow:\s*clip/);
  });
});
