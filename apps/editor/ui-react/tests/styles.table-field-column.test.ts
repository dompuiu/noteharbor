import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
  expectCssBlock,
  expectStyleMatches,
  expectValueMatches,
  expectValueNotMatches,
  requireMatch,
  styles,
} = stylesSupport;

describe("table styles", () => {
  // Columns flex with the viewport, so a wide window leaves a lot of air
  // Between a short value and the next column. A hairline on every field
  // Column keeps the grid legible; the drag handle shares the selection
  // Cell's control group, and the pinned block draws its own end divider.
  test("hairlines divide every field column", () => {
    expect.hasAssertions();

    const rules = requireMatch(
      /th:is\([\s\S]*?\)\s*,\s*td:is\([\s\S]*?\)\s*\{(?<declarations>[^}]*)\}/,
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

    const bodyCells = requireMatch(/tbody td\s*\{(?<declarations>[^}]*)\}/);

    expect(bodyCells).not.toBeNull();
    expect(bodyCells[1]).toMatch(/height:\s*45px/);
    expect(bodyCells[1]).toMatch(/padding:\s*0\s+12px/);
    expect(bodyCells[1]).toMatch(/font-size:\s*13\.5px/);
  });

  test("the drop placeholder stays a thin gap, not a body row", () => {
    expect.hasAssertions();

    const placeholder = requireMatch(
      /\.table-drop-placeholder-row td\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(placeholder).not.toBeNull();
    expect(placeholder[1]).toMatch(/height:\s*auto/);
  });

  test("thumbnails are 56x32 with object-fit contain", () => {
    expect.hasAssertions();

    const thumb = requireMatch(/\.table-thumb\s*\{(?<declarations>[^}]*)\}/);

    expect(thumb).not.toBeNull();
    expect(thumb[1]).toMatch(/width:\s*56px/);
    expect(thumb[1]).toMatch(/height:\s*32px/);
    expect(thumb[1]).toMatch(/object-fit:\s*contain/);
  });

  test("thumbnails carry a hairline ring and a 210x118 preview", () => {
    expect.hasAssertions();

    const thumb = requireMatch(/\.table-thumb\s*\{(?<declarations>[^}]*)\}/);

    expect(thumb).not.toBeNull();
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

    const filterChip = expectCssBlock(
        /\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/,
      ),
      tag = expectCssBlock(/\.table-tag\s*\{(?<declarations>[^}]*)\}/);
    for (const property of [
      /border:\s*1px solid var\(--tag-border\)/,
      /border-radius:\s*7px/,
      /background:\s*var\(--tag-bg\)/,
      /color:\s*var\(--tag-text\)/,
    ]) {
      expect(filterChip[1]).toMatch(property);
      expect(tag[1]).toMatch(property);
    }
    expectStyleMatches([/--tag-bg:\s*#[0-9a-f]{6}/i]);
    expectValueMatches(tag[1], [
      /padding:\s*2px\s+8px/,
      /font-size:\s*0\.72rem/,
    ]);
    expectValueNotMatches(tag[1], [/padding:\s*0\s+1px\s+0\s+0/]);
    expectCssBlock(
      /\.table-tag\.table-tag--more\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [
            /border:\s*1px\s+dashed\s+var\(--tag-border-hover\)/,
            /background:\s*transparent/,
            /color:\s*var\(--tag-text-muted\)/,
          ],
        },
      ],
    );
  });

  // The chip is a value: its label and its cross carry the tag tones, while the
  // Actions around it — the focus ring, the cross's hover, "Clear all" — stay
  // In the accent family.
  test("filter chip labels carry the tag tones", () => {
    expect.hasAssertions();

    expectCssBlock(/^\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/m, [
      { group: 1, patterns: [/color:\s*var\(--tag-text\)/] },
    ]);
    expectCssBlock(/^\.table-filter-chip-input\s*\{(?<declarations>[^}]*)\}/m, [
      { group: 1, patterns: [/color:\s*var\(--tag-text\)/] },
    ]);
    expectCssBlock(
      /^\.table-filter-chip-remove\s*\{(?<declarations>[^}]*)\}/m,
      [{ group: 1, patterns: [/color:\s*var\(--tag-text-muted\)/] }],
    );

    expect(
      styles.indexOf(".table-filter-chip--negated .table-filter-chip-value"),
    ).toBeGreaterThan(styles.indexOf(".table-filter-chip-value {"));
  });

  test("the chevron is hidden at rest on every sortable header", () => {
    expect.hasAssertions();

    const chevron = requireMatch(/\.sort-chevron\s*\{(?<declarations>[^}]*)\}/);

    expect(chevron).not.toBeNull();
    expect(chevron[1]).toMatch(/flex:\s*0\s+0\s+auto/);
    // Hidden at rest so every sortable header can carry one.
    expect(chevron[1]).toMatch(/opacity:\s*0/);
  });

  test("the chevron appears on hover, the active sort and descending order", () => {
    expect.hasAssertions();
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
