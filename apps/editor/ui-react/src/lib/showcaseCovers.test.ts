import { describe, expect, test } from "vitest";
import type { Note, ShowcaseNode } from "../types/domain";
import { makeNote, makeShowcaseNode } from "../test/fixtures";
import { resolveGroupingCover } from "./showcaseCovers";

const THIRD_NODE_ID = 3,
  NESTED_NOTE_NODE_ID = 20,
  DEEP_NOTE_NODE_ID = 30,
  FIRST_NOTE_ID = 100,
  SECOND_NOTE_ID = 200,
  THIRD_NOTE_ID = 300,
  MANUAL_COVER_NOTE_ID = 999,
  note = function note(id: number): Note {
    return makeNote({ id, denomination: String(id), issue_date: "2020" });
  },
  noteNode = function noteNode(id: number, noteId: number): ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: note(noteId),
      children: [],
    });
  },
  grouping = function grouping(
    id: number,
    children: ShowcaseNode[] = [],
    extra: Partial<ShowcaseNode> = {},
  ): ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "grouping",
      name: `Group ${id}`,
      cover_note: null,
      children,
      ...extra,
    });
  };

describe("resolveGroupingCover", () => {
  test("returns null when the grouping has no notes beneath it", () => {
    expect.hasAssertions();
    expect(resolveGroupingCover(grouping(1))).toBeNull();
  });

  test("returns the first own note", () => {
    expect.hasAssertions();

    const node = grouping(1, [
      noteNode(2, FIRST_NOTE_ID),
      noteNode(THIRD_NODE_ID, SECOND_NOTE_ID),
    ]);

    expect(resolveGroupingCover(node)).toEqual(note(FIRST_NOTE_ID));
  });

  test("descends depth-first in manual order", () => {
    expect.hasAssertions();

    const node = grouping(1, [
      grouping(2, [noteNode(NESTED_NOTE_NODE_ID, FIRST_NOTE_ID)]),
      noteNode(THIRD_NODE_ID, SECOND_NOTE_ID),
    ]);

    expect(resolveGroupingCover(node)).toEqual(note(FIRST_NOTE_ID));
  });

  test("recurses past an empty grouping to the next note", () => {
    expect.hasAssertions();

    const node = grouping(1, [
      grouping(2),
      grouping(THIRD_NODE_ID, [noteNode(DEEP_NOTE_NODE_ID, THIRD_NOTE_ID)]),
    ]);

    expect(resolveGroupingCover(node)).toEqual(note(THIRD_NOTE_ID));
  });

  test("the manual cover wins over the derived note", () => {
    expect.hasAssertions();

    const node = grouping(1, [noteNode(2, FIRST_NOTE_ID)], {
      cover_note: note(MANUAL_COVER_NOTE_ID),
      cover_note_id: MANUAL_COVER_NOTE_ID,
    });

    expect(resolveGroupingCover(node)).toEqual(note(MANUAL_COVER_NOTE_ID));
  });

  test("clearing the manual cover returns to the derived note", () => {
    expect.hasAssertions();

    const node = grouping(1, [noteNode(2, FIRST_NOTE_ID)], {
      cover_note: null,
    });

    expect(resolveGroupingCover(node)).toEqual(note(FIRST_NOTE_ID));
  });
});
