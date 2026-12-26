import { describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import anchoredPopoverSupport from "./anchored-popover.support";
import userEvent from "@testing-library/user-event";

const {
  Harness,
  expectTriggerClosed,
  expectTriggerOpen,
  focusPanelInput,
  panel,
  requirePanel,
  trigger,
} = anchoredPopoverSupport;

describe("anchored popover trigger aria", () => {
  test("wires the trigger's aria to the panel while it is open", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    expectTriggerClosed();

    await user.click(trigger());

    expectTriggerOpen();

    await user.click(trigger());

    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).not.toHaveAttribute("aria-controls");
    expect(panel()).toBeNull();
  });
});

describe("anchored popover popup role", () => {
  test("names the trigger's popup after the panel's role", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness role="menu" />);

    expect(trigger()).toHaveAttribute("aria-haspopup", "menu");

    await user.click(trigger());

    expect(screen.getByRole("menu", { name: "Test panel" })).toHaveClass(
      "test-panel",
    );
  });
});

describe("anchored popover portal mount", () => {
  test("portals the panel out of the trigger's ancestors", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());

    expect(requirePanel().parentElement).toBe(document.body);
  });
});

describe("anchored popover default focus", () => {
  test("focuses the panel itself when the caller names no target", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());

    expect(panel()).toHaveFocus();
  });
});

describe("anchored popover caller focus", () => {
  test("focuses the caller's target inside the panel", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness initialFocus={focusPanelInput} />);

    await user.click(trigger());

    expect(within(requirePanel()).getByRole("checkbox")).toHaveFocus();
  });
});

describe("anchored popover missing focus target", () => {
  test("falls back to the panel when the target is missing", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness initialFocus={(): undefined => undefined} />);

    await user.click(trigger());

    expect(panel()).toHaveFocus();
  });
});

describe("anchored popover escape focus return", () => {
  test("closes on Escape and returns focus to the trigger", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());
    await user.keyboard("{Escape}");

    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });
});
