import { describe, expect, test } from "vitest";
import scenariosModule from "./app.showcase-presentation.styles.focus.scenarios";

const { flipCases, frameCases, ruleCases } = scenariosModule,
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

describe("showcase note-card flip control", () => {
  registerCases(flipCases);
});

describe("showcase focus: proof frame", () => {
  describe("keyboard focus rules the item instead of drawing a frame ring", () => {
    registerCases(ruleCases);
  });

  registerCases(frameCases);
});
