/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, typescript/prefer-readonly-parameter-types -- Scenario test bodies keep setup and assertions together; DOM fixtures pass mutable elements and events by design. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import type AnchoredPopoverTypes from "../src/components/anchored-popover.types";
import anchoredPopoverSupport from "./anchored-popover.support";
import solidHarness from "./support/solid-harness";

type PanelKeyDownHandler = NonNullable<
  AnchoredPopoverTypes["AnchoredPopoverProperties"]["onKeyDown"]
>;
type OuterKeyDownHandler = (event: LockedDOMKeyboardEvent) => void;

const { Harness, panel, requirePanel, trigger } = anchoredPopoverSupport,
  { flushStagedWrites } = solidHarness,
  click = function click(element: Element): void {
    fireEvent.click(element);
    flushStagedWrites();
  },
  renderDismissHarness = function renderDismissHarness(): void {
    render(() => {
      const result = (
        <Harness>
          {({ close }) => {
            const button = (
              <button
                onClick={() => {
                  close();
                }}
                type="button"
              >
                Dismiss
              </button>
            );
            return button;
          }}
        </Harness>
      );
      return result;
    });
  };

describe("anchored popover keyboard dismissal", () => {
  test("closes on Escape from the trigger while the panel is open", () => {
    expect.hasAssertions();

    const onOuterKeyDown = vi.fn<OuterKeyDownHandler>();
    render(() => <Harness onOuterKeyDown={onOuterKeyDown} />);

    click(trigger());
    trigger().focus();
    onOuterKeyDown.mockClear();
    fireEvent.keyDown(trigger(), { key: "Escape" });
    flushStagedWrites();

    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(onOuterKeyDown).not.toHaveBeenCalled();
  });
});

describe("anchored popover closed state", () => {
  test("leaves Escape alone while closed", () => {
    expect.hasAssertions();

    const onOuterKeyDown = vi.fn<OuterKeyDownHandler>();
    render(() => <Harness onOuterKeyDown={onOuterKeyDown} />);

    fireEvent.keyDown(trigger(), { key: "Escape" });
    flushStagedWrites();

    expect(onOuterKeyDown).toHaveBeenCalledTimes(1);
    expect(panel()).toBeNull();
  });
});

describe("anchored popover panel key handling", () => {
  test("hands non-Escape keys to the caller's panel handler", () => {
    expect.hasAssertions();

    const onKeyDown = vi.fn<PanelKeyDownHandler>();
    render(() => <Harness onKeyDown={onKeyDown} />);

    click(trigger());
    onKeyDown.mockClear();
    fireEvent.keyDown(requirePanel(), { key: "ArrowDown" });
    flushStagedWrites();

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onKeyDown.mock.calls[0][0]).toMatchObject({ key: "ArrowDown" });
    expect(onKeyDown.mock.calls[0][1]).toBe(panel());
  });
});

describe("anchored popover escape from panel", () => {
  test("keeps Escape out of the caller's panel handler", () => {
    expect.hasAssertions();

    const onKeyDown = vi.fn<PanelKeyDownHandler>();
    render(() => <Harness onKeyDown={onKeyDown} />);

    click(trigger());
    onKeyDown.mockClear();
    fireEvent.keyDown(requirePanel(), { key: "Escape" });
    flushStagedWrites();

    expect(onKeyDown).not.toHaveBeenCalled();
    expect(panel()).toBeNull();
  });
});

describe("anchored popover function children", () => {
  test("gives function children a close that leaves focus alone", () => {
    expect.hasAssertions();

    renderDismissHarness();

    click(trigger());
    click(within(requirePanel()).getByRole("button", { name: "Dismiss" }));

    expect(panel()).toBeNull();
    expect(trigger()).not.toHaveFocus();
  });
});

describe("anchored popover outside press", () => {
  test("closes on a press outside the trigger and panel", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    fireEvent.mouseDown(screen.getByRole("button", { name: "Outside" }));
    flushStagedWrites();

    expect(panel()).toBeNull();
  });
});

describe("anchored popover trigger focus", () => {
  test("stays open when focus moves back to the trigger", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    fireEvent.focusOut(requirePanel(), { relatedTarget: trigger() });
    flushStagedWrites();

    expect(panel()).toBeInTheDocument();
  });
});

describe("anchored popover inside presses", () => {
  test("keeps the panel open for presses inside the panel or trigger", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    fireEvent.mouseDown(requirePanel());
    flushStagedWrites();

    expect(panel()).toBeInTheDocument();

    fireEvent.mouseDown(trigger());
    flushStagedWrites();

    expect(panel()).toBeInTheDocument();
  });

  test("stays open when trigger focus moves into the panel", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    fireEvent.focusOut(trigger(), { relatedTarget: requirePanel() });
    flushStagedWrites();

    expect(panel()).toBeInTheDocument();
  });
});
