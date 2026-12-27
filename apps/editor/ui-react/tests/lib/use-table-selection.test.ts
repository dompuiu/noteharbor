import { act, renderHook } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useTableSelection from "../../src/lib/use-table-selection";

const { makeNote } = fixturesModule,
  ROW_COUNT = 200,
  SMALL_ROW_COUNT = 20,
  SELECTED_NOTE_ID = 2,
  makeRows = function makeRows(count: number): readonly DomainTypes.Note[] {
    return Array.from({ length: count }, (_, index) =>
      makeNote({ display_order: index + 1, id: index + 1 }),
    );
  },
  registerStableDerivedTest = function registerStableDerivedTest(): void {
    test("rerender with same inputs keeps derived values stable", () => {
      expect.hasAssertions();

      const rows = makeRows(ROW_COUNT),
        { rerender, result } = renderHook(
          ({ input }: { readonly input: readonly DomainTypes.Note[] }) =>
            useTableSelection({ notes: input, orderedNotes: input }),
          { initialProps: { input: rows } },
        ),
        firstSelectedNotes = result.current.selectedNotes,
        firstIdSet = result.current.selectedIdSet;

      rerender({ input: rows });

      expect(result.current.selectedNotes).toBe(firstSelectedNotes);
      expect(result.current.selectedIdSet).toBe(firstIdSet);
    });
  },
  exerciseToggle = function exerciseToggle(): void {
    const rows = makeRows(SMALL_ROW_COUNT),
      { result } = renderHook(() =>
        useTableSelection({ notes: rows, orderedNotes: rows }),
      );

    act(() => {
      result.current.toggleNote(SELECTED_NOTE_ID);
    });

    expect(result.current.selectedIds).toStrictEqual([SELECTED_NOTE_ID]);
    expect(result.current.selectedNotes.map((note) => note.id)).toStrictEqual([
      SELECTED_NOTE_ID,
    ]);
  },
  registerToggleTest = function registerToggleTest(): void {
    test("selection toggle updates selected rows", () => {
      expect.hasAssertions();

      exerciseToggle();
    });
  };

describe("useTableSelection memoization", () => {
  registerStableDerivedTest();
  registerToggleTest();
});
