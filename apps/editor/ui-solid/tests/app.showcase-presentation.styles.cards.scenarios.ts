import { expect } from "vitest";
import stylesSourceModule from "./support/styles-source";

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
  },
  expectRailIdentityWidths = function expectRailIdentityWidths(): void {
    // Every rail card reads the one value, so groupings and catalog cards keep
    // A single identity line in a row.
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
  },
  folioHeadHeight = function folioHeadHeight(): void {
    const head = requireMatch(
      /\n\.showcase-grouping-head\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(head).not.toBeNull();
    expect(head[1]).toMatch(/height:\s*34px/);
    expect(head[1]).toMatch(/border-bottom:\s*1px solid var\(--border-soft\)/);
  },
  groupingHeaderVariantsInset = function groupingHeaderVariantsInset(): void {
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
  },
  reorderCellFramesBarAndPhoto = function reorderCellFramesBarAndPhoto(): void {
    const cell = requireMatch(
      /\n\.showcase-reorder-cell\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(cell).not.toBeNull();
    expect(cell[1]).toMatch(/padding:\s*0 0 6px/);
    expect(cell[1]).not.toMatch(/padding-top/);
  },
  reorderBarTitleKeepOneLine = function reorderBarTitleKeepOneLine(): void {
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
  },
  cardFillsReorderCell = function cardFillsReorderCell(): void {
    const fill = requireMatch(
      /\.showcase-reorder-cell > \.showcase-card,[\s\S]*?\.showcase-reorder-cell > \.showcase-cell > \.showcase-card\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(fill).not.toBeNull();
    expect(fill[1]).toMatch(/flex:\s*1/);
    // One frame per item: the cell owns the border, the card inside never
    // Paints a second one.
    expect(fill[1]).toMatch(/border-color:\s*transparent/);
    expect(fill[1]).toMatch(/background:\s*transparent/);
  },
  addActionClosesGrid = function addActionClosesGrid(): void {
    // A card-sized empty tile read as a missing specimen; the add action is a
    // One-line bar spanning the whole row instead.
    const bar = requireMatch(
      /\n\.showcase-grid > \.showcase-ghost-add--bar\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bar).not.toBeNull();
    expect(bar[1]).toMatch(/grid-column:\s*1\s*\/\s*-1/);
    expect(styles).not.toMatch(/\n\.showcase-add-card\s*\{/);
  },
  groupingCoverPhoneProportions =
    function groupingCoverPhoneProportions(): void {
      const well = requireMatch(
        /\n\.showcase-grouping-well\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(well).not.toBeNull();
      expect(well[1]).toMatch(/width:\s*calc\(100% - 20px\)/);
      expect(well[1]).toMatch(/aspect-ratio:\s*2 \/ 1/);
      expect(well[1]).toMatch(/margin:\s*10px 10px 0/);
    },
  groupingCoverPlateRule = function groupingCoverPlateRule(): void {
    const well = requireMatch(
      /\n\.showcase-grouping-well\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(well).not.toBeNull();
    expect(well[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
    expect(well[1]).toMatch(/background:\s*var\(--surface-2\)/);
  },
  contentsRowMirrorsMetadata = function contentsRowMirrorsMetadata(): void {
    const meta = requireMatch(
      /\n\.showcase-grouping-meta\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(meta).not.toBeNull();

    expectGroupingMetaStyles(meta[1]);
  },
  actionRowMatchesOwnership = function actionRowMatchesOwnership(): void {
    const action = requireMatch(
      /\n\.showcase-grouping-action\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(action).not.toBeNull();
    expect(action[1]).toMatch(/min-height:\s*28px/);
    expect(action[1]).toMatch(/border-top:\s*1px solid var\(--border-soft\)/);
    expect(action[1]).toMatch(/text-transform:\s*uppercase/);
    expect(action[1]).toMatch(/color:\s*var\(--text-muted\)/);
  },
  actionRowTurnsAccent = function actionRowTurnsAccent(): void {
    expect(styles).toMatch(
      /\.showcase-card--grouping:hover \.showcase-grouping-action,[\s\S]*?color:\s*var\(--accent-strong\)/,
    );
  },
  railStacksBodyUnderHeader = function railStacksBodyUnderHeader(): void {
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
  },
  railCountAndHandleSlots = function railCountAndHandleSlots(): void {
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
  },
  railIdentityGrows = function railIdentityGrows(): void {
    // The identity column is a share of the card, not a fixed strip: a wide
    // Card's photo gives the extra width to the text instead of keeping it.
    const grid = requireMatch(/\n\.showcase-grid\s*\{(?<declarations>[^}]*)\}/);

    expect(grid).not.toBeNull();
    expect(grid[1]).toMatch(
      /--showcase-rail-width:\s*clamp\(132px,\s*30%,\s*240px\)/,
    );

    expectRailIdentityWidths();
  },
  railContentsWrap = function railContentsWrap(): void {
    // The rail stack has the vertical room the folio's fixed row lacks, so the
    // Contents list breaks across lines instead of ending in an ellipsis.
    const summary = requireMatch(
      /\.showcase-grouping--rail \.showcase-grouping-summary\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(summary).not.toBeNull();
    expect(summary[1]).toMatch(/white-space:\s*normal/);
    expect(summary[1]).toMatch(/overflow:\s*visible/);
    expect(summary[1]).toMatch(/text-overflow:\s*clip/);
  },
  folioHeaderCases = [
    {
      scenario: folioHeadHeight,
      title: "the folio header takes the catalog card's height and rule",
    },
    {
      scenario: groupingHeaderVariantsInset,
      title: "the grouping header variants inset their labels",
    },
  ],
  reorderCellCases = [
    {
      scenario: reorderCellFramesBarAndPhoto,
      title: "the reorder cell gives the bar and photo their own frame",
    },
    {
      scenario: reorderBarTitleKeepOneLine,
      title: "the reorder bar and title keep one line",
    },
  ],
  groupingCoverCases = [
    {
      scenario: groupingCoverPhoneProportions,
      title: "the grouping cover keeps the catalog plate's phone proportions",
    },
    {
      scenario: groupingCoverPlateRule,
      title: "the grouping cover wears the catalog plate's rule and ground",
    },
  ],
  metadataCases = [
    {
      scenario: contentsRowMirrorsMetadata,
      title: "the contents row mirrors catalog metadata",
    },
    {
      scenario: actionRowMatchesOwnership,
      title: "the action row matches catalog ownership metrics",
    },
    {
      scenario: actionRowTurnsAccent,
      title: "the action row turns accent on group hover",
    },
  ],
  auctionRailCases = [
    {
      scenario: railStacksBodyUnderHeader,
      title: "the rail stacks its body under the header",
    },
    {
      scenario: railCountAndHandleSlots,
      title: "the rail's count and handle sit in their slots",
    },
  ],
  topCases = [
    {
      scenario: cardFillsReorderCell,
      title: "the card fills its reorder cell so cell and content end together",
    },
    {
      scenario: addActionClosesGrid,
      title: "the level's add action closes the grid as one slim row",
    },
    {
      scenario: railIdentityGrows,
      title: "the rail's identity column grows with a wide card",
    },
    {
      scenario: railContentsWrap,
      title: "the rail contents list wraps instead of truncating",
    },
  ],
  scenarios = {
    auctionRailCases,
    folioHeaderCases,
    groupingCoverCases,
    metadataCases,
    reorderCellCases,
    topCases,
  };

export default scenarios;
