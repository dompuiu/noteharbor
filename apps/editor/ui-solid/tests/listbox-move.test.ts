import { describe, expect, test } from "vitest";
import resolveListboxMove from "../src/lib/listbox-move";

const key = function key(
    name: string,
    isShiftKey = false,
  ): { key: string; shiftKey: boolean } {
    return { key: name, shiftKey: isShiftKey };
  },
  runMapsArrows = function runMapsArrows(): void {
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
  },
  runShiftArrows = function runShiftArrows(): void {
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
  };

describe("resolveListboxMove", () => {
  test("maps arrows and their letter aliases to one step", () => {
    expect.hasAssertions();

    runMapsArrows();
  });
});

describe("resolveListboxMove part 2", () => {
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
});

describe("resolveListboxMove part 3", () => {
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
});

describe("resolveListboxMove part 4", () => {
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
    expect(resolveListboxMove(key("Enter"), { page: true })).toBeUndefined();
  });
});

describe("resolveListboxMove part 5", () => {
  test("keeps shift+Arrow for a caller that uses it, but still pages", () => {
    expect.hasAssertions();

    runShiftArrows();
  });
});

describe("resolveListboxMove part 6", () => {
  test("ignores every other key", () => {
    expect.hasAssertions();
    expect(resolveListboxMove(key("Enter"))).toBeUndefined();
    expect(resolveListboxMove(key("Tab"))).toBeUndefined();
    expect(resolveListboxMove(key("a"))).toBeUndefined();
  });
});

describe("resolveListboxMove part 7", () => {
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
