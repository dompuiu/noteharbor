/* oxlint-disable eslint/max-lines-per-function -- ChooseLazy branch cases assert lazy evaluation together. */
import { describe, expect, test, vi } from "vitest";
import chooseLazy from "../src/lib/choose-lazy";

describe("chooseLazy", () => {
  test("runs only the selected branch", () => {
    expect.hasAssertions();

    const whenTrue = vi.fn<() => string>(() => "yes"),
      whenFalse = vi.fn<() => string>(() => "no");

    expect(chooseLazy(true, whenTrue, whenFalse)).toBe("yes");
    expect(whenTrue).toHaveBeenCalledTimes(1);
    expect(whenFalse).not.toHaveBeenCalled();
  });

  test("falls back when the condition is falsy", () => {
    expect.hasAssertions();

    expect(
      chooseLazy(
        0,
        () => "yes",
        () => "no",
      ),
    ).toBe("no");
  });
});
