/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test } from "vitest";
import { createSignal } from "solid-js";
import { renderHook } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useFloatingList from "../src/lib/use-floating-list";

const { flushStagedWrites } = solidHarness,
  ANCHOR_WIDTH = 100,
  CONTENT_HEIGHT = 100,
  EXPECTED_TOP = 44;

describe("useFloatingList", () => {
  test("returns no position while closed and skips a missing anchor", () => {
    expect.hasAssertions();

    const hook = renderHook(() => {
        const [isOpen, setIsOpen] = createSignal(false),
          position = useFloatingList(isOpen, {}, () => CONTENT_HEIGHT);
        return { position, setIsOpen };
      }),
      initial = hook.result;

    expect(initial.position()).toBeUndefined();

    initial.setIsOpen(true);
    flushStagedWrites();

    expect(hook.result.position()).toBeUndefined();
  });

  test("tracks scroll and resize while open and clears on close", () => {
    expect.hasAssertions();

    const anchor = document.createElement("div");
    anchor.getBoundingClientRect = (): DOMRect => {
      const result = {
        bottom: 40,
        height: 20,
        left: 10,
        right: 110,
        toJSON: (): Record<string, never> => ({}),
        top: 20,
        width: 100,
        x: 10,
        y: 20,
      };
      return result;
    };
    const hook = renderHook(() => {
      const [isOpen, setIsOpen] = createSignal(true),
        position = useFloatingList(
          isOpen,
          { current: anchor },
          () => CONTENT_HEIGHT,
        );
      return { position, setIsOpen };
    });
    flushStagedWrites();

    expect(hook.result.position()?.top).toBe(EXPECTED_TOP);

    dispatchEvent(new Event("resize"));
    flushStagedWrites();

    expect(hook.result.position()?.width).toBe(ANCHOR_WIDTH);

    dispatchEvent(new Event("scroll"));
    flushStagedWrites();

    expect(hook.result.position()).toBeDefined();

    hook.result.setIsOpen(false);
    flushStagedWrites();

    expect(hook.result.position()).toBeUndefined();
  });
});
