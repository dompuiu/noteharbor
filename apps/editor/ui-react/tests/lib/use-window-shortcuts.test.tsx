import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import useWindowShortcuts from "../../src/lib/use-window-shortcuts";

const press = function press() {
  act(() => {
    dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
  });
};

describe("useWindowShortcuts", () => {
  test("runs the handlers in order for one key", () => {
    expect.hasAssertions();

    const calls: string[] = [];
    renderHook(() => {
      const returnValue = useWindowShortcuts([
        () => {
          calls.push("first");
        },
        () => {
          calls.push("second");
        },
      ]);
      return returnValue;
    });

    press();

    expect(calls).toStrictEqual(["first", "second"]);
  });

  test("a re-render keeps one dispatch and runs the newest handlers", () => {
    expect.hasAssertions();

    const seen: string[] = [],
      { rerender } = renderHook(
        ({ label }) => {
          const returnValue = useWindowShortcuts([
            () => {
              seen.push(label);
            },
          ]);
          return returnValue;
        },
        { initialProps: { label: "before" } },
      );

    rerender({ label: "after" });
    press();

    expect(seen).toStrictEqual(["after"]);
  });

  test("stops listening on unmount", () => {
    expect.hasAssertions();

    const handler = vi.fn(),
      { unmount } = renderHook(() => useWindowShortcuts([handler]));

    unmount();
    press();

    expect(handler).not.toHaveBeenCalled();
  });
});
