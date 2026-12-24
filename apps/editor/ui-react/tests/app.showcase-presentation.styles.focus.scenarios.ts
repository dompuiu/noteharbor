import { expect } from "vitest";
import stylesSourceModule from "./support/styles-source";

const { styles } = stylesSourceModule,
  requireMatch = function requireMatch(
    pattern: Readonly<RegExp>,
  ): readonly string[] {
    const match = styles.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${pattern.source}`);
    }

    return match;
  },
  flipPinsBottomRight = function flipPinsBottomRight(): void {
    const flip = requireMatch(
      /\n\.showcase-card-flip\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(flip).not.toBeNull();
    expect(flip[1]).toMatch(/position:\s*absolute/);
    expect(flip[1]).toMatch(/right:\s*8px/);
    expect(flip[1]).toMatch(/bottom:\s*8px/);
  },
  focusRulesWithoutRing = function focusRulesWithoutRing(): void {
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell:has\(:focus-visible\)\s*\{[^}]*box-shadow:\s*inset 0 0 0 2px var\(--accent\)/,
    );
    expect(styles).not.toMatch(/\.showcase-cell-marks/);
  },
  focusDrawsTwoRules = function focusDrawsTwoRules(): void {
    const top = requireMatch(
        /\n\.showcase-reorder-cell::before\s*\{(?<declarations>[^}]*)\}/,
      ),
      bottom = requireMatch(
        /\n\.showcase-reorder-cell::after\s*\{(?<declarations>[^}]*)\}/,
      );

    expect(top).not.toBeNull();
    expect(bottom).not.toBeNull();
    expect(top[1]).toMatch(/border-top:\s*2px solid var\(--accent\)/);
    expect(bottom[1]).toMatch(/border-bottom:\s*2px solid var\(--accent\)/);
  },
  topRuleFollowsCorners = function topRuleFollowsCorners(): void {
    const rule = requireMatch(
        /\n\.showcase-reorder-cell::before\s*\{(?<declarations>[^}]*)\}/,
      ),
      hover = requireMatch(
        /\.showcase-reorder-cell:hover::before\s*\{(?<declarations>[^}]*)\}/,
      );

    expect(rule).not.toBeNull();
    expect(hover).not.toBeNull();
    expect(rule[1]).toMatch(
      /border-radius:\s*var\(--radius-md\) var\(--radius-md\) 0 0/,
    );
    expect(rule[1]).toMatch(/clip-path:\s*inset\(0 100% 0 0\)/);
    expect(hover[1]).toMatch(/clip-path:\s*inset\(0 0 0 0\)/);
  },
  bottomRuleSweepsOtherWay = function bottomRuleSweepsOtherWay(): void {
    const bottom = requireMatch(
      /\n\.showcase-reorder-cell::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bottom).not.toBeNull();
    expect(bottom[1]).toMatch(/bottom:\s*0/);
    expect(bottom[1]).toMatch(
      /border-radius:\s*0 0 var\(--radius-md\) var\(--radius-md\)/,
    );
    expect(bottom[1]).toMatch(/clip-path:\s*inset\(0 0 0 100%\)/);
  },
  cardFocusCompletesFrame = function cardFocusCompletesFrame(): void {
    const frame = requireMatch(
      /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::before,\s*\n?\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(frame).not.toBeNull();
    expect(frame[1]).toMatch(/clip-path:\s*inset\(0 0 0 0\)/);
  },
  frameBelongsToCardBody = function frameBelongsToCardBody(): void {
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell:has\(:focus-visible\)::/,
    );
  },
  catalogCodeTurnsAccent = function catalogCodeTurnsAccent(): void {
    const code = requireMatch(
      /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)\s+\.showcase-catalog-code\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(code).not.toBeNull();
    expect(code[1]).toMatch(/color:\s*var\(--accent-strong\)/);
  },
  innerCardPaintsNoRing = function innerCardPaintsNoRing(): void {
    const rule = requireMatch(
      /\.showcase-reorder-cell \.showcase-card:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/background:\s*transparent/);
    expect(rule[1]).toMatch(/box-shadow:\s*none/);
  },
  groupingKeepsSingleFrame = function groupingKeepsSingleFrame(): void {
    expect(styles).not.toMatch(
      /\.showcase-card--grouping\s*\{[^}]*box-shadow:\s*inset 3px 0 0/,
    );
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell \.showcase-card--grouping:focus-visible/,
    );
  },
  ownershipFooterMarksRow = function ownershipFooterMarksRow(): void {
    const rule = requireMatch(
      /\n\.showcase-card-state--footer:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/box-shadow:\s*inset 0 2px 0 var\(--accent\)/);
    expect(rule[1]).toMatch(/background:\s*var\(--accent-soft\)/);
    expect(rule[1]).toMatch(/outline:\s*none/);
    // No semantic fill: focus is a red marker, never a button ground.
    expect(rule[1]).not.toMatch(
      /background:\s*var\(--(?:success|accent-strong)\)/,
    );
  },
  ownedFooterKeepsColor = function ownedFooterKeepsColor(): void {
    const rule = requireMatch(
      /\n\.showcase-card-state--owned\.showcase-card-state--footer:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/color:\s*var\(--success\)/);
    expect(rule[1]).toMatch(/box-shadow:\s*inset 0 2px 0 var\(--accent\)/);
    expect(rule[1]).not.toMatch(/background:\s*var\(--success\)/);
  },
  flipCases = [
    {
      scenario: flipPinsBottomRight,
      title: "the flip control pins to the image's bottom-right corner",
    },
  ],
  ruleCases = [
    {
      scenario: focusRulesWithoutRing,
      title: "keyboard focus rules the item instead of drawing a frame ring",
    },
    {
      scenario: focusDrawsTwoRules,
      title: "keyboard focus draws the proof frame's two rules",
    },
  ],
  frameCases = [
    {
      scenario: topRuleFollowsCorners,
      title: "the top rule follows the cell's rounded corners",
    },
    {
      scenario: bottomRuleSweepsOtherWay,
      title:
        "the bottom rule mirrors the corner radius and sweeps the other way",
    },
    {
      scenario: cardFocusCompletesFrame,
      title: "card focus holds the top rule and completes the bottom rule",
    },
    {
      scenario: frameBelongsToCardBody,
      title:
        "the frame belongs to the card body, not the cell's other controls",
    },
    {
      scenario: catalogCodeTurnsAccent,
      title: "the catalog code turns accent while the card holds focus",
    },
    {
      scenario: innerCardPaintsNoRing,
      title: "the inner card never paints a second ring or wash",
    },
    {
      scenario: groupingKeepsSingleFrame,
      title: "the grouping keeps the cell's single frame, never a spine",
    },
    {
      scenario: ownershipFooterMarksRow,
      title:
        "the ownership footer marks its row instead of tracing a second edge",
    },
    {
      scenario: ownedFooterKeepsColor,
      title: "the owned footer keeps its state colour while focused",
    },
  ],
  scenarios = { flipCases, frameCases, ruleCases };

export default scenarios;
