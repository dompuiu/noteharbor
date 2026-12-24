import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import useWindowShortcuts from "../../src/lib/use-window-shortcuts";

const press = function press(): void {
    act(() => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    });
  },
  verifyOrderedHandlers = function verifyOrderedHandlers(): void {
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
  },
  verifyRerenderHandlers = function verifyRerenderHandlers(): void {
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
  },
  verifyUnmountStopsListening = function verifyUnmountStopsListening(): void {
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
  };

describe("useWindowShortcuts dispatch", () => {
  test("runs the handlers in order for one key", () => {
    expect.hasAssertions();

    verifyOrderedHandlers();
  });
});

describe("useWindowShortcuts rerender", () => {
  test("a re-render keeps one dispatch and runs the newest handlers", () => {
    expect.hasAssertions();

    verifyRerenderHandlers();
  });
});

describe("useWindowShortcuts unmount", () => {
  test("stops listening on unmount", () => {
    expect.hasAssertions();

    verifyUnmountStopsListening();
  });
});
