import { type RenderHookResult, act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { WindowKeyHandler } from "../../src/lib/use-window-shortcuts";
import { createRef } from "react";
import domTypeGuards from "../../src/lib/dom-guards";
import useFocusTrap from "../../src/lib/use-focus-trap";

const panel = function panel(): {
    container: HTMLDivElement;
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
  ): RenderHookResult<WindowKeyHandler, unknown> {
    const reference = createRef<HTMLElement>();
    reference.current = domTypeGuards.requireHTMLElement(container);
    return renderHook(() => useFocusTrap(reference, options));
  },
  setup = function setup(options: Parameters<typeof useFocusTrap>[1] = {}): {
    first: HTMLButtonElement;
    last: HTMLButtonElement;
    rerender: (properties?: unknown) => void;
    result: { current: WindowKeyHandler };
    unmount: () => void;
  } {
    const { container, first, last } = panel(),
      hook = trapFor(container, options);

    return { ...hook, first, last };
  },
  emptyPanelTrap = function emptyPanelTrap(): RenderHookResult<
    WindowKeyHandler,
    unknown
  > {
    const container = document.createElement("div");
    document.body.append(container);
    return trapFor(container);
  },
  hiddenControlPanel = function hiddenControlPanel(): {
    readonly container: HTMLDivElement;
    readonly first: HTMLButtonElement;
    readonly last: HTMLButtonElement;
  } {
    const { container, first, last } = panel(),
      hidden = document.createElement("button");
    hidden.setAttribute("aria-hidden", "true");
    first.before(hidden);
    return { container, first, last };
  },
  registerForwardTabTest = function registerForwardTabTest(): void {
    test("wraps Tab from the last control to the first", () => {
      expect.hasAssertions();

      const trap = setup();

      trap.last.focus();

      act(() => {
        trap.result.current(new KeyboardEvent("keydown", { key: "Tab" }));
      });

      expect(document.activeElement).toBe(trap.first);
    });
  },
  registerBackwardTabTest = function registerBackwardTabTest(): void {
    test("wraps shift+Tab from the first control to the last", () => {
      expect.hasAssertions();

      const trap = setup();

      trap.first.focus();

      act(() => {
        trap.result.current(
          new KeyboardEvent("keydown", { key: "Tab", shiftKey: true }),
        );
      });

      expect(document.activeElement).toBe(trap.last);
    });
  },
  registerEscapeDismissTest = function registerEscapeDismissTest(): void {
    test("dismisses on Escape and keeps the press off the surface", () => {
      expect.hasAssertions();

      const onDismiss = vi.fn<() => void>(),
        trap = setup({ onDismiss }),
        event = new KeyboardEvent("keydown", {
          cancelable: true,
          key: "Escape",
        });

      act(() => {
        trap.result.current(event);
      });

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(event.defaultPrevented).toBe(true);
    });
  },
  registerNonDismissibleTest = function registerNonDismissibleTest(): void {
    test("holds Escape back while the dialog is not dismissible", () => {
      expect.hasAssertions();

      const onDismiss = vi.fn<() => void>(),
        trap = setup({ dismissible: false, onDismiss }),
        event = new KeyboardEvent("keydown", {
          cancelable: true,
          key: "Escape",
        });

      act(() => {
        trap.result.current(event);
      });

      expect(onDismiss).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    });
  },
  registerHiddenControlTest = function registerHiddenControlTest(): void {
    test("skips controls hidden from the accessibility tree", () => {
      expect.hasAssertions();

      const { container, first, last } = hiddenControlPanel();

      {
        const { result } = trapFor(container);

        last.focus();

        act(() => {
          result.current(new KeyboardEvent("keydown", { key: "Tab" }));
        });
      }

      expect(document.activeElement).toBe(first);
    });
  },
  registerEmptyPanelTest = function registerEmptyPanelTest(): void {
    test("keeps Tab on a panel with no focusable control", () => {
      expect.hasAssertions();

      const { result } = emptyPanelTrap(),
        event = new KeyboardEvent("keydown", {
          cancelable: true,
          key: "Tab",
        });

      act(() => {
        result.current(event);
      });

      expect(event.defaultPrevented).toBe(true);
    });
  },
  registerDisabledTest = function registerDisabledTest(): void {
    test("does nothing while disabled", () => {
      expect.hasAssertions();

      const onDismiss = vi.fn<() => void>(),
        trap = setup({ enabled: false, onDismiss });

      trap.first.focus();

      act(() => {
        trap.result.current(new KeyboardEvent("keydown", { key: "Escape" }));
        trap.result.current(new KeyboardEvent("keydown", { key: "Tab" }));
      });

      expect(onDismiss).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(trap.first);
    });
  };

describe("useFocusTrap", () => {
  registerForwardTabTest();
  registerBackwardTabTest();
  registerEscapeDismissTest();
  registerNonDismissibleTest();
  registerHiddenControlTest();
  registerEmptyPanelTest();
  registerDisabledTest();
});
