/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import { describe, expect, test, vi } from "vitest";
import { renderHook } from "@solidjs/testing-library";
import useFocusTrap from "../src/lib/use-focus-trap";

const panel = function panel(): {
    container: LockedHTMLElement;
    first: HTMLButtonElement;
    last: HTMLButtonElement;
  } {
    const container = document.createElement("div"),
      first = document.createElement("button"),
      last = document.createElement("button");

    first.textContent = "first";
    last.textContent = "last";
    container.append(first, last);
    document.body.append(container);
    return { container, first, last };
  },
  trapFor = function trapFor(
    container: LockedHTMLElement,
    options: Parameters<typeof useFocusTrap>[1] = {},
  ): { readonly result: ReturnType<typeof useFocusTrap> } {
    const box = { value: container };
    return renderHook(() => useFocusTrap(box, options));
  },
  setup = function setup(options: Parameters<typeof useFocusTrap>[1] = {}): {
    first: HTMLButtonElement;
    last: HTMLButtonElement;
    result: (event: KeyboardEvent) => void;
  } {
    const { container, first, last } = panel(),
      hook = trapFor(container, options);
    return { first, last, result: hook.result };
  },
  keyEvent = function keyEvent(key: string, isShiftKey = false): KeyboardEvent {
    return new KeyboardEvent("keydown", {
      cancelable: true,
      key,
      shiftKey: isShiftKey,
    });
  };

describe("useFocusTrap", () => {
  test("wraps Tab from the last control to the first", () => {
    expect.hasAssertions();

    const trap = setup();

    trap.last.focus();
    trap.result(keyEvent("Tab"));

    expect(document.activeElement).toBe(trap.first);
  });

  test("wraps shift+Tab from the first control to the last", () => {
    expect.hasAssertions();

    const trap = setup();

    trap.first.focus();
    trap.result(keyEvent("Tab", true));

    expect(document.activeElement).toBe(trap.last);
  });

  test("dismisses on Escape and keeps the press off the surface", () => {
    expect.hasAssertions();

    const onDismiss = vi.fn<() => void>(),
      trap = setup({ onDismiss }),
      event = keyEvent("Escape");

    trap.result(event);

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  test("holds Escape back while the dialog is not dismissible", () => {
    expect.hasAssertions();

    const onDismiss = vi.fn<() => void>(),
      trap = setup({ dismissible: false, onDismiss }),
      event = keyEvent("Escape");

    trap.result(event);

    expect(onDismiss).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  test("skips controls hidden from the accessibility tree", () => {
    expect.hasAssertions();

    const { container, first, last } = panel(),
      hidden = document.createElement("button");
    hidden.setAttribute("aria-hidden", "true");
    first.before(hidden);
    const { result } = trapFor(container);

    last.focus();
    result(keyEvent("Tab"));

    expect(document.activeElement).toBe(first);
  });

  test("keeps Tab on a panel with no focusable control", () => {
    expect.hasAssertions();

    const container = document.createElement("div");
    document.body.append(container);
    const { result } = trapFor(container),
      event = keyEvent("Tab");

    result(event);

    expect(event.defaultPrevented).toBe(true);
  });

  test("does nothing while disabled", () => {
    expect.hasAssertions();

    const onDismiss = vi.fn<() => void>(),
      trap = setup({ enabled: false, onDismiss });

    trap.first.focus();
    trap.result(keyEvent("Escape"));
    trap.result(keyEvent("Tab"));

    expect(onDismiss).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trap.first);
  });

  test("reads updated options on each key press", () => {
    expect.hasAssertions();

    let isDismissible = false;
    const onDismiss = vi.fn<() => void>(),
      trap = setup({
        dismissible: () => isDismissible,
        onDismiss,
      });

    trap.result(keyEvent("Escape"));

    expect(onDismiss).not.toHaveBeenCalled();

    isDismissible = true;
    trap.result(keyEvent("Escape"));

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
