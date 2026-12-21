import { describe, expect, test, vi } from "vitest";
import filterCommitModeModule from "../../src/lib/filter-commit-mode";
import runWithSetupModule from "../support/run-with-setup";

const {
    defaultFilterCommitMode,
    filterCommitModeStorageKey,
    loadFilterCommitMode,
    otherCommitMode,
    saveFilterCommitMode,
  } = filterCommitModeModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
  };

describe("filter commit mode storage", () => {
  test("defaults to Replace", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(defaultFilterCommitMode).toBe("replace");
      expect(loadFilterCommitMode()).toBe("replace");
    });
  });

  test("round-trips the latched mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      saveFilterCommitMode("add");

      expect(localStorage.getItem(filterCommitModeStorageKey)).toBe("add");
      expect(loadFilterCommitMode()).toBe("add");
    });
  });

  test("an invalid stored value loads Replace", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(filterCommitModeStorageKey, "sideways");

      expect(loadFilterCommitMode()).toBe("replace");
    });
  });

  test("an unreadable store falls back to Replace", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const getItem = vi
        .spyOn(Storage.prototype, "getItem")
        .mockImplementation(() => {
          throw new Error("storage unavailable");
        });

      expect(loadFilterCommitMode()).toBe("replace");

      getItem.mockRestore();
    });
  });

  test("a failed write keeps the in-memory mode usable", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setItem = vi
        .spyOn(Storage.prototype, "setItem")
        .mockImplementation(() => {
          throw new Error("storage unavailable");
        });

      expect(() => saveFilterCommitMode("add")).not.toThrow();

      setItem.mockRestore();
    });
  });

  test("flipping swaps the two modes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(otherCommitMode("replace")).toBe("add");
      expect(otherCommitMode("add")).toBe("replace");
    });
  });
});
