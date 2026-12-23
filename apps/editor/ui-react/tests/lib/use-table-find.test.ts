import { act, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import findHarnessModule from "./use-table-find-harness";
import runWithSetupModule from "../support/run-with-setup";

const { ALPHABET_NOTE_ID, expectAlphaSearchState, note, setup, setupTest } =
  findHarnessModule;

describe("useTableFind", () => {
  test("opens, searches the painted rows and marks the matches", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, input } = setup();

      act(() => {
        result.current.open();
      });

      expect(result.current.isOpen).toBe(true);

      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      act(() => {
        result.current.setQuery("alpha");
      });

      await waitFor(() => {
        expect(result.current.matches.map((entry) => entry.id)).toStrictEqual([
          1,
          ALPHABET_NOTE_ID,
        ]);
      });

      expectAlphaSearchState(result);
    });
  });

  test("steps through matches with wrap-around", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = setup();

      act(() => {
        result.current.open();
      });
      act(() => {
        result.current.setQuery("alpha");
      });
      await waitFor(() => {
        expect(result.current.matches).toHaveLength(2);
      });

      act(() => {
        result.current.step(1);
      });

      expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID);

      act(() => {
        result.current.step(1);
      });

      expect(result.current.currentMatchId).toBe(1);
    });
  });

  test("falls back to the first match when the current one disappears", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, rerender, props } = setup();

      act(() => {
        result.current.open();
      });
      act(() => {
        result.current.setQuery("alpha");
      });
      await waitFor(() => {
        expect(result.current.currentMatchId).toBe(1);
      });

      {
        const nextRows = [note(ALPHABET_NOTE_ID, { denomination: "alphabet" })];

        rerender({ ...props, allRows: nextRows, rows: nextRows });
      }

      await waitFor(() => {
        expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID);
      });
    });
  });

  test("close clears the query and hands the match id to the screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, onCloseFocus } = setup();

      act(() => {
        result.current.open();
      });
      act(() => {
        result.current.setQuery("beta");
      });
      await waitFor(() => {
        expect(result.current.currentMatchId).toBe(2);
      });

      act(() => {
        result.current.close();
      });

      expect(onCloseFocus).toHaveBeenCalledWith(2);
      expect(result.current.isOpen).toBe(false);
      expect(result.current.query).toBe("");
      expect(result.current.matches).toStrictEqual([]);
    });
  });
});
