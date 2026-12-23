import { describe, expect, test } from "vitest";
import resolveListboxMove from "../../src/lib/listbox-move";

const key = function key(
  name: string,
  isShiftKey = false,
): { key: string; shiftKey: boolean } {
  return { key: name, shiftKey: isShiftKey };
};

describe("resolveListboxMove", () => {
  test("maps arrows and their letter aliases to one step", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("ArrowDown"))).toStrictEqual({
      delta: 1,
      type: "step",
    });
    expect(resolveListboxMove(key("j"))).toStrictEqual({
      delta: 1,
      type: "step",
    });
    expect(resolveListboxMove(key("ArrowUp"))).toStrictEqual({
      delta: -1,
      type: "step",
    });
    expect(resolveListboxMove(key("k"))).toStrictEqual({
      delta: -1,
      type: "step",
    });
  });

  test("leaves the horizontal aliases to lists that opt in", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("ArrowRight"))).toBeUndefined();
    expect(resolveListboxMove(key("h"))).toBeUndefined();
    expect(
      resolveListboxMove(key("ArrowRight"), { horizontal: true }),
    ).toStrictEqual({ delta: 1, type: "step" });
    expect(resolveListboxMove(key("h"), { horizontal: true })).toStrictEqual({
      delta: -1,
      type: "step",
    });
  });

  test("jumps to an edge on Home and End", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("Home"))).toStrictEqual({
      edge: "start",
      type: "edge",
    });
    expect(resolveListboxMove(key("End"))).toStrictEqual({
      edge: "end",
      type: "edge",
    });
    expect(resolveListboxMove(key("Home"), { horizontal: true })).toStrictEqual(
      {
        edge: "start",
        type: "edge",
      },
    );
  });

  test("pages only when the list asks for it", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("PageDown"))).toBeUndefined();
    expect(resolveListboxMove(key("PageDown"), { page: true })).toStrictEqual({
      delta: 1,
      type: "page",
    });
    expect(resolveListboxMove(key("PageUp"), { page: true })).toStrictEqual({
      delta: -1,
      type: "page",
    });
  });

  test("keeps shift+Arrow for a caller that uses it, but still pages", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("ArrowDown", true))).toStrictEqual({
      delta: 1,
      type: "step",
    });
    expect(
      resolveListboxMove(key("ArrowDown", true), { shiftSteps: false }),
    ).toBeUndefined();
    expect(
      resolveListboxMove(key("Home", true), { shiftSteps: false }),
    ).toStrictEqual({ edge: "start", type: "edge" });
    expect(
      resolveListboxMove(key("PageDown", true), {
        page: true,
        shiftSteps: false,
      }),
    ).toStrictEqual({ delta: 1, type: "page" });
  });

  test("ignores every other key", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("Enter"))).toBeUndefined();
    expect(resolveListboxMove(key("Tab"))).toBeUndefined();
    expect(resolveListboxMove(key("a"))).toBeUndefined();
  });

  test("reads only the lowercase letter as its alias", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("J", true))).toBeUndefined();
    expect(resolveListboxMove(key("J"))).toBeUndefined();
    expect(resolveListboxMove(key("j"))).toStrictEqual({
      delta: 1,
      type: "step",
    });
    expect(
      resolveListboxMove(key("J", true), { horizontal: true }),
    ).toBeUndefined();
  });
});
