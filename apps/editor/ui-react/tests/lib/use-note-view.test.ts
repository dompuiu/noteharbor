import { type RenderHookResult, act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import noteViewModule from "../../src/lib/note-view";
import runWithSetupModule from "../support/run-with-setup";
import useNoteView from "../../src/lib/use-note-view";
import useTableSelection from "../../src/lib/use-table-selection";

interface NoteViewProperties {
  readonly notes: readonly DomainTypes.Note[];
  readonly removedNoteIds: readonly number[];
}

const { makeNote } = fixturesModule,
  ROW_COUNT = 200,
  MISSING_NOTE_ID = 999,
  EMPTY_CONDITIONS: readonly DomainTypes.FilterCondition[] = [],
  VISIBLE_COLUMN_KEYS = ["denomination", "collectionName", "grade"] as const,
  EMPTY_REMOVED_IDS: readonly number[] = [],
  makeRows = function makeRows(): readonly DomainTypes.Note[] {
    return Array.from({ length: ROW_COUNT }, (_, index) =>
      makeNote({ display_order: index + 1, id: index + 1 }),
    );
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  },
  renderNoteView = function renderNoteView(
    rows: readonly DomainTypes.Note[],
  ): RenderHookResult<ReturnType<typeof useNoteView>, NoteViewProperties> {
    return renderHook(
      ({ notes: inputNotes, removedNoteIds }: Readonly<NoteViewProperties>) => {
        const returnValue = useNoteView({
          conditions: EMPTY_CONDITIONS,
          notes: inputNotes,
          removedNoteIds,
          sortDirection: "asc",
          sortKey: undefined,
          visibleColumnKeys: VISIBLE_COLUMN_KEYS,
        });
        return returnValue;
      },
      { initialProps: { notes: rows, removedNoteIds: EMPTY_REMOVED_IDS } },
    );
  },
  exerciseStableView = function exerciseStableView(): void {
    const rows = makeRows(),
      { rerender, result } = renderNoteView(rows),
      firstOrdered = result.current.orderedNotes;

    rerender({ notes: rows, removedNoteIds: EMPTY_REMOVED_IDS });
    rerender({ notes: rows, removedNoteIds: EMPTY_REMOVED_IDS });

    expect(result.current.orderedNotes).toBe(firstOrdered);
    expect(vi.mocked(noteViewModule.applyNoteView)).toHaveBeenCalledTimes(1);
  },
  exerciseRemovedIdChange = function exerciseRemovedIdChange(): void {
    const rows = makeRows(),
      { rerender, result } = renderNoteView(rows),
      firstOrdered = result.current.orderedNotes;

    rerender({ notes: rows, removedNoteIds: [MISSING_NOTE_ID] });

    expect(result.current.orderedNotes).toBe(firstOrdered);
    expect(vi.mocked(noteViewModule.applyNoteView)).toHaveBeenCalledTimes(1);
  },
  noteViewOptions = function noteViewOptions(
    rows: readonly DomainTypes.Note[],
  ): Parameters<typeof useNoteView>[0] {
    return {
      conditions: EMPTY_CONDITIONS,
      notes: rows,
      removedNoteIds: EMPTY_REMOVED_IDS,
      sortDirection: "asc",
      sortKey: undefined,
      visibleColumnKeys: VISIBLE_COLUMN_KEYS,
    };
  },
  exerciseSelectionIsolation = function exerciseSelectionIsolation(): void {
    const rows = makeRows(),
      { result } = renderHook(() => {
        const view = useNoteView(noteViewOptions(rows));
        return {
          selection: useTableSelection({
            notes: rows,
            orderedNotes: view.orderedNotes,
          }),
        };
      });

    act(() => {
      result.current.selection.toggleNote(2);
    });

    expect(result.current.selection.selectedIds).toStrictEqual([2]);
    expect(vi.mocked(noteViewModule.applyNoteView)).toHaveBeenCalledTimes(1);
  },
  registerStableViewTest = function registerStableViewTest(): void {
    test("rerender with same inputs does not reapply the note view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseStableView);
    });
  },
  registerRemovedIdsTest = function registerRemovedIdsTest(): void {
    test("removed-id changes do not reapply the note view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseRemovedIdChange);
    });
  },
  registerSelectionIsolationTest =
    function registerSelectionIsolationTest(): void {
      test("selection toggles do not reapply the note view", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, exerciseSelectionIsolation);
      });
    };

vi.mock("../../src/lib/note-view", async (importOriginal) => {
  const actual = await importOriginal<{
    default: typeof noteViewModule;
  }>();
  return {
    default: {
      ...actual.default,
      applyNoteView: vi.fn(actual.default.applyNoteView),
    },
  };
});

describe("useNoteView memoization", () => {
  registerStableViewTest();
  registerRemovedIdsTest();
  registerSelectionIsolationTest();
});
