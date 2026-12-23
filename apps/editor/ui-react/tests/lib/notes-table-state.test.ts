import { describe, expect, test } from "vitest";
import notesTableStateSupport from "./notes-table-state.support";
import runWithSetupModule from "../support/run-with-setup";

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
    setupTest,
    storageKey,
    tableStateStorageKey,
  } = notesTableStateSupport,
  registerStorageRoundTripTests =
    function registerStorageRoundTripTests(): void {
      test("keys one payload per collection", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          expect(tableStateStorageKey(collectionId)).toBe(storageKey);
          expect(tableStateStorageKey(otherCollectionId)).toBe(
            "noteharbor.notesTableState.12",
          );
        });
      });

      test("defaults to display order with every column visible", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          expect(loadTableState(collectionId)).toStrictEqual({
            sortDirection: "asc",
            sortKey: defaultSortKey,
            visibleColumnKeys: defaultVisibleColumnKeys(),
          });
        });
      });

      test("round-trips sort and columns", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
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
        });
      });

      test("ignores a sort key that no column sorts by", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          localStorage.setItem(
            storageKey,
            savedState({ sortKey: "not_a_column" }),
          );

          expect(loadTableState(collectionId).sortKey).toBe(defaultSortKey);
        });
      });

      test("normalises an unknown sort direction to ascending", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          localStorage.setItem(
            storageKey,
            savedState({ sortDirection: "sideways" }),
          );

          expect(loadTableState(collectionId).sortDirection).toBe("asc");
        });
      });

      test("drops column keys the picker cannot show", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          localStorage.setItem(
            storageKey,
            savedState({
              visibleColumnKeys: [
                "id",
                "denomination",
                "not_a_column",
                "selection",
              ],
            }),
          );

          expect(loadTableState(collectionId).visibleColumnKeys).toStrictEqual([
            "id",
            "denomination",
          ]);
        });
      });

      test("falls back to every column when none of the saved ones is a field", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          localStorage.setItem(
            storageKey,
            savedState({ visibleColumnKeys: ["id"] }),
          );

          expect(loadTableState(collectionId).visibleColumnKeys).toStrictEqual(
            defaultVisibleColumnKeys(),
          );
        });
      });
    },
  registerStorageSweepTests = function registerStorageSweepTests(): void {
    test("removes a corrupt payload instead of failing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        localStorage.setItem(storageKey, "{not json");

        expect(loadTableState(collectionId).sortKey).toBe(defaultSortKey);
        expect(localStorage.getItem(storageKey)).toBeNull();
      });
    });

    test("keeps filters, query and selection out of the payload", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        saveTableState(collectionId, {
          sortDirection: "desc",
          sortKey: "denomination",
          visibleColumnKeys: ["id", "denomination"],
        });

        const rawValue = localStorage.getItem(storageKey);

        expect(rawValue).not.toContain("filters");
        expect(rawValue).not.toContain("query");
        expect(rawValue).not.toContain("selectedIds");
      });
    });

    test("does nothing without a saved collection id", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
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
      });
    });

    test("prunes the saved state of a deleted collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        saveTableState(1, defaultTableState());
        saveTableState(2, defaultTableState());
        localStorage.setItem(
          "noteharbor.lastVisitedRoute",
          "/catalog/collections/2/view",
        );

        pruneTableStates([1]);

        expect(localStorage.getItem(tableStateStorageKey(1))).not.toBeNull();
        expect(localStorage.getItem(tableStateStorageKey(2))).toBeNull();
        expect(
          localStorage.getItem("noteharbor.lastVisitedRoute"),
        ).not.toBeNull();
      });
    });

    test("clears every saved table state for an import", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        saveTableState(1, defaultTableState());
        saveTableState(2, defaultTableState());
        localStorage.setItem(
          "noteharbor.notesTableState",
          JSON.stringify({ filters: { denomination: "AAA" } }),
        );
        localStorage.setItem(
          "noteharbor.notesTableColumns.1",
          JSON.stringify(["id", "denomination"]),
        );
        localStorage.setItem("noteharbor.lastVisitedRoute", "/elsewhere");
        localStorage.setItem("noteharbor.showcasePhotoSize", "large");

        clearAllTableStates();

        expect(localStorage.getItem("noteharbor.lastVisitedRoute")).toBe(
          "/elsewhere",
        );
        expect(localStorage.getItem("noteharbor.showcasePhotoSize")).toBe(
          "large",
        );
      });
    });

    test("sweeps the legacy global and per-collection keys", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        localStorage.setItem(
          "noteharbor.notesTableState",
          JSON.stringify({ filters: { denomination: "AAA" } }),
        );
        localStorage.setItem(
          "noteharbor.notesTableColumns.1",
          JSON.stringify(["id", "denomination"]),
        );
        localStorage.setItem(storageKey, savedState());

        clearLegacyTableState();

        expect(localStorage.getItem("noteharbor.notesTableState")).toBeNull();
        expect(
          localStorage.getItem("noteharbor.notesTableColumns.1"),
        ).toBeNull();
        expect(localStorage.getItem(storageKey)).toBe(savedState());
      });
    });
  };

describe("notes table state storage", () => {
  registerStorageRoundTripTests();
  registerStorageSweepTests();
});
