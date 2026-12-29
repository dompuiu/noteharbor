import { describe, expect, test, vi } from "vitest";
import { renderHook } from "../support/solid-testing-library";
import runWithSetupModule from "../support/run-with-setup";
import showcaseShortcutsSupport from "./use-showcase-shortcuts.support";
import useShowcaseShortcuts from "../../src/lib/use-showcase-shortcuts";

const {
    OUT_OF_RANGE_CARD_INDEX,
    key,
    pressIgnoredNavigationKeys,
    pressKeyFocus,
    renderShortcuts,
    setupTest,
    setupTwoCardShortcuts,
  } = showcaseShortcutsSupport,
  verifyCardNavigation = function verifyCardNavigation(): void {
    const { first, result, second } = setupTwoCardShortcuts();

    pressKeyFocus("h", first);
    pressKeyFocus("Home", first);
    pressKeyFocus("End", second);
    pressKeyFocus("ArrowLeft", first);
    pressKeyFocus("PageDown", second);
    pressKeyFocus("PageUp", first);

    result.current.focusCardAt(OUT_OF_RANGE_CARD_INDEX);

    expect(second).toHaveFocus();
  },
  verifyMissingCardsNavigation = function verifyMissingCardsNavigation(): void {
    const empty = document.createElement("section");
    document.body.append(empty);
    {
      const { result } = renderShortcuts({
        nodesRef: { current: [] },
        sectionRef: { current: empty },
      });

      pressIgnoredNavigationKeys();
      result.current.focusCardAt(0);
    }

    expect(document.activeElement).toBe(document.body);
  },
  verifyMissingSectionNavigation =
    function verifyMissingSectionNavigation(): void {
      const { result } = renderHook(() => {
        const returnValue = useShowcaseShortcuts({
          drillDepth: 0,
          enabled: true,
          nodesRef: { current: [] },
          onAddAfter: vi.fn<() => void>(),
          onNavigateUp: vi.fn<() => void>(),
          onShowHelp: vi.fn<() => void>(),
          sectionRef: { current: undefined },
        });
        return returnValue;
      });

      key("ArrowDown");
      result.current.focusCardAt(0);

      expect(document.activeElement).toBe(document.body);
    };

describe("useShowcaseShortcuts card navigation", () => {
  test("handles navigation keys with cards and page steps", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyCardNavigation);
  });
});

describe("useShowcaseShortcuts missing roots", () => {
  test("ignores navigation when there are no cards or no section", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyMissingCardsNavigation);
  });

  test("handles a missing section root", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyMissingSectionNavigation);
  });
});
