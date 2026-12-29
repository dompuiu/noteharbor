// @vitest-environment node
/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/sort-imports, vitest/max-expects -- Node environment fallbacks assert several modules together. */ import {
  describe,
  expect,
  test,
  vi,
} from "vitest";
import copyNoteDetailsModule from "../src/lib/copy-note-details";
import desktopBridgeModule from "../src/lib/desktop-bridge";
import lastVisitedRouteModule from "../src/lib/last-visited-route";
import menuBarModule from "../src/lib/menu-bar";
import assignLocation from "../src/lib/navigation";
import noop from "./support/noop";
import sidebarPinModule from "../src/lib/sidebar-pin";
import tablePreferencesModule from "../src/lib/table-preferences";
import tableViewStateModule from "../src/lib/table-view-state";
import tagChipPlanModule from "../src/lib/tag-chip-plan";

const { readStoredLastVisitedRoute, writeStoredLastVisitedRoute } =
    lastVisitedRouteModule,
  { attachMenuBarToggle, getMenuBarToggleBridge } = menuBarModule,
  { loadSidebarPinned, saveSidebarPinned } = sidebarPinModule,
  {
    hydrateDesktopAllNotesTableState,
    hydrateDesktopTableStates,
    readDesktopTableStates,
  } = tablePreferencesModule,
  {
    clearAllTableStates,
    clearLegacyTableState,
    defaultCollectionTableState,
    loadCollectionTableState,
    pruneTableStates,
    readStoredTableState,
    saveCollectionTableState,
    writeStoredTableState,
  } = tableViewStateModule,
  runStorageFallbacks = async function runStorageFallbacks(): Promise<void> {
    expect(loadSidebarPinned()).toBe(false);

    expect(() => {
      saveSidebarPinned(true);
    }).not.toThrow();
    await expect(readDesktopTableStates()).resolves.toBeUndefined();

    await hydrateDesktopTableStates();
    await hydrateDesktopAllNotesTableState();

    expect(readStoredLastVisitedRoute()).toBeUndefined();

    expect(() => {
      writeStoredLastVisitedRoute("/catalog/all-notes");
    }).not.toThrow();
    expect(getMenuBarToggleBridge()).toBeUndefined();
    expect(readStoredTableState("missing")).toBeUndefined();

    writeStoredTableState("saved", {});
    saveCollectionTableState(1, defaultCollectionTableState());

    expect(
      tagChipPlanModule.computeVisibleTagPlan([{ id: 1, name: "tag" }], 1),
    ).toStrictEqual({
      hiddenTags: [{ id: 1, name: "tag" }],
      visibleTags: [],
    });

    clearLegacyTableState();
    pruneTableStates([1]);
    clearAllTableStates();

    expect(loadCollectionTableState(1)).toStrictEqual(
      defaultCollectionTableState(),
    );

    const target = { addEventListener: noop, removeEventListener: noop },
      detach = attachMenuBarToggle(target, {
        bridge: { toggleMenuBar: vi.fn() },
      });

    detach();

    expect(desktopBridgeModule.getDesktopBridge()).toBeUndefined();

    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    assignLocation("/catalog/collections");

    expect(assign).toHaveBeenCalledWith("/catalog/collections");

    vi.unstubAllGlobals();
    Reflect.deleteProperty(globalThis, "navigator");
    {
      const detachedWithoutNavigator = attachMenuBarToggle(target, {
        bridge: { toggleMenuBar: vi.fn() },
      });

      detachedWithoutNavigator();
    }

    await expect(
      copyNoteDetailsModule.copyTextToClipboard("note"),
    ).resolves.toBeUndefined();
  };

describe("browser storage outside a window", () => {
  test("storage helpers resolve to their safe defaults", async () => {
    expect.hasAssertions();

    await runStorageFallbacks();
  });
});
