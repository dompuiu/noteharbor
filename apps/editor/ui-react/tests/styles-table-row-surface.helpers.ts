import { expect } from "vitest";
import stylesSupport from "./styles-support";

const {
    expectCssBlock,
    expectStyleMatches,
    expectStyleNotMatches,
    requireMatch,
    styles,
  } = stylesSupport,
  verifyASelectedRowKeepsItsTintPart1 =
    function verifyASelectedRowKeepsItsTintPart1(): void {
      expectCssBlock(
        /\.table-row-link--selected:hover > td,[\s\S]*?\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 0,
            patterns: [
              /:focus-visible/,
              /\.table-row-link--focus-within/,
              /\.table-row-link--active/,
            ],
          },
          {
            group: 1,
            patterns: [/background-color:\s*var\(--row-selected\)/],
          },
        ],
      );
    },
  verifyASelectedRowKeepsItsTintPart2 =
    function verifyASelectedRowKeepsItsTintPart2(): void {
      expectCssBlock(
        /\.table-row-link--selected:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
        [
          { group: 0, patterns: [/\.table-row-link--active/] },
          {
            group: 1,
            patterns: [
              /background-color:\s*var\(--surface\)/,
              /linear-gradient\(var\(--row-selected\)/,
            ],
          },
        ],
      );
    },
  verifyASelectedRowKeepsItsTint =
    function verifyASelectedRowKeepsItsTint(): void {
      verifyASelectedRowKeepsItsTintPart1();
      verifyASelectedRowKeepsItsTintPart2();
    },
  verifyThePinnedCellsPaintOneTint =
    function verifyThePinnedCellsPaintOneTint(): void {
      const pinned = requireMatch(
        /\.table-row-link:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      );

      expect(pinned).not.toBeNull();
      expect(pinned[1]).toMatch(/background-color:\s*var\(--surface\)/);
      expect(pinned[1]).toMatch(
        /linear-gradient\(var\(--accent-soft\),\s*var\(--accent-soft\)\)/,
      );
      expect(pinned[1]).not.toMatch(/--row-zebra/);

      // No state-specific pinned rule may reintroduce the stripe.
      expect(styles).not.toMatch(
        /\.table-row-link--zebra:hover > \.table-sticky-cell/,
      );
    },
  verifyTheSelectedEdgeSitsOnThePart1 =
    function verifyTheSelectedEdgeSitsOnThePart1(): void {
      expectCssBlock(/td\.drag-cell\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/position:\s*sticky/] },
      ]);
    },
  verifyTheSelectedEdgeSitsOnThePart2 =
    function verifyTheSelectedEdgeSitsOnThePart2(): void {
      expectCssBlock(
        /\.table-row-link--selected > td\.drag-cell::before,[\s\S]*?\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /content:\s*""/,
              /position:\s*absolute/,
              /inset:\s*0/,
              /z-index:\s*1/,
              /pointer-events:\s*none/,
            ],
          },
        ],
      );
    },
  verifyTheSelectedEdgeSitsOnThePart3 =
    function verifyTheSelectedEdgeSitsOnThePart3(): void {
      expectCssBlock(
        /\.table-row-link--selected > td\.drag-cell::before\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /linear-gradient\(var\(--accent\),\s*var\(--accent\)\)\s*left\s*\/\s*3px\s+100%/,
            ],
          },
        ],
      );
      expectStyleNotMatches([
        /\.table-row-link--selected > td\.drag-cell::after/,
      ]);
    },
  verifyTheSelectedEdgeSitsOnThePart4 =
    function verifyTheSelectedEdgeSitsOnThePart4(): void {
      expectStyleMatches([
        /\.table-sticky-cell\.table-sticky-end::after\s*\{[^}]*right:\s*0;[^}]*width:\s*1px;[^}]*background:\s*var\(--border-soft\)/,
      ]);
      expectStyleNotMatches([
        /\.table-sticky-cell::after\s*\{/,
        /\.table-sticky-lead/,
      ]);
    },
  verifyTheSelectedEdgeSitsOnThe =
    function verifyTheSelectedEdgeSitsOnThe(): void {
      verifyTheSelectedEdgeSitsOnThePart1();
      verifyTheSelectedEdgeSitsOnThePart2();
      verifyTheSelectedEdgeSitsOnThePart3();
      verifyTheSelectedEdgeSitsOnThePart4();
    },
  verifyTheRowCheckboxDrawsFocusAsPart1 =
    function verifyTheRowCheckboxDrawsFocusAsPart1(): void {
      expectCssBlock(
        /\.table-sticky-cell\.align-center > input\[type="checkbox"\]\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/clip-path:\s*inset\(0 round 4px\)/, /z-index:\s*1/],
          },
        ],
      );
    },
  verifyTheRowCheckboxDrawsFocusAsPart2 =
    function verifyTheRowCheckboxDrawsFocusAsPart2(): void {
      expectCssBlock(
        /\.table-sticky-cell\.align-center:has\(> input\[type="checkbox"\]\)\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/line-height:\s*0/, /cursor:\s*pointer/],
          },
        ],
      );
      expectCssBlock(
        /\.table-sticky-cell\.align-center > input\[type="checkbox"\]:focus-visible\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/outline:\s*none/] }],
      );
    },
  verifyTheRowCheckboxDrawsFocusAsPart3 =
    function verifyTheRowCheckboxDrawsFocusAsPart3(): void {
      expectCssBlock(
        /\.table-sticky-cell\.align-center:has\(\s*>\s*input\[type="checkbox"\]:focus-visible\s*\)::before\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /position:\s*absolute/,
              /background:\s*var\(--accent-halo\)/,
              /pointer-events:\s*none/,
            ],
          },
        ],
      );
    },
  verifyTheRowCheckboxDrawsFocusAs =
    function verifyTheRowCheckboxDrawsFocusAs(): void {
      verifyTheRowCheckboxDrawsFocusAsPart1();
      verifyTheRowCheckboxDrawsFocusAsPart2();
      verifyTheRowCheckboxDrawsFocusAsPart3();
    },
  verifyTheBulkBarFloatsOverThePart1 =
    function verifyTheBulkBarFloatsOverThePart1(): void {
      expectStyleMatches([
        /\.table-shell\s*\{[^}]*position:\s*relative/,
        /\.table-shell\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column/,
      ]);
      expectCssBlock(/\.table-bulk-bar\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /position:\s*absolute/,
            /bottom:/,
            /left:\s*50%/,
            /transform:\s*translateX\(-50%\)/,
          ],
        },
      ]);
    },
  verifyTheBulkBarFloatsOverThePart2 =
    function verifyTheBulkBarFloatsOverThePart2(): void {
      expectCssBlock(
        /\.table-bulk-bar-separator\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/width:\s*1px/] }],
      );
      expectCssBlock(
        /\.table-bulk-bar \.table-bulk-bar-clear\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/width:\s*30px/, /padding:\s*0/] }],
      );
    },
  verifyTheBulkBarFloatsOverThe =
    function verifyTheBulkBarFloatsOverThe(): void {
      verifyTheBulkBarFloatsOverThePart1();
      verifyTheBulkBarFloatsOverThePart2();
    },
  moduleExports = {
    verifyASelectedRowKeepsItsTint,
    verifyTheBulkBarFloatsOverThe,
    verifyThePinnedCellsPaintOneTint,
    verifyTheRowCheckboxDrawsFocusAs,
    verifyTheSelectedEdgeSitsOnThe,
  };

export default moduleExports;
