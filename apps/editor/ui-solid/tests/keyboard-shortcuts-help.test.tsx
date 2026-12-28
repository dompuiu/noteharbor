/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import KeyboardShortcutsHelp from "../src/components/keyboard-shortcuts-help";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  EXPECTED_CLOSE_COUNT = 3,
  noop = function noop(): void {
    return;
  };

describe("keyboard shortcuts help", () => {
  test("renders every shortcut row and closes from its close button", () => {
    expect.hasAssertions();

    const consoleError = vi.spyOn(console, "error"),
      onClose = vi.fn<() => void>();
    render(() => <KeyboardShortcutsHelp onClose={onClose} />);
    flushStagedWrites();

    expect(
      screen.getByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Table")).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Close keyboard shortcuts" }),
    );
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("closes on Escape, question mark, and close button", () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>(),
      view = render(() => <KeyboardShortcutsHelp onClose={onClose} />);
    flushStagedWrites();

    fireEvent.keyDown(document, { key: "Escape" });
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: "?" });
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(document, { key: "a" });
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(
      screen.getByRole("button", { name: "Close keyboard shortcuts" }),
    );
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(EXPECTED_CLOSE_COUNT);

    view.unmount();
    fireEvent.keyDown(document, { key: "Escape" });
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(EXPECTED_CLOSE_COUNT);
  });

  test("renders with a noop close handler", () => {
    expect.hasAssertions();

    render(() => <KeyboardShortcutsHelp onClose={noop} />);
    flushStagedWrites();

    expect(
      screen.getByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeInTheDocument();
  });
});

describe("keyboard shortcuts scrim", () => {
  test("clicking the backdrop closes the help dialog", () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>();
    render(() => <KeyboardShortcutsHelp onClose={onClose} />);
    flushStagedWrites();
    const scrim = requireElement(document.querySelector(".shortcuts-overlay"));
    fireEvent.click(scrim);
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
