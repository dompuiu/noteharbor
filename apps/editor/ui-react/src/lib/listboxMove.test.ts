import { describe, expect, test } from "vitest";
import { resolveListboxMove } from "./listboxMove";

const key = function key(name: string, shiftKey = false) {
  return { key: name, shiftKey };
};

describe("resolveListboxMove", () => {
  test("maps arrows and their letter aliases to one step", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("ArrowDown"))).toEqual({
      delta: 1,
      type: "step",
    });
    expect(resolveListboxMove(key("j"))).toEqual({ delta: 1, type: "step" });
    expect(resolveListboxMove(key("ArrowUp"))).toEqual({
      delta: -1,
      type: "step",
    });
    expect(resolveListboxMove(key("k"))).toEqual({ delta: -1, type: "step" });
  });

  test("leaves the horizontal aliases to lists that opt in", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("ArrowRight"))).toBeNull();
    expect(resolveListboxMove(key("h"))).toBeNull();
    expect(resolveListboxMove(key("ArrowRight"), { horizontal: true })).toEqual(
      { delta: 1, type: "step" },
    );
    expect(resolveListboxMove(key("h"), { horizontal: true })).toEqual({
      delta: -1,
      type: "step",
    });
  });

  test("jumps to an edge on Home and End", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("Home"))).toEqual({
      edge: "start",
      type: "edge",
    });
    expect(resolveListboxMove(key("End"))).toEqual({
      edge: "end",
      type: "edge",
    });
    expect(resolveListboxMove(key("Home"), { horizontal: true })).toEqual({
      edge: "start",
      type: "edge",
    });
  });

  test("pages only when the list asks for it", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("PageDown"))).toBeNull();
    expect(resolveListboxMove(key("PageDown"), { page: true })).toEqual({
      delta: 1,
      type: "page",
    });
    expect(resolveListboxMove(key("PageUp"), { page: true })).toEqual({
      delta: -1,
      type: "page",
    });
  });

  test("keeps Shift+Arrow for a caller that uses it, but still pages", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("ArrowDown", true))).toEqual({
      delta: 1,
      type: "step",
    });
    expect(
      resolveListboxMove(key("ArrowDown", true), { shiftSteps: false }),
    ).toBeNull();
    expect(
      resolveListboxMove(key("Home", true), { shiftSteps: false }),
    ).toEqual({ edge: "start", type: "edge" });
    expect(
      resolveListboxMove(key("PageDown", true), {
        page: true,
        shiftSteps: false,
      }),
    ).toEqual({ delta: 1, type: "page" });
  });

  test("ignores every other key", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("Enter"))).toBeNull();
    expect(resolveListboxMove(key("Tab"))).toBeNull();
    expect(resolveListboxMove(key("a"))).toBeNull();
  });

  test("reads only the lowercase letter as its alias", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("J", true))).toBeNull();
    expect(resolveListboxMove(key("J"))).toBeNull();
    expect(resolveListboxMove(key("j"))).toEqual({ delta: 1, type: "step" });
    expect(resolveListboxMove(key("J", true), { horizontal: true })).toBeNull();
  });
});
