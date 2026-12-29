/* oxlint-disable eslint/complexity, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Focus coverage scenarios share DOM fixtures. */
import { describe, expect, test } from "vitest";
import domTypeGuards from "../../src/lib/dom-guards";
import showcaseGridFocusModule from "../../src/lib/showcase-grid-focus";

const { listShowcaseStops, parseShowcaseNodeIdSelector } =
    showcaseGridFocusModule,
  HUGE_ID_DIGITS = 400,
  expectNonHtmlCandidateIgnored =
    function expectNonHtmlCandidateIgnored(): void {
      const root = document.createElement("div"),
        svgCard = document.createElementNS("http://www.w3.org/2000/svg", "g");
      svgCard.setAttribute("class", "showcase-card");
      root.append(svgCard);
      document.body.append(root);

      expect(root.querySelectorAll(".showcase-card")).toHaveLength(1);
      expect(
        listShowcaseStops(domTypeGuards.requireElement(root)),
      ).toStrictEqual([]);

      root.remove();
    },
  expectNonFiniteIdsIgnored = function expectNonFiniteIdsIgnored(): void {
    const root = document.createElement("div"),
      card = document.createElement("div");
    card.setAttribute("class", "showcase-card");
    card.dataset.showcaseNodeId = "Infinity";
    root.append(card);
    document.body.append(root);

    const stops = listShowcaseStops(domTypeGuards.requireElement(root));

    expect(stops).toHaveLength(1);
    expect(stops[0]?.nodeId).toBeUndefined();

    const hugeSelector = `.showcase-card[data-showcase-node-id="${"9".repeat(
      HUGE_ID_DIGITS,
    )}"]`;

    expect(parseShowcaseNodeIdSelector(hugeSelector)).toBeUndefined();

    root.remove();
  };

describe("showcase grid focus coverage", () => {
  test("ignores non-HTML candidates and non-finite node ids", () => {
    expect.hasAssertions();

    expectNonHtmlCandidateIgnored();
    expectNonFiniteIdsIgnored();
  });
});
