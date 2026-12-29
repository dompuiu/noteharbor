import { describe, expect, test } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import showcaseShortcutsSupport from "./use-showcase-shortcuts.support";

const {
    expectEscapeBlursCardThenStepsUp,
    key,
    renderDisabledShortcuts,
    setupParentedCard,
    setupSidebarEscapeShortcuts,
    setupTest,
  } = showcaseShortcutsSupport,
  verifyParentedAdd = function verifyParentedAdd(): void {
    const { card, noteNode, onAddAfter, parent } = setupParentedCard();

    key("a");

    expect(onAddAfter).not.toHaveBeenCalled();

    card.focus();
    {
      const event = key("a");

      expect(event.defaultPrevented).toBe(true);
    }

    expect(onAddAfter).toHaveBeenCalledWith(parent, noteNode);
  },
  verifySidebarEscape = function verifySidebarEscape(): void {
    const { card, onNavigateUp, onShowHelp, sidebarButton } =
      setupSidebarEscapeShortcuts();

    expectEscapeBlursCardThenStepsUp(card, onNavigateUp);

    key("ArrowDown", {}, sidebarButton);
    key("ArrowDown", { ctrlKey: true });
    {
      const help = key("?");

      expect(help.defaultPrevented).toBe(true);
    }

    expect(onShowHelp).toHaveBeenCalled();
  },
  verifyDisabledShortcuts = function verifyDisabledShortcuts(): void {
    const { onShowHelp, rerender } = renderDisabledShortcuts();

    key("?");

    expect(onShowHelp).not.toHaveBeenCalled();

    rerender({ enabled: true });
    {
      const input = document.createElement("input");
      document.body.append(input);
      key("?", {}, input);
    }

    expect(onShowHelp).not.toHaveBeenCalled();
  };

describe("useShowcaseShortcuts add actions", () => {
  test("adds after the focused card only when it has a parent", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyParentedAdd);
  });
});

describe("useShowcaseShortcuts escape actions", () => {
  test("escape blurs a focused card, steps up a drilled level, and ignores global guards", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifySidebarEscape);
  });
});

describe("useShowcaseShortcuts disabled actions", () => {
  test("does nothing while disabled or while typing in an editable field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyDisabledShortcuts);
  });
});
