import { beforeEach, describe, expect, test, vi } from "vitest";
import filterCommitModeModule from "./filter-commit-mode";

const {
  defaultFilterCommitMode,
  filterCommitModeStorageKey,
  loadFilterCommitMode,
  otherCommitMode,
  saveFilterCommitMode,
} = filterCommitModeModule;

beforeEach(() => {
  window.localStorage.clear();
});

describe("filter commit mode storage", () => {
  test("defaults to Replace", () => {
    expect.hasAssertions();
    expect(defaultFilterCommitMode).toBe("replace");
    expect(loadFilterCommitMode()).toBe("replace");
  });

  test("round-trips the latched mode", () => {
    expect.hasAssertions();

    saveFilterCommitMode("add");

    expect(window.localStorage.getItem(filterCommitModeStorageKey)).toBe("add");
    expect(loadFilterCommitMode()).toBe("add");
  });

  test("an invalid stored value loads Replace", () => {
    expect.hasAssertions();

    window.localStorage.setItem(filterCommitModeStorageKey, "sideways");

    expect(loadFilterCommitMode()).toBe("replace");
  });

  test("an unreadable store falls back to Replace", () => {
    expect.hasAssertions();

    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("storage unavailable");
      });

    expect(loadFilterCommitMode()).toBe("replace");

    getItem.mockRestore();
  });

  test("a failed write keeps the in-memory mode usable", () => {
    expect.hasAssertions();

    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("storage unavailable");
      });

    expect(() => saveFilterCommitMode("add")).not.toThrow();

    setItem.mockRestore();
  });

  test("flipping swaps the two modes", () => {
    expect.hasAssertions();
    expect(otherCommitMode("replace")).toBe("add");
    expect(otherCommitMode("add")).toBe("replace");
  });
});
