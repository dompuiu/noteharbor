import { describe, expect, test } from "vitest";
import type { JSX } from "@solidjs/web";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";
import useAnchoredPopover from "../src/lib/use-anchored-popover";

const { flushStagedWrites } = solidHarness;

describe("useAnchoredPopover", () => {
  test("stays unpositioned when opened without anchor elements", () => {
    expect.hasAssertions();

    const state: {
        popover?: ReturnType<typeof useAnchoredPopover>;
      } = {},
      Harness = function Harness(): JSX.Element {
        state.popover = useAnchoredPopover();
        return <div />;
      };
    renderInRouter(() => <Harness />);
    flushStagedWrites();
    state.popover?.setOpen(true);
    flushStagedWrites();

    expect(state.popover?.open()).toBe(true);
    expect(state.popover?.position()).toBeUndefined();
  });
});
