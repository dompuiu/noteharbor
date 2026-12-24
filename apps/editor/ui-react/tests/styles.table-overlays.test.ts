import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch, styles } = stylesSupport,
  verifyTagSuggestionsKeepTheFloatingListPart1 =
    function verifyTagSuggestionsKeepTheFloatingListPart1(): void {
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
    },
  verifyTagSuggestionsKeepTheFloatingListPart2 =
    function verifyTagSuggestionsKeepTheFloatingListPart2(): void {
      expectCssBlock(
        /\.tags-filter-option--create::before\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/border-top:\s*1px dashed var\(--border-control\)/],
          },
        ],
      );
    },
  verifyTagSuggestionsKeepTheFloatingList =
    function verifyTagSuggestionsKeepTheFloatingList(): void {
      verifyTagSuggestionsKeepTheFloatingListPart1();
      verifyTagSuggestionsKeepTheFloatingListPart2();
    },
  verifyTagSuggestionListsScrollWithAPart1 =
    function verifyTagSuggestionListsScrollWithAPart1(): void {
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
    },
  verifyTagSuggestionListsScrollWithAPart2 =
    function verifyTagSuggestionListsScrollWithAPart2(): void {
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
    },
  verifyTagSuggestionListsScrollWithA =
    function verifyTagSuggestionListsScrollWithA(): void {
      verifyTagSuggestionListsScrollWithAPart1();
      verifyTagSuggestionListsScrollWithAPart2();
    },
  metricValue = function metricValue(
    source: string,
    pattern: Readonly<RegExp>,
  ): number {
    return Number(pattern.exec(source)?.[1]);
  },
  verifyTagsListMetrics = function verifyTagsListMetrics(
    ring: string,
    list: string,
    cell: string,
  ): void {
    const outline = metricValue(ring, /outline:\s*(?<width>\d+)px/),
      offset = metricValue(ring, /outline-offset:\s*(?<offset>\d+)px/),
      padding = metricValue(list, /padding:\s*(?<padding>\d+)px/),
      margin = metricValue(list, /margin:\s*-(?<margin>\d+)px/),
      cellPadding = metricValue(cell, /padding:\s*0\s+(?<cellPadding>\d+)px/);

    expect(padding).toBeGreaterThanOrEqual(outline + offset);
    // The negative margin cancels the padding, so no chip width is stolen.
    expect(margin).toBe(padding);
    // The ring still lands inside the cell, which is what clips the row.
    expect(cellPadding).toBeGreaterThanOrEqual(outline + offset);
  },
  verifyTheTagsListReservesRoomFor =
    function verifyTheTagsListReservesRoomFor(): void {
      const ring = expectCssBlock(
          /^:focus-visible\s*\{(?<declarations>[^}]*)\}/m,
        ),
        list = expectCssBlock(/\.tag-list-clip\s*\{(?<declarations>[^}]*)\}/),
        cell = expectCssBlock(/tbody td\s*\{(?<declarations>[^}]*)\}/);

      verifyTagsListMetrics(ring[1], list[1], cell[1]);

      expect(list[1]).toMatch(/overflow:\s*hidden/);
    };

// Tag suggestions float on their own surface, and the create arm is split
// Off by a dashed rule.

describe("table styles 1", () => {
  test("tag suggestions keep the floating list look", () => {
    expect.hasAssertions();

    verifyTagSuggestionsKeepTheFloatingList();
  });
});

// A long tag list must not fall back to the platform's chunky bar: the
// Dropdown draws a slim rounded thumb, and Firefox gets the thin variant.
describe("table styles 2", () => {
  test("tag suggestion lists scroll with a slim custom bar", () => {
    expect.hasAssertions();

    verifyTagSuggestionListsScrollWithA();
  });
});

// A matched substring is marked in place: the row explains itself without
// Changing cell metrics.
describe("table styles 3", () => {
  test("matched text is marked without moving the cell", () => {
    expect.hasAssertions();

    const mark = requireMatch(
      /\.table-shell mark\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(mark).not.toBeNull();
    expect(mark[1]).toMatch(/background:/);
    expect(mark[1]).not.toMatch(/padding:\s*0\s+\d+px\s+0\s+\d+px/);
  });
});

// The column picker is portalled so the table's scroll containers cannot
// Clip it, exactly like the row actions menu.
describe("table styles 4", () => {
  test("the column picker floats above the table in a portal", () => {
    expect.hasAssertions();

    const menu = requireMatch(
      /\.table-columns-menu\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(menu).not.toBeNull();
    expect(menu[1]).toMatch(/position:\s*fixed/);
    expect(menu[1]).toMatch(/z-index:\s*\d+/);
  });
});

// The Note editor's image cards reuse the row actions menu. Its panel is
// Portalled to <body>, so it has to clear the opaque edit-note overlay or
// The card's Delete/Undo items would paint underneath it.
describe("table styles 5", () => {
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
});

// The row action button is always visible: hiding it until hover made the
// Menu undiscoverable at rest. `jsdom` cannot resolve :hover, so the contract
// Is pinned here as a static check over the stylesheet.
describe("table styles 6", () => {
  test("row actions stay visible without hover", () => {
    expect.hasAssertions();

    const base = requireMatch(/\.row-menu-btn\s*\{(?<declarations>[^}]*)\}/);

    expect(base).not.toBeNull();
    expect(base[1]).not.toMatch(/opacity:\s*0/);
    expect(styles).not.toMatch(/\.table-row-link:hover \.row-menu-btn/);
    expect(styles).toMatch(/\.row-menu-btn:hover,[^{]*\{[^}]*background:/);
  });
});

// The pinning metadata only works if the declared widths are the rendered
// Widths: the left offsets are computed from the model, so the table must
// Not stretch a pinned column when the viewport has space to spare.
describe("table styles 7", () => {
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
});

// Both axes scroll in one element so sticky resolves against the same
// Scrollport for the header (top) and the pinned columns (left). The inner
// Wrapper must stay a plain box: making it a scroll container would move the
// Pinned cells' scrollport away from .table-scroll-x and reintroduce the
// Per-frame JavaScript offset.
describe("table styles 8", () => {
  test("one scroller owns both axes and the wrapper does not scroll", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.table-scroll-x\s*\{[^}]*overflow:\s*auto/);

    const wrapper = requireMatch(
      /\.table-scroll-content\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(wrapper).not.toBeNull();
    expect(wrapper[1]).not.toMatch(/(?:^|[;\s])overflow(?:-[xy])?\s*:/);
  });
});

// The renderer computes every column width and writes it to the <colgroup>.
// A CSS width on a first-row cell would override that <col> and restart the
// Proportional stretch of the fixed identity columns.
describe("table styles 9", () => {
  test("the tags column never fixes its own width", () => {
    expect.hasAssertions();

    const tags = requireMatch(/\.tags-column\s*\{(?<declarations>[^}]*)\}/);

    expect(tags).not.toBeNull();
    expect(tags[1]).not.toMatch(/(?:^|[^a-z-])(?:max-)?width:/i);
  });
});

// The chip plan fills the column exactly, so the chips sit flush against
// This box and a bare clip shaves their focus ring off. The list must reserve
// The ring's reach (outline width plus offset) as padding and cancel it with
// An equal negative margin so the chips keep their planned width.
describe("table styles 10", () => {
  test("the tags list reserves room for the chip focus ring", () => {
    expect.hasAssertions();

    verifyTheTagsListReservesRoomFor();
  });
});
