/* oxlint-disable eslint/max-lines-per-function, vitest/padding-around-all, vitest/no-conditional-in-test, unicorn-js/consistent-arrow-return-style -- Module-load error test mocks one dependency before importing the module. */
import { describe, expect, test, vi } from "vitest";

describe("all notes columns module validation", () => {
  test("throws when a base note column is missing", async () => {
    expect.hasAssertions();
    vi.resetModules();
    const actual = await vi.importActual<{
      readonly default: {
        readonly getTableColumn: (key: string) => unknown;
      };
    }>("../src/lib/table-columns");
    vi.doMock("../src/lib/table-columns", () => ({
      default: {
        ...actual.default,
        getTableColumn: (key: string): unknown => {
          if (key === "thumbnail") {
            return undefined;
          }
          return actual.default.getTableColumn(key);
        },
      },
    }));
    await expect(import("../src/lib/all-notes-columns")).rejects.toThrow(
      "Unknown table column: thumbnail",
    );
  });
});
