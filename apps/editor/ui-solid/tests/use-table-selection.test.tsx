/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Selection hook tests drive toggles against a small note list. */
import { describe, expect, test } from "vitest";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import fixturesModule from "./support/fixtures";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useTableSelection from "../src/lib/use-table-selection";

type Selection = ReturnType<typeof useTableSelection>;
const { flushStagedWrites, resolveStagedWrites } = solidHarness,
  { makeNote } = fixturesModule,
  THIRD_NOTE_ID = 3,
  requireSelection = function requireSelection(
    selection: Selection | undefined,
  ): Selection {
    if (selection === undefined) {
      throw new Error("Selection hook did not initialize");
    }
    return selection;
  },
  notes: ReturnType<typeof makeNote>[] = [
    makeNote({ id: 1 }),
    makeNote({ id: 2 }),
    makeNote({ id: THIRD_NOTE_ID }),
  ],
  renderSelection = function renderSelection(): {
    readonly selection: Selection;
    readonly setNotes: ReturnType<
      typeof createSignal<readonly ReturnType<typeof makeNote>[]>
    >[1];
  } {
    const [items, setNotes] =
        createSignal<readonly ReturnType<typeof makeNote>[]>(notes),
      state: { selection: Selection | undefined } = { selection: undefined },
      Harness = function Harness(): JSX.Element {
        state.selection = useTableSelection({
          notes: items,
          orderedNotes: items,
        });
        return <div>selection</div>;
      };
    render(() => <Harness />);
    return { selection: requireSelection(state.selection), setNotes };
  },
  runSelectionTest = async function runSelectionTest(): Promise<void> {
    const { selection, setNotes } = renderSelection();
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([]);
    expect(selection.selectedIdSet().size).toBe(0);
    expect(selection.allVisibleSelected()).toBe(false);
    expect(selection.someVisibleSelected()).toBe(false);
    expect(selection.selectedNotes()).toStrictEqual([]);

    selection.toggleNote(2);
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([2]);
    expect(selection.selectedNotes().map((note) => note.id)).toStrictEqual([2]);
    expect(selection.someVisibleSelected()).toBe(true);
    expect(selection.allVisibleSelected()).toBe(false);
    expect(selection.selectionTabArmedRef.current).toBe(true);

    selection.toggleNote(2);
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([]);
    expect(selection.selectionTabArmedRef.current).toBe(false);

    selection.toggleAllVisible();
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([1, 2, THIRD_NOTE_ID]);
    expect(selection.allVisibleSelected()).toBe(true);

    selection.toggleAllVisible();
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([]);

    selection.toggleNote(1);
    selection.toggleNote(2);
    flushStagedWrites();
    selection.setSelectedIds([THIRD_NOTE_ID]);
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([THIRD_NOTE_ID]);

    selection.setSelectedIds((current) => [...current, 1]);
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([THIRD_NOTE_ID, 1]);

    selection.toggleAllVisible();
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([THIRD_NOTE_ID, 1, 2]);

    setNotes([makeNote({ id: 1 }), makeNote({ id: THIRD_NOTE_ID })]);
    await resolveStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([THIRD_NOTE_ID, 1]);

    selection.clearSelection();
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([]);
    expect(selection.selectionTabArmedRef.current).toBe(false);

    setNotes(notes);
    await resolveStagedWrites();
    // Selecting a subset keeps the tab arm across additions.
    selection.toggleNote(1);
    flushStagedWrites();

    expect(selection.selectionTabArmedRef.current).toBe(true);

    selection.toggleNote(2);
    flushStagedWrites();

    expect(selection.selectionTabArmedRef.current).toBe(true);

    selection.toggleAllVisible();
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([1, 2, THIRD_NOTE_ID]);

    selection.toggleAllVisible();
    flushStagedWrites();

    expect(selection.selectedIds()).toStrictEqual([]);
  };

describe("table selection hook", () => {
  test("toggles, selects all, clears and prunes removed notes", async () => {
    expect.hasAssertions();

    await runSelectionTest();
  });
});
