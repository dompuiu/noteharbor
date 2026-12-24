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

    await runWithSetupModule(setupTest, () => {
      expect(defaultFilterCommitMode).toBe("replace");
      expect(loadFilterCommitMode()).toBe("replace");
    });
  });
});

describe("filter commit mode storage part 2", () => {
  test("round-trips the latched mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      saveFilterCommitMode("add");

      expect(localStorage.getItem(filterCommitModeStorageKey)).toBe("add");
      expect(loadFilterCommitMode()).toBe("add");
    });
  });
});

describe("filter commit mode storage part 3", () => {
  test("an invalid stored value loads Replace", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      localStorage.setItem(filterCommitModeStorageKey, "sideways");

      expect(loadFilterCommitMode()).toBe("replace");
    });
  });
});

describe("filter commit mode storage part 4", () => {
  test("an unreadable store falls back to Replace", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const getItem = vi
        .spyOn(Storage.prototype, "getItem")
        .mockImplementation(() => {
          throw new Error("storage unavailable");
        });

      expect(loadFilterCommitMode()).toBe("replace");

      getItem.mockRestore();
    });
  });
});

describe("filter commit mode storage part 5", () => {
  test("a failed write keeps the in-memory mode usable", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const setItem = vi
        .spyOn(Storage.prototype, "setItem")
        .mockImplementation(() => {
          throw new Error("storage unavailable");
        });

      expect(() => {
        saveFilterCommitMode("add");
      }).not.toThrow();

      setItem.mockRestore();
    });
  });
});

describe("filter commit mode storage part 6", () => {
  test("flipping swaps the two modes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      expect(otherCommitMode("replace")).toBe("add");
      expect(otherCommitMode("add")).toBe("replace");
    });
  });
});
