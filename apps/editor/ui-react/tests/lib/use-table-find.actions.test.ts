import { act, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import findHarnessModule from "./use-table-find-harness";
import runWithSetupModule from "../support/run-with-setup";

interface FindResultView {
  readonly current: {
    readonly currentMatchId: number | undefined;
    readonly open: () => void;
    readonly setQuery: (query: string) => void;
  };
}

const {
    ALPHABET_NOTE_ID,
    note,
    pressShortcut,
    setFindQueryAndWait,
    setup,
    setupTest,
    shortcut,
  } = findHarnessModule,
  startFindSearch = function startFindSearch(
    result: FindResultView,
    query: string,
  ): void {
    act(() => {
      result.current.open();
    });
    act(() => {
      result.current.setQuery(query);
    });
  },
  expectSearchAllFocused = function expectSearchAllFocused({
    input,
    onSearchAll,
    result,
  }: {
    readonly input: LockedHTMLInputElement;
    readonly onSearchAll: () => unknown;
    readonly result: FindResultView;
  }): void {
    expect(onSearchAll).toHaveBeenCalledTimes(1);
    expect(result.current.currentMatchId).toBeUndefined();
    expect(input).toHaveFocus();
  },
  verifyOffersSearchAllOnlyWhenThe =
    async function verifyOffersSearchAllOnlyWhenThe(): Promise<void> {
      const rows = [note(2, { denomination: "beta" })],
        allRows = [...rows, note(1, { denomination: "alpha" })],
        { result, input, onSearchAll } = setup({
          allRows,
          hasActiveFilters: true,
          rows,
        });

      startFindSearch(result, "alpha");
      await waitFor(() => {
        expect(result.current.canSearchAll).toBe(true);
      });

      act(() => {
        result.current.searchAll();
      });

      expectSearchAllFocused({ input, onSearchAll, result });
    },
  verifyDoesNotOfferSearchAllFor =
    async function verifyDoesNotOfferSearchAllFor(): Promise<void> {
      const rows = [note(2, { denomination: "beta" })],
        { result } = setup({ hasActiveFilters: true, rows });

      act(() => {
        result.current.open();
      });
      act(() => {
        result.current.setQuery("nonsense");
      });

      await waitFor(() => {
        expect(result.current.pending).toBe(false);
      });

      expect(result.current.canSearchAll).toBe(false);
    },
  verifyHandlesCtrlFF3AndEscape =
    async function verifyHandlesCtrlFF3AndEscape(): Promise<void> {
      const { result, onCloseFocus } = setup();

      pressShortcut(result, { ctrlKey: true, key: "f" });

      expect(result.current.isOpen).toBe(true);

      await setFindQueryAndWait(result, "alpha", 1);

      pressShortcut(result, { key: "F3" });

      expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID);

      pressShortcut(result, { key: "Escape" });

      expect(result.current.isOpen).toBe(false);
      expect(onCloseFocus).toHaveBeenCalledWith(ALPHABET_NOTE_ID);
    },
  verifyIgnoresKeysItDoesNotOwn =
    function verifyIgnoresKeysItDoesNotOwn(): void {
      const { result } = setup();

      expect(result.current.handleShortcut(shortcut({ key: "a" }).event)).toBe(
        false,
      );
      expect(result.current.handleShortcut(shortcut({ key: "F3" }).event)).toBe(
        false,
      );
      expect(
        result.current.handleShortcut(shortcut({ key: "Escape" }).event),
      ).toBe(false);
    },
  verifyResetsWhenTheResetKeyChanges =
    async function verifyResetsWhenTheResetKeyChanges(): Promise<void> {
      const { result, rerender, props } = setup({ resetKey: 1 });

      act(() => {
        result.current.open();
      });
      act(() => {
        result.current.setQuery("alpha");
      });
      await waitFor(() => {
        expect(result.current.matches).toHaveLength(2);
      });

      rerender({ ...props, resetKey: 2 });

      expect(result.current.isOpen).toBe(false);
      expect(result.current.query).toBe("");
    };

describe("useTableFind actions 1", () => {
  test("offers Search all only when the wider scope has a match", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyOffersSearchAllOnlyWhenThe);
  });

  test("does not offer Search all for a query nothing can match", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyDoesNotOfferSearchAllFor);
  });

  test("handles ctrl+F, F3 and Escape", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyHandlesCtrlFF3AndEscape);
  });
});

describe("useTableFind actions 2", () => {
  test("ignores keys it does not own", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyIgnoresKeysItDoesNotOwn);
  });

  test("resets when the reset key changes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyResetsWhenTheResetKeyChanges);
  });
});
