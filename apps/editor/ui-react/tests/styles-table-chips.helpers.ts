import { expect } from "vitest";
import stylesSupport from "./styles-support";

const {
    expectCssBlock,
    expectStyleMatches,
    expectStyleNotMatches,
    requireMatch,
    styles,
  } = stylesSupport,
  verifyTagSuggestionsUseTheFilterChipPart1 =
    function verifyTagSuggestionsUseTheFilterChipPart1(): void {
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
    },
  verifyTagSuggestionsUseTheFilterChipPart2 =
    function verifyTagSuggestionsUseTheFilterChipPart2(): void {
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
    },
  verifyTagSuggestionsUseTheFilterChip =
    function verifyTagSuggestionsUseTheFilterChip(): void {
      verifyTagSuggestionsUseTheFilterChipPart1();
      verifyTagSuggestionsUseTheFilterChipPart2();
    },
  verifyTheHeaderBandLeavesAlignmentAnd =
    function verifyTheHeaderBandLeavesAlignmentAnd(): void {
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
    },
  verifyFilterChipsWearTheTagFamilyPart1 =
    function verifyFilterChipsWearTheTagFamilyPart1(): void {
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
      expectCssBlock(
        /\.table-filter-facet-label\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/color:\s*var\(--text-muted\)/] }],
      );
    },
  verifyFilterChipsWearTheTagFamilyPart2 =
    function verifyFilterChipsWearTheTagFamilyPart2(): void {
      expectCssBlock(
        /\.table-filter-chip--negated\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/var\(--danger\)/] }],
      );

      expect(styles.indexOf(".table-filter-chip {")).toBeLessThan(
        styles.indexOf(".table-filter-chip--negated {"),
      );
    },
  verifyFilterChipsWearTheTagFamily =
    function verifyFilterChipsWearTheTagFamily(): void {
      verifyFilterChipsWearTheTagFamilyPart1();
      verifyFilterChipsWearTheTagFamilyPart2();
    },
  verifyKeyboardFocusOnAChipCrossPart1 =
    function verifyKeyboardFocusOnAChipCrossPart1(): void {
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
    },
  verifyKeyboardFocusOnAChipCrossPart2 =
    function verifyKeyboardFocusOnAChipCrossPart2(): void {
      expectCssBlock(
        /\.table-filter-chip-remove:focus-visible\s*\{\s*outline:\s*2px solid var\(--tag-text\)/,
      );
    },
  verifyKeyboardFocusOnAChipCross =
    function verifyKeyboardFocusOnAChipCross(): void {
      verifyKeyboardFocusOnAChipCrossPart1();
      verifyKeyboardFocusOnAChipCrossPart2();
    },
  verifyEditingAFilterChipRingsThePart1 =
    function verifyEditingAFilterChipRingsThePart1(): void {
      expectCssBlock(
        /^\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            group: 1,
            patterns: [/height:\s*22px/, /border-radius:\s*6px 0 0 6px/],
          },
        ],
      );
    },
  verifyEditingAFilterChipRingsThePart2 =
    function verifyEditingAFilterChipRingsThePart2(): void {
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
    },
  verifyEditingAFilterChipRingsThePart3 =
    function verifyEditingAFilterChipRingsThePart3(): void {
      expectStyleMatches([
        /\.table-filter-chip \.table-filter-chip-value:focus-visible\s*\{\s*outline:\s*none/,
      ]);
    },
  verifyEditingAFilterChipRingsThe =
    function verifyEditingAFilterChipRingsThe(): void {
      verifyEditingAFilterChipRingsThePart1();
      verifyEditingAFilterChipRingsThePart2();
      verifyEditingAFilterChipRingsThePart3();
    },
  verifyTheChipRowSMetricsPart1 =
    function verifyTheChipRowSMetricsPart1(): void {
      expectCssBlock(/\.table-filter-unit\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/height:\s*24px/, /gap:\s*5px/] },
      ]);
      expectCssBlock(/\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/height:\s*24px/] },
      ]);
      expectCssBlock(
        /\.table-filter-facet-label\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/font-size:\s*0\.75rem/, /font-weight:\s*650/],
          },
        ],
      );
    },
  verifyTheChipRowSMetricsPart2 =
    function verifyTheChipRowSMetricsPart2(): void {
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
    },
  verifyTheChipRowSMetrics = function verifyTheChipRowSMetrics(): void {
    verifyTheChipRowSMetricsPart1();
    verifyTheChipRowSMetricsPart2();
  },
  moduleExports = {
    verifyEditingAFilterChipRingsThe,
    verifyFilterChipsWearTheTagFamily,
    verifyKeyboardFocusOnAChipCross,
    verifyTagSuggestionsUseTheFilterChip,
    verifyTheChipRowSMetrics,
    verifyTheHeaderBandLeavesAlignmentAnd,
  };

export default moduleExports;
