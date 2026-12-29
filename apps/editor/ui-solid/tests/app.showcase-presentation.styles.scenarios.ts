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
  requireLastMatch = function requireLastMatch(
    matches: readonly (readonly string[])[],
  ): readonly string[] {
    const match = matches.at(-1);

    if (!match) {
      throw new Error("Expected a stylesheet rule to match");
    }

    return match;
  },
  emptyBoxIsDashed = function emptyBoxIsDashed(): void {
    const box = requireMatch(
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/border:\s*2px\s+dashed/);
    expect(box[1]).toMatch(/text-align:\s*center/);
  },
  emptyBoxStacksColumn = function emptyBoxStacksColumn(): void {
    const box = requireMatch(
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/display:\s*flex/);
    expect(box[1]).toMatch(/flex-direction:\s*column/);
  },
  emptyBoxCentersContent = function emptyBoxCentersContent(): void {
    const box = requireMatch(
      /\n\.showcase-empty-box\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(box).not.toBeNull();
    expect(box[1]).toMatch(/align-items:\s*center/);
    expect(box[1]).toMatch(/justify-content:\s*center/);
    expect(box[1]).toMatch(/gap:\s*\d/);
  },
  filteredEmptyIsQuiet = function filteredEmptyIsQuiet(): void {
    const quiet = requireMatch(
      /\n\.showcase-empty-box--quiet\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(quiet).not.toBeNull();
    expect(quiet[1]).not.toMatch(/dashed/);
    expect(quiet[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
  },
  addAffordancesAreGhosts = function addAffordancesAreGhosts(): void {
    const ghost = requireMatch(
      /\n\.showcase-ghost-add\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(ghost).not.toBeNull();
    expect(ghost[1]).toMatch(/border:\s*1px solid var\(--border-soft\)/);
    expect(ghost[1]).toMatch(/background:\s*var\(--surface\)/);
    expect(ghost[1]).toMatch(/flex-direction:\s*column/);
    expect(ghost[1]).not.toMatch(/dashed/);
  },
  ghostPlusFillsRedOnHover = function ghostPlusFillsRedOnHover(): void {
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
  },
  variantsReadAsBars = function variantsReadAsBars(): void {
    const bars = requireMatch(
      /\.showcase-ghost-add--bar,\s*\n\.showcase-ghost-add--centered\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bars).not.toBeNull();
    expect(bars[1]).toMatch(/flex-direction:\s*row/);
    expect(bars[1]).toMatch(/min-height:\s*56px/);
    expect(bars[1]).toMatch(/text-align:\s*left/);
  },
  centeredBarMatchesWidth = function centeredBarMatchesWidth(): void {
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
  },
  scenarioCases = [
    {
      scenario: emptyBoxIsDashed,
      title: "the empty box is a dashed container with centered copy",
    },
    {
      scenario: emptyBoxStacksColumn,
      title: "the empty box stacks its copy and action in a column",
    },
    {
      scenario: emptyBoxCentersContent,
      title: "the empty box middle-centers its copy and action",
    },
    {
      scenario: filteredEmptyIsQuiet,
      title: "a filtered empty level is a quiet notice, not a dashed drop zone",
    },
    {
      scenario: addAffordancesAreGhosts,
      title:
        "the add affordances are flat ghost surfaces, not dashed placeholders",
    },
    {
      scenario: ghostPlusFillsRedOnHover,
      title: "the ghost plus sits in a circle and fills red on hover",
    },
    {
      scenario: variantsReadAsBars,
      title: "the root and empty-state variants read as one-line bars",
    },
    {
      scenario: centeredBarMatchesWidth,
      title: "the centered ghost bar matches the empty-state button width",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
