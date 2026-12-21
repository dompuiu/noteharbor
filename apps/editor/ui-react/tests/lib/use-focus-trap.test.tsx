import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { createRef } from "react";
import useFocusTrap from "../../src/lib/use-focus-trap";

const panel = function panel() {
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
    container: HTMLElement,
    options: Parameters<typeof useFocusTrap>[1] = {},
  ) {
    const reference = createRef<HTMLElement>();
    reference.current = container;
    return renderHook(() => useFocusTrap(reference, options));
  },
  setup = function setup(options: Parameters<typeof useFocusTrap>[1] = {}) {
    const { container, first, last } = panel(),
      hook = trapFor(container, options);

    return { ...hook, first, last };
  };

describe("useFocusTrap", () => {
  test("wraps Tab from the last control to the first", () => {
    expect.hasAssertions();

    const trap = setup();

    trap.last.focus();

    act(() => {
      trap.result.current(new KeyboardEvent("keydown", { key: "Tab" }));
    });

    expect(document.activeElement).toBe(trap.first);
  });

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

  test("dismisses on Escape and keeps the press off the surface", () => {
    expect.hasAssertions();

    const onDismiss = vi.fn(),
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

  test("holds Escape back while the dialog is not dismissible", () => {
    expect.hasAssertions();

    const onDismiss = vi.fn(),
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

  test("skips controls hidden from the accessibility tree", () => {
    expect.hasAssertions();

    const { container, first, last } = panel(),
      hidden = document.createElement("button");

    hidden.setAttribute("aria-hidden", "true");
    first.before(hidden);

    {
      const { result } = trapFor(container);

      last.focus();

      act(() => {
        result.current(new KeyboardEvent("keydown", { key: "Tab" }));
      });
    }

    expect(document.activeElement).toBe(first);
  });

  test("keeps Tab on a panel with no focusable control", () => {
    expect.hasAssertions();

    const container = document.createElement("div");
    document.body.append(container);
    {
      const reference = createRef<HTMLElement>();
      reference.current = container;
      {
        const { result } = renderHook(() => useFocusTrap(reference)),
          event = new KeyboardEvent("keydown", {
            cancelable: true,
            key: "Tab",
          });

        act(() => {
          result.current(event);
        });

        expect(event.defaultPrevented).toBe(true);
      }
    }
  });

  test("does nothing while disabled", () => {
    expect.hasAssertions();

    const onDismiss = vi.fn(),
      trap = setup({ enabled: false, onDismiss });

    trap.first.focus();

    act(() => {
      trap.result.current(new KeyboardEvent("keydown", { key: "Escape" }));
      trap.result.current(new KeyboardEvent("keydown", { key: "Tab" }));
    });

    expect(onDismiss).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trap.first);
  });
});
