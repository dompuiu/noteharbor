import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch, styles } = stylesSupport,
  verifyRoutedNoteEditorPanel = function verifyRoutedNoteEditorPanel(): void {
    const panel = requireMatch(
      /\.note-editor-screen > \.panel\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).toMatch(
      /width:\s*min\(100%,\s*var\(--note-editor-width\)\)/,
    );
    expect(panel[1]).toMatch(/margin:\s*0 auto/);
  },
  verifyTheNoteEditorSRoutedScreen =
    function verifyTheNoteEditorSRoutedScreen(): void {
      const screen = requireMatch(
        /\.note-editor-screen\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(screen).not.toBeNull();
      expect(screen[1]).toMatch(/width:\s*auto/);
      expect(screen[1]).toMatch(/margin:\s*0\s+-24px/);

      verifyRoutedNoteEditorPanel();
    },
  verifyTheRoutedNoteEditorScrollsLike =
    function verifyTheRoutedNoteEditorScrollsLike(): void {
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
    },
  verifyTheNoteEditorSActionRow =
    function verifyTheNoteEditorSActionRow(): void {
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
    },
  verifyTheNoteEditorSTitleTakes =
    function verifyTheNoteEditorSTitleTakes(): void {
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
    };

describe("slideshow overlay styles 1", () => {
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
});

describe("slideshow overlay styles 2", () => {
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
});

describe("slideshow overlay styles 3", () => {
  test("the note editor's routed screen matches the overlay width", () => {
    expect.hasAssertions();

    verifyTheNoteEditorSRoutedScreen();
  });
});

describe("slideshow overlay styles 4", () => {
  test("the routed note editor scrolls like the collection overlay", () => {
    expect.hasAssertions();

    verifyTheRoutedNoteEditorScrollsLike();
  });
});

describe("slideshow overlay styles 5", () => {
  test("the note editor's action row wraps and Delete stands apart", () => {
    expect.hasAssertions();

    verifyTheNoteEditorSActionRow();
  });
});

describe("slideshow overlay styles 6", () => {
  test("the note editor's title takes the Display voice", () => {
    expect.hasAssertions();

    verifyTheNoteEditorSTitleTakes();
  });
});

describe("slideshow overlay styles 7", () => {
  test("the note editor's fields grow with the wider panel", () => {
    expect.hasAssertions();

    const fields = requireMatch(
      /#edit-note-form \.field-block > input,\s*#edit-note-form \.url-field-row > input\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(fields).not.toBeNull();
    expect(fields[1]).toMatch(/min-height:\s*44px/);
    expect(fields[1]).toMatch(/font-size:\s*0\.95rem/);
  });
});

describe("slideshow overlay styles 8", () => {
  test("the note editor's textarea keeps its taller floor", () => {
    expect.hasAssertions();

    const textarea = requireMatch(
      /#edit-note-form \.field-block > textarea\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(textarea).not.toBeNull();
    expect(textarea[1]).toMatch(/min-height:\s*96px/);
    expect(textarea[1]).toMatch(/font-size:\s*0\.95rem/);
  });
});

describe("slideshow overlay styles 9", () => {
  test("the scrape-conflict overlay shares the fluid frame", () => {
    expect.hasAssertions();
    // No rule reintroduces the editor's old 1200px floor, on the conflict
    // Overlay or anywhere else.
    expect(styles).not.toMatch(/calc\(1200px - 48px\)/);
    expect(styles).not.toMatch(
      /\.scrape-conflict-overlay-(?<part>frame|content)\s*\{/,
    );
  });
});

describe("slideshow overlay styles 10", () => {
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
});
