import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import useWindowShortcuts from "../../src/lib/use-window-shortcuts";

const press = function press(): void {
  act(() => {
    dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
  });
};

describe("useWindowShortcuts", () => {
  test("runs the handlers in order for one key", () => {
    expect.hasAssertions();

    const calls: string[] = [];
    renderHook(() => {
      useWindowShortcuts([
        (): void => {
          calls.push("first");
        },
        (): void => {
          calls.push("second");
        },
      ]);
    });

    press();

    expect(calls).toStrictEqual(["first", "second"]);
  });

  test("a re-render keeps one dispatch and runs the newest handlers", () => {
    expect.hasAssertions();

    const seen: string[] = [],
      { rerender } = renderHook(
        ({ label }: { readonly label: string }) => {
          useWindowShortcuts([
            (): void => {
              seen.push(label);
            },
          ]);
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
      { unmount } = renderHook(() => {
        useWindowShortcuts([
          (): void => {
            handler();
          },
        ]);
      });

    unmount();
    press();

    expect(handler).not.toHaveBeenCalled();
  });
});
