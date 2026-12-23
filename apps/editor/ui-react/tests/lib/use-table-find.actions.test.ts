import { act, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import findHarnessModule from "./use-table-find-harness";
import runWithSetupModule from "../support/run-with-setup";

const {
  ALPHABET_NOTE_ID,
  note,
  pressShortcut,
  setFindQueryAndWait,
  setup,
  setupTest,
  shortcut,
} = findHarnessModule;

describe("useTableFind actions", () => {
  test("offers Search all only when the wider scope has a match", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const rows = [note(2, { denomination: "beta" })],
        allRows = [...rows, note(1, { denomination: "alpha" })],
        { result, input, onSearchAll } = setup({
          allRows,
          hasActiveFilters: true,
          rows,
        });

      act(() => {
        result.current.open();
      });
      act(() => {
        result.current.setQuery("alpha");
      });
      await waitFor(() => {
        expect(result.current.canSearchAll).toBe(true);
      });

      act(() => {
        result.current.searchAll();
      });

      expect(onSearchAll).toHaveBeenCalledTimes(1);
      expect(result.current.currentMatchId).toBeUndefined();
      expect(input).toHaveFocus();
    });
  });

  test("does not offer Search all for a query nothing can match", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("handles ctrl+F, F3 and Escape", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, onCloseFocus } = setup();

      pressShortcut(result, { ctrlKey: true, key: "f" });

      expect(result.current.isOpen).toBe(true);

      await setFindQueryAndWait(result, "alpha", 1);

      pressShortcut(result, { key: "F3" });

      expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID);

      pressShortcut(result, { key: "Escape" });

      expect(result.current.isOpen).toBe(false);
      expect(onCloseFocus).toHaveBeenCalledWith(ALPHABET_NOTE_ID);
    });
  });

  test("ignores keys it does not own", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("resets when the reset key changes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });
});
