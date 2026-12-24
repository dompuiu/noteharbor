import { expect } from "vitest";
import notesTableStateSupport from "./notes-table-state.support";

const {
    clearAllTableStates,
    clearLegacyTableState,
    collectionId,
    defaultSortKey,
    defaultTableState,
    defaultVisibleColumnKeys,
    loadTableState,
    otherCollectionId,
    pruneTableStates,
    savedState,
    saveTableState,
    storageKey,
    tableStateStorageKey,
  } = notesTableStateSupport,
  storeLegacyEntries = function storeLegacyEntries(): void {
    localStorage.setItem(
      "noteharbor.notesTableState",
      JSON.stringify({ filters: { denomination: "AAA" } }),
    );
    localStorage.setItem(
      "noteharbor.notesTableColumns.1",
      JSON.stringify(["id", "denomination"]),
    );
  },
  runKeysPayload = function runKeysPayload(): void {
    expect(tableStateStorageKey(collectionId)).toBe(storageKey);
    expect(tableStateStorageKey(otherCollectionId)).toBe(
      "noteharbor.notesTableState.12",
    );
  },
  runDefaultsState = function runDefaultsState(): void {
    expect(loadTableState(collectionId)).toStrictEqual({
      sortDirection: "asc",
      sortKey: defaultSortKey,
      visibleColumnKeys: defaultVisibleColumnKeys(),
    });
  },
  runRoundTrip = function runRoundTrip(): void {
    saveTableState(collectionId, {
      sortDirection: "desc",
      sortKey: "denomination",
      visibleColumnKeys: ["id", "denomination", "serial"],
    });

    expect(loadTableState(collectionId)).toStrictEqual({
      sortDirection: "desc",
      sortKey: "denomination",
      visibleColumnKeys: ["id", "denomination", "serial"],
    });
  },
  runIgnoresSortKey = function runIgnoresSortKey(): void {
    localStorage.setItem(storageKey, savedState({ sortKey: "not_a_column" }));

    expect(loadTableState(collectionId).sortKey).toBe(defaultSortKey);
  },
  runNormalisesDirection = function runNormalisesDirection(): void {
    localStorage.setItem(storageKey, savedState({ sortDirection: "sideways" }));

    expect(loadTableState(collectionId).sortDirection).toBe("asc");
  },
  runDropsUnsupportedColumns = function runDropsUnsupportedColumns(): void {
    localStorage.setItem(
      storageKey,
      savedState({
        visibleColumnKeys: ["id", "denomination", "not_a_column", "selection"],
      }),
    );

    expect(loadTableState(collectionId).visibleColumnKeys).toStrictEqual([
      "id",
      "denomination",
    ]);
  },
  runFallsBackColumns = function runFallsBackColumns(): void {
    localStorage.setItem(storageKey, savedState({ visibleColumnKeys: ["id"] }));

    expect(loadTableState(collectionId).visibleColumnKeys).toStrictEqual(
      defaultVisibleColumnKeys(),
    );
  },
  runCorruptPayload = function runCorruptPayload(): void {
    localStorage.setItem(storageKey, "{not json");

    expect(loadTableState(collectionId).sortKey).toBe(defaultSortKey);
    expect(localStorage.getItem(storageKey)).toBeNull();
  },
  runKeepsFilterKeys = function runKeepsFilterKeys(): void {
    saveTableState(collectionId, {
      sortDirection: "desc",
      sortKey: "denomination",
      visibleColumnKeys: ["id", "denomination"],
    });

    const rawValue = localStorage.getItem(storageKey);

    expect(rawValue).not.toContain("filters");
    expect(rawValue).not.toContain("query");
    expect(rawValue).not.toContain("selectedIds");
  },
  runMissingCollectionId = function runMissingCollectionId(): void {
    const missingCollectionId = 0;

    saveTableState(missingCollectionId, {
      sortDirection: "desc",
      sortKey: "denomination",
      visibleColumnKeys: ["id", "denomination"],
    });

    expect(localStorage).toHaveLength(0);
    expect(loadTableState(missingCollectionId)).toStrictEqual(
      defaultTableState(),
    );
  },
  runPrunesDeleted = function runPrunesDeleted(): void {
    saveTableState(1, defaultTableState());
    saveTableState(2, defaultTableState());
    localStorage.setItem(
      "noteharbor.lastVisitedRoute",
      "/catalog/collections/2/view",
    );

    pruneTableStates([1]);

    expect(localStorage.getItem(tableStateStorageKey(1))).not.toBeNull();
    expect(localStorage.getItem(tableStateStorageKey(2))).toBeNull();
    expect(localStorage.getItem("noteharbor.lastVisitedRoute")).not.toBeNull();
  },
  runClearsAll = function runClearsAll(): void {
    saveTableState(1, defaultTableState());
    saveTableState(2, defaultTableState());
    storeLegacyEntries();
    localStorage.setItem("noteharbor.lastVisitedRoute", "/elsewhere");
    localStorage.setItem("noteharbor.showcasePhotoSize", "large");

    clearAllTableStates();

    expect(localStorage.getItem("noteharbor.lastVisitedRoute")).toBe(
      "/elsewhere",
    );
    expect(localStorage.getItem("noteharbor.showcasePhotoSize")).toBe("large");
  },
  runSweepsLegacy = function runSweepsLegacy(): void {
    storeLegacyEntries();
    localStorage.setItem(storageKey, savedState());

    clearLegacyTableState();

    expect(localStorage.getItem("noteharbor.notesTableState")).toBeNull();
    expect(localStorage.getItem("noteharbor.notesTableColumns.1")).toBeNull();
    expect(localStorage.getItem(storageKey)).toBe(savedState());
  },
  notesTableStateCases = {
    runClearsAll,
    runCorruptPayload,
    runDefaultsState,
    runDropsUnsupportedColumns,
    runFallsBackColumns,
    runIgnoresSortKey,
    runKeepsFilterKeys,
    runKeysPayload,
    runMissingCollectionId,
    runNormalisesDirection,
    runPrunesDeleted,
    runRoundTrip,
    runSweepsLegacy,
  };

export default notesTableStateCases;
