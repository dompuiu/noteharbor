/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn/no-null, unicorn/no-useless-undefined, vitest/padding-around-all -- Focus helpers take mutable DOM references and elements. */
import { describe, expect, test, vi } from "vitest";
import sidebarFocusModule from "../src/lib/sidebar-focus";

const {
    doesRestoreReturnFocus,
    focusPageFallback,
    isPageFocus,
    takeReturnFocus,
  } = sidebarFocusModule,
  makeButton = function makeButton(label: string): HTMLButtonElement {
    const button = document.createElement("button");
    button.textContent = label;
    document.body.append(button);
    return button;
  },
  runTakeReturnFocus = function runTakeReturnFocus(): void {
    const button = makeButton("opener"),
      reference: LockedReferenceObject<LockedHTMLElement | undefined> = {
        current: button,
      };

    expect(takeReturnFocus(false, reference)).toBeUndefined();
    expect(reference.current).toBeUndefined();

    reference.current = button;

    expect(takeReturnFocus(true, reference)).toBe(button);
    expect(reference.current).toBeUndefined();
    button.remove();
  },
  runRestoreReturnFocus = function runRestoreReturnFocus(): void {
    const button = makeButton("opener");

    expect(doesRestoreReturnFocus(button)).toBe(true);
    expect(document.activeElement).toBe(button);

    const detached = document.createElement("button");
    expect(doesRestoreReturnFocus(detached)).toBe(false);

    const unfocusable = document.createElement("div");
    const focus = vi.fn<() => void>();
    Object.defineProperty(unfocusable, "focus", { value: focus });
    document.body.append(unfocusable);
    expect(doesRestoreReturnFocus(unfocusable)).toBe(false);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    unfocusable.remove();
    button.remove();
  },
  runFocusPageFallback = function runFocusPageFallback(): void {
    const pageFocus = vi.fn<() => void>();

    focusPageFallback({ focus: pageFocus });
    expect(pageFocus).toHaveBeenCalledTimes(1);

    const button = makeButton("focused"),
      blur = vi.spyOn(button, "blur");
    button.focus();

    focusPageFallback(undefined);

    expect(blur).toHaveBeenCalledTimes(1);
    expect(document.activeElement).not.toBe(button);
    button.remove();
  },
  runIsPageFocus = function runIsPageFocus(): void {
    const nav = document.createElement("nav"),
      inside = document.createElement("button"),
      outside = makeButton("outside");
    nav.append(inside);
    document.body.append(nav);

    expect(isPageFocus(outside, nav)).toBe(true);
    expect(isPageFocus(inside, nav)).toBe(false);
    expect(isPageFocus(document.body, nav)).toBe(false);
    expect(isPageFocus(null, nav)).toBe(false);
    expect(isPageFocus(outside, undefined)).toBe(true);

    nav.remove();
    outside.remove();
  };

describe("sidebar focus helpers", () => {
  test("takes return focus only when restoring", () => {
    expect.hasAssertions();

    runTakeReturnFocus();
  });

  test("restores focus to connected focusable elements only", () => {
    expect.hasAssertions();

    runRestoreReturnFocus();
  });

  test("falls back to the page focus target or blurs the active element", () => {
    expect.hasAssertions();

    runFocusPageFallback();
  });

  test("treats only elements outside the navigation as page focus", () => {
    expect.hasAssertions();

    runIsPageFocus();
  });
});
