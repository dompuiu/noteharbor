import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch } = stylesSupport,
  verifyTheInlineRenameFormKeepsThePart1 =
    function verifyTheInlineRenameFormKeepsThePart1(): void {
      expectCssBlock(
        /\.panel-heading-copy \.collection-rename-form\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/height:\s*1\.5em/, /font-size:\s*1\.3125rem/],
          },
        ],
      );
    },
  verifyTheInlineRenameFormKeepsThePart2 =
    function verifyTheInlineRenameFormKeepsThePart2(): void {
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
    },
  verifyTheInlineRenameFormKeepsThe =
    function verifyTheInlineRenameFormKeepsThe(): void {
      verifyTheInlineRenameFormKeepsThePart1();
      verifyTheInlineRenameFormKeepsThePart2();
    };

// The app follows the window instead of holding a desktop-sized floor. On a
// Narrow browser window the main area shrinks and the Table screen's own
// Horizontal scroller reaches every column; the Tauri shell keeps its
// Minimum window width, so this only changes the web build.

describe("app viewport width 1", () => {
  test("the body does not hold a fixed-width floor", () => {
    expect.hasAssertions();

    const body = requireMatch(/body\s*\{(?<declarations>[^}]*)\}/);

    expect(body).not.toBeNull();
    expect(body[1]).not.toMatch(/min-width:\s*\d+px/);
  });
});

describe("app viewport width 2", () => {
  test("the body still crops the page scrollbar", () => {
    expect.hasAssertions();

    const body = requireMatch(/body\s*\{(?<declarations>[^}]*)\}/);

    expect(body).not.toBeNull();
    expect(body[1]).toMatch(/overflow:\s*hidden/);
    expect(body[1]).not.toMatch(/overflow-x:\s*auto/);
  });
});

describe("app viewport width 3", () => {
  test("the app shell follows the viewport width", () => {
    expect.hasAssertions();

    const shell = requireMatch(/\.app-shell\s*\{(?<declarations>[^}]*)\}/);

    expect(shell).not.toBeNull();
    expect(shell[1]).toMatch(/width:\s*100%/);
    expect(shell[1]).not.toMatch(/min-width:\s*\d+px/);
  });
});

// The collection screen's head copies the prototype's page head: an 11px caps
// Eyebrow over a 21px title, so the collection name reads as the page title
// Rather than a panel heading.

// The descendant selector is the point: a bare `.collection-eyebrow` ties
// With the shared `.eyebrow` rule and loses the size, weight and tone to it.
describe("catalog header 1", () => {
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
});

describe("catalog header 2", () => {
  test("the Catalog eyebrow uses the faint caption tone", () => {
    expect.hasAssertions();

    const eyebrow = requireMatch(
      /\.panel-heading-copy \.collection-eyebrow\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(eyebrow).not.toBeNull();
    expect(eyebrow[1]).toMatch(/color:\s*var\(--text-faint\)/);
  });
});

describe("catalog header 3", () => {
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
});

// Editing in place must not move the table: the form replaces the title in
// The same grid cell, so it takes the title's 1.5 line box (21px × 1.5) and
// The field fills it. The shared showcase field's 18px type and 8px of
// Vertical padding used to make the form taller than the heading.
describe("catalog header 4", () => {
  test("the inline rename form keeps the title's line box", () => {
    expect.hasAssertions();

    verifyTheInlineRenameFormKeepsThe();
  });
});

// The rename control overhangs the content edge by 4px and every focus ring
// Is painted 3px outside the box. The screen clips at the content edge, so
// The ring was cut off on the left. The screen and its wrappers hand that
// Band back instead, which keeps the layout where it was. A showcase's
// Screen is its own stack, so it must take the band too: otherwise the
// Scrolling body outgrew the screen it clips at and the native scrollbar
// Lost its outer half.
describe("catalog header 5", () => {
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

// The canvas used to end flush at the scrollport's bottom edge, so the last
// Card's bottom border, rounded corners and focus ring were clipped when the
// Page was scrolled to the end.
describe("showcase canvas", () => {
  test("the scroller leaves a frame under the last row", () => {
    expect.hasAssertions();

    const panel = requireMatch(
      /\.screen-stack\.showcase-screen > \.screen-body\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).toMatch(/padding-block-end:\s*24px/);
  });
});
