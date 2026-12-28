/* oxlint-disable typescript/prefer-readonly-parameter-types -- DOM fixtures pass mutable elements and events by design. */
import { describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import anchoredPopoverSupport from "./anchored-popover.support";
import solidHarness from "./support/solid-harness";

const {
    Harness,
    expectTriggerClosed,
    expectTriggerOpen,
    focusPanelInput,
    panel,
    requirePanel,
    trigger,
  } = anchoredPopoverSupport,
  { flushStagedWrites } = solidHarness,
  click = function click(element: Element): void {
    fireEvent.click(element);
    flushStagedWrites();
  };

describe("anchored popover trigger aria", () => {
  test("wires the trigger's aria to the panel while it is open", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    expectTriggerClosed();

    click(trigger());

    expectTriggerOpen();

    click(trigger());

    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).not.toHaveAttribute("aria-controls");
    expect(panel()).toBeNull();
  });
});

describe("anchored popover popup role", () => {
  test("names the trigger's popup after the panel's role", () => {
    expect.hasAssertions();

    render(() => <Harness role="menu" />);

    expect(trigger()).toHaveAttribute("aria-haspopup", "menu");

    click(trigger());

    expect(screen.getByRole("menu", { name: "Test panel" })).toHaveClass(
      "test-panel",
    );
  });
});

describe("anchored popover portal mount", () => {
  test("portals the panel out of the trigger's ancestors", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());

    expect(requirePanel().parentElement).toBe(document.body);
  });
});

describe("anchored popover default focus", () => {
  test("focuses the panel itself when the caller names no target", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());

    expect(panel()).toHaveFocus();
  });
});

describe("anchored popover caller focus", () => {
  test("focuses the caller's target inside the panel", () => {
    expect.hasAssertions();

    render(() => <Harness initialFocus={focusPanelInput} />);

    click(trigger());

    expect(within(requirePanel()).getByRole("checkbox")).toHaveFocus();
  });
});

describe("anchored popover missing focus target", () => {
  test("falls back to the panel when the target is missing", () => {
    expect.hasAssertions();

    render(() => <Harness initialFocus={(): undefined => undefined} />);

    click(trigger());

    expect(panel()).toHaveFocus();
  });
});

describe("anchored popover escape focus return", () => {
  test("closes on Escape and returns focus to the trigger", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    fireEvent.keyDown(requirePanel(), { key: "Escape" });
    flushStagedWrites();

    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });
});

describe("anchored popover plain children", () => {
  test("renders non-function panel content", () => {
    expect.hasAssertions();

    render(() => <Harness>Plain panel text</Harness>);

    click(trigger());

    expect(requirePanel()).toHaveTextContent("Plain panel text");
  });
});
