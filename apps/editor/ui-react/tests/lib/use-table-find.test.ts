import { act, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import findHarnessModule from "./use-table-find-harness";
import runWithSetupModule from "../support/run-with-setup";

interface FindOpenView {
  readonly current: {
    readonly open: () => void;
    readonly setQuery: (query: string) => void;
  };
}

interface FindCursorView extends FindOpenView {
  readonly current: FindOpenView["current"] & {
    readonly currentMatchId: number | undefined;
    readonly step: (direction: number) => void;
  };
}

const { ALPHABET_NOTE_ID, expectAlphaSearchState, note, setup, setupTest } =
    findHarnessModule,
  openFind = function openFind(result: FindOpenView): void {
    act(() => {
      result.current.open();
    });
  },
  queryFind = function queryFind(result: FindOpenView, query: string): void {
    act(() => {
      result.current.setQuery(query);
    });
  },
  stepFind = function stepFind(result: FindCursorView): void {
    act(() => {
      result.current.step(1);
    });
  },
  verifyOpensSearchesThePaintedRowsAnd =
    async function verifyOpensSearchesThePaintedRowsAnd(): Promise<void> {
      const { result, input } = setup();
      openFind(result);

      expect(result.current.isOpen).toBe(true);

      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      queryFind(result, "alpha");
      await waitFor(() => {
        expect(result.current.matches.map((entry) => entry.id)).toStrictEqual([
          1,
          ALPHABET_NOTE_ID,
        ]);
      });

      expectAlphaSearchState(result);
    },
  verifyStepsThroughMatchesWithWrapAround =
    async function verifyStepsThroughMatchesWithWrapAround(): Promise<void> {
      const { result } = setup();
      openFind(result);
      queryFind(result, "alpha");
      await waitFor(() => {
        expect(result.current.matches).toHaveLength(2);
      });
      stepFind(result);

      expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID);

      stepFind(result);

      expect(result.current.currentMatchId).toBe(1);
    },
  verifyFallsBackToTheFirstMatch =
    async function verifyFallsBackToTheFirstMatch(): Promise<void> {
      const { result, rerender, props } = setup();
      openFind(result);
      queryFind(result, "alpha");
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
    },
  verifyCloseClearsTheQueryAndHands =
    async function verifyCloseClearsTheQueryAndHands(): Promise<void> {
      const { result, onCloseFocus } = setup();
      openFind(result);
      queryFind(result, "beta");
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
    };

describe("useTableFind 1 1", () => {
  test("opens, searches the painted rows and marks the matches", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyOpensSearchesThePaintedRowsAnd);
  });

  test("steps through matches with wrap-around", async () => {
    expect.hasAssertions();

    await runWithSetupModule(
      setupTest,
      verifyStepsThroughMatchesWithWrapAround,
    );
  });
});

describe("useTableFind 1 2", () => {
  test("falls back to the first match when the current one disappears", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyFallsBackToTheFirstMatch);
  });
});

describe("useTableFind 2", () => {
  test("close clears the query and hands the match id to the screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyCloseClearsTheQueryAndHands);
  });
});
