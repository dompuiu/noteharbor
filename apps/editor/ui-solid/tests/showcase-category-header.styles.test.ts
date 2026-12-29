import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";

// The section header reserves a gutter on the right for its `⋯` menu, but the
// Rule that closes the title block belongs to the whole section: it crosses
// That gutter instead of stopping at the menu. The gutter is one custom
// Property so the header and the rule can never drift apart.

const { styles } = stylesSourceModule,
  requireMatch = function requireMatch(
    pattern: Readonly<RegExp>,
  ): RegExpMatchArray {
    const match = styles.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${pattern.source}`);
    }

    return match;
  },
  expectTitleRuleAcrossGutter = function expectTitleRuleAcrossGutter(): void {
    const gutter = requireMatch(/--showcase-category-menu-gutter:\s*36px/);

    expect(gutter).not.toBeNull();
    expect(styles).toMatch(
      /padding-right:\s*var\(--showcase-category-menu-gutter\)/,
    );

    {
      const rule = requireMatch(
        /\.showcase-category-rule\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(rule).not.toBeNull();
      expect(rule[1]).toMatch(/align-self:\s*stretch/);
      expect(rule[1]).toMatch(
        /margin-right:\s*calc\(-1\s*\*\s*var\(--showcase-category-menu-gutter\)\)/,
      );
    }
  };

describe("showcase category header", () => {
  test("the title rule reaches the section's right edge across the menu gutter", () => {
    expect.hasAssertions();

    expectTitleRuleAcrossGutter();
  });
});
