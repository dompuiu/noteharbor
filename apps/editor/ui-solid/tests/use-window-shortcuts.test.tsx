/* oxlint-disable eslint/max-lines-per-function -- Scenario test bodies keep setup and assertions together. */
import { describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useWindowShortcuts from "../src/lib/use-window-shortcuts";

const { flushStagedWrites } = solidHarness;

describe("useWindowShortcuts", () => {
  test("runs handlers in order and removes the listener on unmount", () => {
    expect.hasAssertions();

    const calls: string[] = [],
      view = render(() => {
        useWindowShortcuts([
          (event: LockedDOMKeyboardEvent): void => {
            calls.push(`first:${event.key}`);
          },
          (event: LockedDOMKeyboardEvent): void => {
            calls.push(`second:${event.key}`);
          },
        ]);
        return <div />;
      });
    flushStagedWrites();

    dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));

    expect(calls).toStrictEqual(["first:a", "second:a"]);

    calls.length = 0;
    view.unmount();
    dispatchEvent(new KeyboardEvent("keydown", { key: "b" }));

    expect(calls).toStrictEqual([]);
  });

  test("keeps handlers attached while a handler is called", () => {
    expect.hasAssertions();

    const handler = vi.fn<(event: LockedDOMKeyboardEvent) => void>();
    render(() => {
      useWindowShortcuts([handler]);
      return <div />;
    });
    flushStagedWrites();

    dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("reads updated handlers when the listener fires", () => {
    expect.hasAssertions();

    const seen: string[] = [];
    let label = "before";
    render(() => {
      useWindowShortcuts(() => {
        const handlers = [
          (): void => {
            seen.push(label);
          },
        ];
        return handlers;
      });
      return <div />;
    });
    flushStagedWrites();

    dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    label = "after";
    dispatchEvent(new KeyboardEvent("keydown", { key: "b" }));

    expect(seen).toStrictEqual(["before", "after"]);
  });
});
