import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch, roomPalette, styles } = stylesSupport;

describe("slideshow overlay styles", () => {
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
    expect(styles.slice(start, end)).not.toMatch(/rgba\(\s*255,\s*255,\s*255/);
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

    const global = requireMatch(/:focus-visible\s*\{(?<declarations>[^}]*)\}/);

    expect(global).not.toBeNull();
    expect(global[1]).toMatch(/outline:\s*2px solid var\(--accent\)/);
  });
});
