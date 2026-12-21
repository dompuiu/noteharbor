import { describe, expect, test } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import sidebarPinModule from "../../src/lib/sidebar-pin";

const { loadSidebarPinned, saveSidebarPinned, sidebarPinStorageKey } =
    sidebarPinModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
  };

describe("sidebar pin preference", () => {
  test("defaults to unpinned when nothing is stored", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(loadSidebarPinned()).toBe(false);
    });
  });

  test("round-trips through localStorage", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      saveSidebarPinned(true);

      expect(localStorage.getItem(sidebarPinStorageKey)).toBe("true");
      expect(loadSidebarPinned()).toBe(true);

      saveSidebarPinned(false);

      expect(loadSidebarPinned()).toBe(false);
    });
  });

  // A bare `true` from another writer, a stale value, or a cleared store must
  // Never leave the rail pinned by accident.
  test("anything but the stored true value reads as unpinned", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      for (const value of ["1", "yes", "TRUE", "", "false"]) {
        localStorage.setItem(sidebarPinStorageKey, value);

        expect(loadSidebarPinned()).toBe(false);
      }
    });
  });
});
