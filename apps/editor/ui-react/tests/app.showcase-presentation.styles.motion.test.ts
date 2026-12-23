import { describe, expect, test } from "vitest";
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
  };

describe("showcase note-card motion", () => {
  test("the front and back faces cross-fade", () => {
    expect.hasAssertions();

    const face = requireMatch(
      /\n\.showcase-card-face\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(face).not.toBeNull();
    expect(face[1]).toMatch(/transition:\s*opacity/);
  });

  test("reduced motion stops the swap cross-fade", () => {
    expect.hasAssertions();

    const block = requireMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(
      /\.showcase-card-face\s*\{[^}]*transition:\s*none/,
    );
  });

  test("reduced motion lands the proof frame without the sweep", () => {
    expect.hasAssertions();

    const block = requireMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/\.showcase-reorder-cell::before/);
    expect(block[1]).toMatch(/\.showcase-reorder-cell::after/);
    expect(block[1]).toMatch(/transition:\s*none/);
  });
});

describe("showcase drill breadcrumb", () => {
  test("the trail keeps a gap from the filter bar's rule", () => {
    expect.hasAssertions();

    const breadcrumb = requireMatch(
      /\n\.showcase-breadcrumb\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(breadcrumb).not.toBeNull();
    expect(breadcrumb[1]).toMatch(/margin:\s*12px\s+0\s+16px/);
  });
});
