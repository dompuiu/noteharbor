import { describe, expect, test, vi } from "vitest";
import chooseLazy from "../../src/lib/choose-lazy";

const runChosenBranch = function runChosenBranch(): void {
  const whenTrue = vi.fn(() => "a"),
    whenFalse = vi.fn(() => "b");

  expect(chooseLazy(true, whenTrue, whenFalse)).toBe("a");
  expect(whenTrue).toHaveBeenCalledTimes(1);
  expect(whenFalse).not.toHaveBeenCalled();
};

describe("chooseLazy", () => {
  test("chooseLazy runs only the chosen branch", () => {
    expect.hasAssertions();

    runChosenBranch();
  });

  test("chooseLazy falls back when the condition is falsy", () => {
    expect.hasAssertions();

    expect(
      chooseLazy(
        0,
        () => "a",
        () => "b",
      ),
    ).toBe("b");
  });
});
