import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type AnchoredPopover from "../../src/components/anchored-popover";
import type { ComponentProps } from "react";
import anchoredPopoverSupport from "./anchored-popover.support";
import userEvent from "@testing-library/user-event";

type PanelKeyDownHandler = NonNullable<
  ComponentProps<typeof AnchoredPopover>["onKeyDown"]
>;
type OuterKeyDownHandler = (
  event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
) => void;

const { Harness, panel, requirePanel, trigger } = anchoredPopoverSupport,
  renderDismissHarness = function renderDismissHarness(): void {
    render(
      <Harness>
        {({ close }) => {
          const returnValue = (
            <button
              onClick={() => {
                close();
              }}
              type="button"
            >
              Dismiss
            </button>
          );
          return returnValue;
        }}
      </Harness>,
    );
  };

describe("anchored popover keyboard dismissal", () => {
  test("closes on Escape from the trigger while the panel is open", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onOuterKeyDown = vi.fn<OuterKeyDownHandler>();
    render(<Harness onOuterKeyDown={onOuterKeyDown} />);

    await user.click(trigger());
    trigger().focus();
    onOuterKeyDown.mockClear();
    await user.keyboard("{Escape}");

    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(onOuterKeyDown).not.toHaveBeenCalled();
  });
});

describe("anchored popover closed state", () => {
  test("leaves Escape alone while closed", () => {
    expect.hasAssertions();

    const onOuterKeyDown = vi.fn<OuterKeyDownHandler>();
    render(<Harness onOuterKeyDown={onOuterKeyDown} />);

    fireEvent.keyDown(trigger(), { key: "Escape" });

    expect(onOuterKeyDown).toHaveBeenCalledTimes(1);
    expect(panel()).toBeNull();
  });
});

describe("anchored popover panel key handling", () => {
  test("hands non-Escape keys to the caller's panel handler", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onKeyDown = vi.fn<PanelKeyDownHandler>();
    render(<Harness onKeyDown={onKeyDown} />);

    await user.click(trigger());
    onKeyDown.mockClear();
    await user.keyboard("{ArrowDown}");

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onKeyDown.mock.calls[0][0]).toMatchObject({ key: "ArrowDown" });
    expect(onKeyDown.mock.calls[0][1]).toBe(panel());
  });
});

describe("anchored popover escape from panel", () => {
  test("keeps Escape out of the caller's panel handler", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onKeyDown = vi.fn<PanelKeyDownHandler>();
    render(<Harness onKeyDown={onKeyDown} />);

    await user.click(trigger());
    onKeyDown.mockClear();
    await user.keyboard("{Escape}");

    expect(onKeyDown).not.toHaveBeenCalled();
    expect(panel()).toBeNull();
  });
});

describe("anchored popover function children", () => {
  test("gives function children a close that leaves focus alone", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderDismissHarness();

    await user.click(trigger());
    await user.click(
      within(requirePanel()).getByRole("button", { name: "Dismiss" }),
    );

    expect(panel()).toBeNull();
    // Dismissing from inside the panel does not yank focus back to the
    // Trigger; the caller decides where focus goes next.
    expect(trigger()).not.toHaveFocus();
  });
});

describe("anchored popover outside press", () => {
  test("closes on a press outside the trigger and panel", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());
    await user.click(screen.getByRole("button", { name: "Outside" }));

    expect(panel()).toBeNull();
  });
});

describe("anchored popover trigger focus", () => {
  test("stays open when focus moves back to the trigger", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());
    fireEvent.focusOut(requirePanel(), { relatedTarget: trigger() });

    expect(panel()).toBeInTheDocument();
  });
});
