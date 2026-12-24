import { describe, expect, test } from "vitest";
import notesTableStateCases from "./notes-table-state.cases";
import notesTableStateSupport from "./notes-table-state.support";
import runWithSetupModule from "../support/run-with-setup";

const { setupTest } = notesTableStateSupport,
  {
    runClearsAll,
    runCorruptPayload,
    runDefaultsState,
    runDropsUnsupportedColumns,
    runFallsBackColumns,
    runIgnoresSortKey,
    runKeysPayload,
    runKeepsFilterKeys,
    runMissingCollectionId,
    runNormalisesDirection,
    runPrunesDeleted,
    runRoundTrip,
    runSweepsLegacy,
  } = notesTableStateCases,
  registerBasics = function registerBasics(): void {
    test("keys one payload per collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runKeysPayload);
    });

    test("defaults to display order with every column visible", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runDefaultsState);
    });
  },
  registerRoundTrip = function registerRoundTrip(): void {
    test("round-trips sort and columns", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRoundTrip);
    });

    test("ignores a sort key that no column sorts by", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runIgnoresSortKey);
    });
  },
  registerColumnFallback = function registerColumnFallback(): void {
    test("normalises an unknown sort direction to ascending", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNormalisesDirection);
    });

    test("drops column keys the picker cannot show", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runDropsUnsupportedColumns);
    });
  },
  registerSweepBasics = function registerSweepBasics(): void {
    test("falls back to every column when none of the saved ones is a field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFallsBackColumns);
    });

    test("removes a corrupt payload instead of failing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCorruptPayload);
    });
  },
  registerSweepLong = function registerSweepLong(): void {
    test("keeps filters, query and selection out of the payload", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runKeepsFilterKeys);
    });

    test("does nothing without a saved collection id", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runMissingCollectionId);
    });
  },
  registerSweepCleanup = function registerSweepCleanup(): void {
    test("prunes the saved state of a deleted collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runPrunesDeleted);
    });

    test("clears every saved table state for an import", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runClearsAll);
    });

    test("sweeps the legacy global and per-collection keys", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSweepsLegacy);
    });
  };

describe("notes table state storage", () => {
  registerBasics();
  registerRoundTrip();
  registerColumnFallback();
  registerSweepBasics();
  registerSweepLong();
  registerSweepCleanup();
});
