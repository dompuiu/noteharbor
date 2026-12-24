import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch } = stylesSupport,
  verifyTheSlideshowMetadataKeepsThePrototypePart1 =
    function verifyTheSlideshowMetadataKeepsThePrototypePart1(): void {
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
    },
  verifyTheSlideshowMetadataKeepsThePrototypePart2 =
    function verifyTheSlideshowMetadataKeepsThePrototypePart2(): void {
      expectCssBlock(/\.slide-notes\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [/color:\s*var\(--on-dark-muted\)/, /max-width:\s*68ch/],
        },
      ]);
    },
  verifyTheSlideshowMetadataKeepsThePrototype =
    function verifyTheSlideshowMetadataKeepsThePrototype(): void {
      verifyTheSlideshowMetadataKeepsThePrototypePart1();
      verifyTheSlideshowMetadataKeepsThePrototypePart2();
    },
  verifyTheDetailGridIsFramedBy =
    function verifyTheDetailGridIsFramedBy(): void {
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
    },
  verifyTheScrapedDetailsKeepTheirMuted =
    function verifyTheScrapedDetailsKeepTheirMuted(): void {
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
    },
  verifyTheSlideCardGivesThePlatesPart1 =
    function verifyTheSlideCardGivesThePlatesPart1(): void {
      const card = requireMatch(/\.slide-card\s*\{(?<declarations>[^}]*)\}/);

      expect(card).not.toBeNull();
      expect(card[1]).toMatch(
        /grid-template-columns:\s*minmax\(0,\s*3fr\)\s*minmax\(0,\s*2fr\)/,
      );
    },
  verifyTheSlideCardGivesThePlatesPart2 =
    function verifyTheSlideCardGivesThePlatesPart2(): void {
      const plate = requireMatch(
        /\.slide-thumb-btn img\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(plate).not.toBeNull();
      expect(plate[1]).toMatch(
        /max-height:\s*clamp\(180px,\s*calc\(\(100vh - 330px\) \/ 2\),\s*520px\)/,
      );
      expect(plate[1]).not.toMatch(/max-height:\s*220px/);
    },
  verifyTheSlideCardGivesThePlates =
    function verifyTheSlideCardGivesThePlates(): void {
      verifyTheSlideCardGivesThePlatesPart1();
      verifyTheSlideCardGivesThePlatesPart2();
    },
  verifyTheCuratedScrapeKeepsACompact =
    function verifyTheCuratedScrapeKeepsACompact(): void {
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
    },
  verifyTheSlideshowTagsKeepThePrototype =
    function verifyTheSlideshowTagsKeepThePrototype(): void {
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
    },
  verifyTheRoomLabelRolesUseThe =
    function verifyTheRoomLabelRolesUseThe(): void {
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
    },
  verifyTheSlideLabelAndPopoverMetaPart1 =
    function verifyTheSlideLabelAndPopoverMetaPart1(): void {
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
    },
  verifyTheSlideLabelAndPopoverMetaPart2 =
    function verifyTheSlideLabelAndPopoverMetaPart2(): void {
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
    },
  verifyTheSlideLabelAndPopoverMeta =
    function verifyTheSlideLabelAndPopoverMeta(): void {
      verifyTheSlideLabelAndPopoverMetaPart1();
      verifyTheSlideLabelAndPopoverMetaPart2();
    };

describe("slideshow overlay styles 1", () => {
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
});

// The shortcut bubble keeps its own dark ground; its label must stay white
// Rather than inheriting the app's ink.
describe("slideshow overlay styles 2", () => {
  test("the shortcut bubble stays white inside the light overlays", () => {
    expect.hasAssertions();

    const bubble = requireMatch(
      /\.slideshow-screen--overlay \[data-shortcut\]::after,\s*\n\.image-popover-overlay \[data-shortcut\]::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bubble).not.toBeNull();
    expect(bubble[1]).toMatch(/color:\s*#ffffff/);
  });
});

// The prototype's catalogue-page details are part of the look: a large
// Uppercase title, muted issue and notes, and rules around the data grid.
describe("slideshow overlay styles 3", () => {
  test("the slideshow metadata keeps the prototype hierarchy", () => {
    expect.hasAssertions();

    verifyTheSlideshowMetadataKeepsThePrototype();
  });
});

describe("slideshow overlay styles 4", () => {
  test("the detail grid is framed by room hairlines", () => {
    expect.hasAssertions();

    verifyTheDetailGridIsFramedBy();
  });
});

describe("slideshow overlay styles 5", () => {
  test("the scraped details keep their muted and ink hierarchy", () => {
    expect.hasAssertions();

    verifyTheScrapedDetailsKeepTheirMuted();
  });
});

// The plates are the room now: the image column takes three fifths, the
// Meta column two, and a plate scales with the viewport instead of the old
// 220px cap.
describe("slideshow overlay styles 6", () => {
  test("the slide card gives the plates the larger share and the room's height", () => {
    expect.hasAssertions();

    verifyTheSlideCardGivesThePlates();
  });
});

// The curated scrape keeps its narrow two-column grid, and the source URL
// Stays on one line as a host link rather than wrapping as a raw address.
describe("slideshow overlay styles 7", () => {
  test("the curated scrape keeps a compact grid and a one-line source", () => {
    expect.hasAssertions();

    verifyTheCuratedScrapeKeepsACompact();
  });
});

describe("slideshow overlay styles 8", () => {
  test("the slideshow tags keep the prototype chip type", () => {
    expect.hasAssertions();

    verifyTheSlideshowTagsKeepThePrototype();
  });
});

// The room has a distinct ochre label role in the prototype (6.2:1 on the
// Paper panel), so eyebrows and plate labels are not the grey muted text.
describe("slideshow overlay styles 9", () => {
  test("the room label roles use the ochre label token", () => {
    expect.hasAssertions();

    verifyTheRoomLabelRolesUseThe();
  });
});

describe("slideshow overlay styles 10", () => {
  test("the slide label and popover meta keep the prototype type", () => {
    expect.hasAssertions();

    verifyTheSlideLabelAndPopoverMeta();
  });
});
