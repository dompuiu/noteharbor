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
  facesCrossFade = function facesCrossFade(): void {
    const face = requireMatch(
      /\n\.showcase-card-face\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(face).not.toBeNull();
    expect(face[1]).toMatch(/transition:\s*opacity/);
  },
  reducedMotionStopsFade = function reducedMotionStopsFade(): void {
    const block = requireMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(
      /\.showcase-card-face\s*\{[^}]*transition:\s*none/,
    );
  },
  reducedMotionLandsFrame = function reducedMotionLandsFrame(): void {
    const block = requireMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/\.showcase-reorder-cell::before/);
    expect(block[1]).toMatch(/\.showcase-reorder-cell::after/);
    expect(block[1]).toMatch(/transition:\s*none/);
  },
  breadcrumbKeepsGap = function breadcrumbKeepsGap(): void {
    const breadcrumb = requireMatch(
      /\n\.showcase-breadcrumb\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(breadcrumb).not.toBeNull();
    expect(breadcrumb[1]).toMatch(/margin:\s*12px\s+0\s+16px/);
  },
  motionCases = [
    { scenario: facesCrossFade, title: "the front and back faces cross-fade" },
    {
      scenario: reducedMotionStopsFade,
      title: "reduced motion stops the swap cross-fade",
    },
    {
      scenario: reducedMotionLandsFrame,
      title: "reduced motion lands the proof frame without the sweep",
    },
  ],
  breadcrumbCases = [
    {
      scenario: breadcrumbKeepsGap,
      title: "the trail keeps a gap from the filter bar's rule",
    },
  ],
  scenarios = { breadcrumbCases, motionCases };

export default scenarios;
