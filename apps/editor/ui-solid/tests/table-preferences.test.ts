/* oxlint-disable eslint/max-lines-per-function, vitest/max-expects -- Desktop hydration cases assert several storage keys together. */
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import tablePreferencesModule from "../src/lib/table-preferences";

const {
    ALL_NOTES_TABLE_STATE_KEY,
    TABLE_STATE_PREFIX,
    hydrateDesktopAllNotesTableState,
    hydrateDesktopTableStates,
    readDesktopTableStates,
  } = tablePreferencesModule,
  EXISTING_VALUE = "existing",
  setupTest = function setupTest(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
  },
  stubBridge = function stubBridge(result: unknown): ReturnType<typeof vi.fn> {
    const getTableStates = vi.fn(async (): Promise<unknown> => {
      await Promise.resolve();
      return result;
    });
    vi.stubGlobal("noteHarborDesktop", { getTableStates });
    return getTableStates;
  },
  runReadsStates = async function runReadsStates(): Promise<void> {
    await expect(readDesktopTableStates()).resolves.toBeUndefined();

    const getTableStates = stubBridge({
      ignoredArray: [1],
      // eslint-disable-next-line unicorn/no-null -- Exercises an intended null entry from the bridge.
      ignoredNull: null,
      ignoredText: "text",
      one: { sort: "name" },
    });

    await expect(readDesktopTableStates()).resolves.toStrictEqual({
      one: { sort: "name" },
    });
    expect(getTableStates).toHaveBeenCalledTimes(1);
  },
  runRejectsMissingToggle =
    async function runRejectsMissingToggle(): Promise<void> {
      vi.stubGlobal("noteHarborDesktop", { getTableStates: "missing" });

      await expect(readDesktopTableStates()).resolves.toBeUndefined();
    },
  runBridgeFailure = async function runBridgeFailure(): Promise<void> {
    vi.stubGlobal("noteHarborDesktop", {
      getTableStates: async (): Promise<void> => {
        await Promise.resolve();
        throw new Error("Failed.");
      },
    });

    await expect(readDesktopTableStates()).resolves.toBeUndefined();
  },
  runHydratesCollections =
    async function runHydratesCollections(): Promise<void> {
      stubBridge({
        "01": { sort: "leading" },
        "1": { sort: "name" },
        "1.5": { sort: "fraction" },
        "2": [1],
        "3": "text",
        "4": { sort: "existing" },
        abc: { sort: "bad" },
      });
      localStorage.setItem(`${TABLE_STATE_PREFIX}.4`, EXISTING_VALUE);

      await hydrateDesktopTableStates();

      expect(localStorage.getItem(`${TABLE_STATE_PREFIX}.1`)).toBe(
        JSON.stringify({ sort: "name" }),
      );
      expect(localStorage.getItem(`${TABLE_STATE_PREFIX}.4`)).toBe(
        EXISTING_VALUE,
      );
      expect(localStorage.getItem(`${TABLE_STATE_PREFIX}.01`)).toBeNull();
      expect(localStorage.getItem(`${TABLE_STATE_PREFIX}.1.5`)).toBeNull();
      expect(localStorage.getItem(`${TABLE_STATE_PREFIX}.2`)).toBeNull();
      expect(localStorage.getItem(`${TABLE_STATE_PREFIX}.3`)).toBeNull();
      expect(localStorage.getItem(`${TABLE_STATE_PREFIX}.NaN`)).toBeNull();
    },
  runHydratesAllNotes = async function runHydratesAllNotes(): Promise<void> {
    stubBridge({ allNotes: { hidden: ["notes"] }, other: { sort: "name" } });

    await hydrateDesktopAllNotesTableState();

    expect(localStorage.getItem(ALL_NOTES_TABLE_STATE_KEY)).toBe(
      JSON.stringify({ hidden: ["notes"] }),
    );
  },
  runSkipsAllNotes = async function runSkipsAllNotes(): Promise<void> {
    stubBridge({ allNotes: [1] });
    await hydrateDesktopAllNotesTableState();

    expect(localStorage.getItem(ALL_NOTES_TABLE_STATE_KEY)).toBeNull();

    stubBridge({ allNotes: { hidden: ["notes"] } });
    localStorage.setItem(ALL_NOTES_TABLE_STATE_KEY, EXISTING_VALUE);
    await hydrateDesktopAllNotesTableState();

    expect(localStorage.getItem(ALL_NOTES_TABLE_STATE_KEY)).toBe(
      EXISTING_VALUE,
    );
  },
  runWithoutBridge = async function runWithoutBridge(): Promise<void> {
    await hydrateDesktopTableStates();
    await hydrateDesktopAllNotesTableState();

    expect(localStorage.getItem(ALL_NOTES_TABLE_STATE_KEY)).toBeNull();
  };

describe("desktop table preferences", () => {
  test("reads plain record entries from the desktop bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runReadsStates);
  });

  test("treats a bridge without a callable reader as absent", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRejectsMissingToggle);
  });

  test("returns undefined when the desktop reader rejects", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runBridgeFailure);
  });

  test("hydrates only valid, unmapped collection ids", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runHydratesCollections);
  });

  test("hydrates the all-notes table state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runHydratesAllNotes);
  });

  test("skips all-notes state when invalid or already present", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSkipsAllNotes);
  });

  test("does nothing without a desktop bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runWithoutBridge);
  });
});
