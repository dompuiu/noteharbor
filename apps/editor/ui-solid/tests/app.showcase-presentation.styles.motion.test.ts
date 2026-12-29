import { describe, expect, test } from "vitest";
import scenariosModule from "./app.showcase-presentation.styles.motion.scenarios";

const { breadcrumbCases, motionCases } = scenariosModule,
  registerCases = function registerCases(
    cases: readonly {
      readonly scenario: () => void;
      readonly title: string;
    }[],
  ): void {
    test.each(cases)(
      "$title",
      ({ scenario }: { readonly scenario: () => void }) => {
        expect.hasAssertions();

        scenario();
      },
    );
  };

describe("showcase note-card motion", () => {
  registerCases(motionCases);
});

describe("showcase drill breadcrumb", () => {
  registerCases(breadcrumbCases);
});
