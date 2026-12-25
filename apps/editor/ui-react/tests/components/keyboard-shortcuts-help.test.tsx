import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import KeyboardShortcutsHelp from "../../src/components/keyboard-shortcuts-help";

const noKeyWarningScenario = function noKeyWarningScenario(): void {
    const consoleError = vi.spyOn(console, "error");

    render(<KeyboardShortcutsHelp onClose={() => {}} />);

    expect(
      screen.getByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeInTheDocument();

    expect(consoleError).not.toHaveBeenCalled();
  },
  registerTests = function registerTests(): void {
    test("every shortcut row renders without React key warnings", () => {
      expect.hasAssertions();

      noKeyWarningScenario();
    });
  };

describe("keyboard shortcuts help", () => {
  registerTests();
});
