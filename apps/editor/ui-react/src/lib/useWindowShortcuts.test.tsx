import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { useWindowShortcuts } from "./useWindowShortcuts";

function press() {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
  });
}

describe("useWindowShortcuts", () => {
  test("runs the handlers in order for one key", () => {
    const calls: string[] = [];
    renderHook(() =>
      useWindowShortcuts([
        () => calls.push("first"),
        () => calls.push("second"),
      ]),
    );

    press();

    expect(calls).toEqual(["first", "second"]);
  });

  test("a re-render keeps one dispatch and runs the newest handlers", () => {
    const seen: string[] = [];
    const { rerender } = renderHook(
      ({ label }) => useWindowShortcuts([() => seen.push(label)]),
      { initialProps: { label: "before" } },
    );

    rerender({ label: "after" });
    press();

    expect(seen).toEqual(["after"]);
  });

  test("stops listening on unmount", () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useWindowShortcuts([handler]));

    unmount();
    press();

    expect(handler).not.toHaveBeenCalled();
  });
});
