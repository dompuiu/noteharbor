import { describe, expect, test } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import sidebarPinModule from "../../src/lib/sidebar-pin";

const { loadSidebarPinned, saveSidebarPinned, sidebarPinStorageKey } =
    sidebarPinModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
  },
  registerDefaultTest = function registerDefaultTest(): void {
    test("defaults to unpinned when nothing is stored", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        expect(loadSidebarPinned()).toBe(false);
      });
    });
  },
  registerRoundTripTest = function registerRoundTripTest(): void {
    test("round-trips through localStorage", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        saveSidebarPinned(true);

        expect(localStorage.getItem(sidebarPinStorageKey)).toBe("true");
        expect(loadSidebarPinned()).toBe(true);

        saveSidebarPinned(false);

        expect(loadSidebarPinned()).toBe(false);
      });
    });
  },
  registerStoredValueTests = function registerStoredValueTests(): void {
    // A bare `true` from another writer, a stale value, or a cleared store
    // Must never leave the rail pinned by accident.
    test("anything but the stored true value reads as unpinned", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        for (const value of ["1", "yes", "TRUE", "", "false"]) {
          localStorage.setItem(sidebarPinStorageKey, value);

          expect(loadSidebarPinned()).toBe(false);
        }
      });
    });
  };

describe("sidebar pin preference", () => {
  registerDefaultTest();
  registerRoundTripTest();
  registerStoredValueTests();
});
