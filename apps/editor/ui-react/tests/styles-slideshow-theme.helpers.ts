import { expect } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch, styles } = stylesSupport,
  overlayChromeRules = [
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
  ],
  overlayHoverRules = [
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
  ],
  verifyTheRoomOwnsSelectionCaretAndPart1 =
    function verifyTheRoomOwnsSelectionCaretAndPart1(): void {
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
    },
  verifyTheRoomOwnsSelectionCaretAndPart2 =
    function verifyTheRoomOwnsSelectionCaretAndPart2(): void {
      expectCssBlock(
        /\.slideshow-screen--overlay,\s*\n\.image-popover-overlay\s*\{\s*scrollbar-width:\s*thin;\s*\n\s*scrollbar-color:(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [/var\(--on-dark-border-strong\)\s*transparent/],
          },
        ],
      );
    },
  verifyTheRoomOwnsSelectionCaretAnd =
    function verifyTheRoomOwnsSelectionCaretAnd(): void {
      verifyTheRoomOwnsSelectionCaretAndPart1();
      verifyTheRoomOwnsSelectionCaretAndPart2();
    },
  verifyTheSlideshowGradeWearsTheTablePart1 =
    function verifyTheSlideshowGradeWearsTheTablePart1(): void {
      expectCssBlock(/\.slide-grade\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /border-radius:\s*var\(--radius-pill\)/,
            /font-variant-numeric:\s*tabular-nums/,
          ],
        },
      ]);
    },
  verifyTheSlideshowGradeWearsTheTablePart2 =
    function verifyTheSlideshowGradeWearsTheTablePart2(): void {
      expectCssBlock(/\.slide-grade--unc\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /color:\s*var\(--success\)/,
            /background:\s*var\(--success-bg\)/,
          ],
        },
      ]);
    },
  verifyTheSlideshowGradeWearsTheTablePart3 =
    function verifyTheSlideshowGradeWearsTheTablePart3(): void {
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
    },
  verifyTheSlideshowGradeWearsTheTable =
    function verifyTheSlideshowGradeWearsTheTable(): void {
      verifyTheSlideshowGradeWearsTheTablePart1();
      verifyTheSlideshowGradeWearsTheTablePart2();
      verifyTheSlideshowGradeWearsTheTablePart3();
    },
  verifyOverlayRules = function verifyOverlayRules(
    rules: readonly (readonly Readonly<RegExp>[])[],
  ): void {
    for (const [pattern, assertion] of rules) {
      const rule = requireMatch(pattern);

      expect(rule, pattern.source).not.toBeNull();
      expect(rule[1], pattern.source).toMatch(assertion);
    }
  },
  verifyTheOverlayChromeUsesTheApp =
    function verifyTheOverlayChromeUsesTheApp(): void {
      verifyOverlayRules(overlayChromeRules);
    },
  verifyTheOverlayHoverStatesUseThe =
    function verifyTheOverlayHoverStatesUseThe(): void {
      verifyOverlayRules(overlayHoverRules);
    },
  verifyTheSlideshowPanelKeepsItsDeepPart1 =
    function verifyTheSlideshowPanelKeepsItsDeepPart1(): void {
      expect(styles).toMatch(
        /--shadow-room:\s*0 30px 80px rgba\(0,\s*0,\s*0,\s*0\.36\)/,
      );

      const panel = requireMatch(
        /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(panel).not.toBeNull();
      expect(panel[1]).toMatch(/box-shadow:\s*var\(--shadow-room\)/);
    },
  verifyTheSlideshowPanelKeepsItsDeepPart2 =
    function verifyTheSlideshowPanelKeepsItsDeepPart2(): void {
      const content = requireMatch(
        /\.image-popover-content\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(content).not.toBeNull();
      expect(content[1]).toMatch(/box-shadow:\s*var\(--shadow-room-content\)/);
    },
  verifyTheSlideshowPanelKeepsItsDeep =
    function verifyTheSlideshowPanelKeepsItsDeep(): void {
      verifyTheSlideshowPanelKeepsItsDeepPart1();
      verifyTheSlideshowPanelKeepsItsDeepPart2();
    },
  moduleExports = {
    verifyTheOverlayChromeUsesTheApp,
    verifyTheOverlayHoverStatesUseThe,
    verifyTheRoomOwnsSelectionCaretAnd,
    verifyTheSlideshowGradeWearsTheTable,
    verifyTheSlideshowPanelKeepsItsDeep,
  };

export default moduleExports;
