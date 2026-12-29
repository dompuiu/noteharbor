import { describe, expect, test } from "vitest";
import scenariosModule from "./app.showcase-presentation.styles.scenarios";

const { scenarioCases } = scenariosModule,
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

describe("showcase empty-state styles", () => {
  registerCases(scenarioCases);
});
