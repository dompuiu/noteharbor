import { describe, expect, test, vi } from "vitest";
import sidebarPinModule from "../src/lib/sidebar-pin";

const { loadSidebarPinned, saveSidebarPinned, sidebarPinStorageKey } =
    sidebarPinModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.restoreAllMocks();
  },
  runRoundTrip = function runRoundTrip(): void {
    expect(loadSidebarPinned()).toBe(false);

    saveSidebarPinned(true);

    expect(localStorage.getItem(sidebarPinStorageKey)).toBe("true");
    expect(loadSidebarPinned()).toBe(true);

    saveSidebarPinned(false);

    expect(loadSidebarPinned()).toBe(false);
  },
  runReadFailure = function runReadFailure(): void {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(loadSidebarPinned()).toBe(false);
  },
  runWriteFailure = function runWriteFailure(): void {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => {
      saveSidebarPinned(true);
    }).not.toThrow();
  };

// eslint-disable-next-line max-lines-per-function -- covers each pin storage failure path.
describe("sidebar pin storage", () => {
  test("round-trips the pinned preference", () => {
    expect.hasAssertions();

    setupTest();
    runRoundTrip();
  });

  test("an unreadable stored value resolves to unpinned", () => {
    expect.hasAssertions();

    setupTest();
    runReadFailure();
  });

  test("a storage write failure does not block toggling", () => {
    expect.hasAssertions();

    setupTest();
    runWriteFailure();
  });
});
