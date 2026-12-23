import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";
// `jsdom` cannot evaluate `prefers-reduced-motion`, so the note card's swap
// Motion is pinned here over the stylesheet source: the two faces cross-fade,
// And the reduced-motion block drops that transition (presentation spec §8).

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
  requireLastMatch = function requireLastMatch(
    matches: readonly (readonly string[])[],
  ): readonly string[] {
    const match = matches.at(-1);

    if (!match) {
      throw new Error("Expected a stylesheet rule to match");
    }

    return match;
  };

describe("showcase empty-state styles", () => {
  test("the empty box is a dashed container with centered copy", () => {
    expect.hasAssertions();

    const box = requireMatch(
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/border:\s*2px\s+dashed/);
    expect(box[1]).toMatch(/text-align:\s*center/);
  });

  test("the empty box stacks its copy and action in a column", () => {
    expect.hasAssertions();

    const box = requireMatch(
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/display:\s*flex/);
    expect(box[1]).toMatch(/flex-direction:\s*column/);
  });

  test("the empty box middle-centers its copy and action", () => {
    expect.hasAssertions();

    const box = requireMatch(
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/align-items:\s*center/);
    expect(box[1]).toMatch(/justify-content:\s*center/);
    expect(box[1]).toMatch(/gap:\s*\d/);
  });

  test("a filtered empty level is a quiet notice, not a dashed drop zone", () => {
    expect.hasAssertions();

    const quiet = requireMatch(
      /\n\.showcase-empty-box--quiet\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(quiet).not.toBeNull();
    expect(quiet[1]).not.toMatch(/dashed/);
    expect(quiet[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
  });

  test("the add affordances are flat ghost surfaces, not dashed placeholders", () => {
    expect.hasAssertions();

    const ghost = requireMatch(
      /\n\.showcase-ghost-add\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(ghost).not.toBeNull();
    expect(ghost[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
    expect(ghost[1]).toMatch(/background:\s*var\(--surface\)/);
    expect(ghost[1]).toMatch(/flex-direction:\s*column/);
    expect(ghost[1]).not.toMatch(/dashed/);
  });

  test("the ghost plus sits in a circle and fills red on hover", () => {
    expect.hasAssertions();

    const plus = requireMatch(
      /\n\.showcase-ghost-add-plus\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(plus).not.toBeNull();
    expect(plus[1]).toMatch(/width:\s*34px/);
    expect(plus[1]).toMatch(/height:\s*34px/);
    expect(plus[1]).toMatch(/border-radius:\s*50%/);
    expect(styles).toMatch(
      /\.showcase-ghost-add:hover \.showcase-ghost-add-plus\s*\{[^}]*background:\s*var\(--accent-strong\)/,
    );
  });

  test("the root and empty-state variants read as one-line bars", () => {
    expect.hasAssertions();

    const bars = requireMatch(
      /\.showcase-ghost-add--bar,\s*\n\.showcase-ghost-add--centered\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bars).not.toBeNull();
    expect(bars[1]).toMatch(/flex-direction:\s*row/);
    expect(bars[1]).toMatch(/min-height:\s*56px/);
    expect(bars[1]).toMatch(/text-align:\s*left/);
  });

  test("the centered ghost bar matches the empty-state button width", () => {
    expect.hasAssertions();

    const centered = requireLastMatch(
      styles
        .matchAll(
          /\n\.showcase-ghost-add--centered\s*\{(?<declarations>[^}]*)\}/g,
        )
        .toArray(),
    );

    expect(centered[1]).toMatch(/max-width:\s*320px/);
    expect(centered[1]).toMatch(/margin:\s*0\s+auto/);
    expect(centered[1]).toMatch(/justify-content:\s*center/);
    expect(centered[1]).toMatch(/text-align:\s*center/);
  });
});
