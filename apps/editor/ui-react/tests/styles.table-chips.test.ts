import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
  expectCssBlock,
  expectStyleMatches,
  expectStyleNotMatches,
  requireMatch,
  styles,
} = stylesSupport;

describe("table styles", () => {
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
    expect(rule[0]).toMatch(/\.tags-filter-combobox:has\(\.tags-filter-chip\)/);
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
    expectCssBlock(/\.table-filter-facet-label\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/color:\s*var\(--text-muted\)/] },
    ]);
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
    expectCssBlock(/\.table-filter-facet-label\s*\{(?<declarations>[^}]*)\}/, [
      {
        group: 1,
        patterns: [/font-size:\s*0\.75rem/, /font-weight:\s*650/],
      },
    ]);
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

    expectCssBlock(/^\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/m, [
      {
        group: 1,
        patterns: [/height:\s*22px/, /border-radius:\s*6px 0 0 6px/],
      },
    ]);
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
});
