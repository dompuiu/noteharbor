import {
  type Component,
  type JSX,
  type NamedExoticComponent,
  type ReactNode,
  memo,
} from "react";
import type DomainTypes from "../../src/types/domain";

/*
 * Counts how many note rows actually rendered during an interaction. A row
 * renders when React calls its component body, which the memo boundary makes
 * a proxy for "this row's props changed"; a parent commit that leaves every
 * row's props alone leaves this at zero.
 *
 * The test file wraps the real row in a memoized tracker, so the tracker's
 * own shallow comparison decides when to count:
 *
 *   vi.mock("../../src/components/note-row", async (importOriginal) => {
 *     const actual = await importOriginal(),
 *       {
 *         default: { trackNoteRows },
 *       } = await import("../support/note-row-render-counter");
 *     return { default: trackNoteRows(actual.default) };
 *   });
 */
type ReadonlyComponent<Properties extends object> =
  | ((properties: Properties) => ReactNode | Promise<ReactNode>)
  | (new (
      properties: Properties,
      context?: unknown,
    ) => Component<Properties, unknown>);

interface NoteRowTrackedProperties {
  readonly note: DomainTypes.Note;
}

const noteRowRenders: { count: number; ids: number[] } = {
    count: 0,
    ids: [],
  },
  recordRowRender = function recordRowRender(noteId: number): void {
    noteRowRenders.count += 1;
    noteRowRenders.ids.push(noteId);
  },
  resetNoteRowRenders = function resetNoteRowRenders(): void {
    noteRowRenders.count = 0;
    noteRowRenders.ids = [];
  },
  noteRowRenderCount = function noteRowRenderCount(): number {
    return noteRowRenders.count;
  },
  trackNoteRows = function trackNoteRows(
    NoteRowComponent: ReadonlyComponent<NoteRowTrackedProperties>,
  ): NamedExoticComponent<NoteRowTrackedProperties> {
    // The wrapper is memoized the same way the real row is, so it is called only
    // When that row's props change rather than on every parent render.
    const NoteRowTracked = function NoteRowTracked(
      properties: NoteRowTrackedProperties,
    ): JSX.Element {
      recordRowRender(properties.note.id);
      return <NoteRowComponent {...properties} />;
    };
    return memo(NoteRowTracked);
  },
  noteRowRenderCounterModule = {
    noteRowRenderCount,
    noteRowRenders,
    resetNoteRowRenders,
    trackNoteRows,
  };

export default noteRowRenderCounterModule;
