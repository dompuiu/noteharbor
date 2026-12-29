import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import resolveGroupingCover from "../../src/lib/showcase-covers";

const { makeNote, makeShowcaseNode } = fixturesModule,
  THIRD_NODE_ID = 3,
  NESTED_NOTE_NODE_ID = 20,
  DEEP_NOTE_NODE_ID = 30,
  FIRST_NOTE_ID = 100,
  SECOND_NOTE_ID = 200,
  THIRD_NOTE_ID = 300,
  MANUAL_COVER_NOTE_ID = 999,
  note = function note(id: number): DomainTypes.Note {
    return makeNote({ denomination: String(id), id, issue_date: "2020" });
  },
  noteNode = function noteNode(
    id: number,
    noteId: number,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children: [],
      id,
      node_type: "note",
      note: note(noteId),
    });
  },
  grouping = function grouping(
    id: number,
    {
      children = [],
      ...extra
    }: Readonly<Partial<DomainTypes.ShowcaseNode>> = {},
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      cover_note: undefined,
      id,
      name: `Group ${id}`,
      node_type: "grouping",
      ...extra,
    });
  };

describe("resolveGroupingCover", () => {
  test("returns undefined when the grouping has no notes beneath it", () => {
    expect.hasAssertions();
    expect(resolveGroupingCover(grouping(1))).toBeUndefined();
  });

  test("returns the first own note", () => {
    expect.hasAssertions();

    const node = grouping(1, {
      children: [
        noteNode(2, FIRST_NOTE_ID),
        noteNode(THIRD_NODE_ID, SECOND_NOTE_ID),
      ],
    });

    expect(resolveGroupingCover(node)).toStrictEqual(note(FIRST_NOTE_ID));
  });
});

describe("resolveGroupingCover part 2", () => {
  test("descends depth-first in manual order", () => {
    expect.hasAssertions();

    const node = grouping(1, {
      children: [
        grouping(2, {
          children: [noteNode(NESTED_NOTE_NODE_ID, FIRST_NOTE_ID)],
        }),
        noteNode(THIRD_NODE_ID, SECOND_NOTE_ID),
      ],
    });

    expect(resolveGroupingCover(node)).toStrictEqual(note(FIRST_NOTE_ID));
  });
});

describe("resolveGroupingCover part 3", () => {
  test("recurses past an empty grouping to the next note", () => {
    expect.hasAssertions();

    const node = grouping(1, {
      children: [
        grouping(2),
        grouping(THIRD_NODE_ID, {
          children: [noteNode(DEEP_NOTE_NODE_ID, THIRD_NOTE_ID)],
        }),
      ],
    });

    expect(resolveGroupingCover(node)).toStrictEqual(note(THIRD_NOTE_ID));
  });
});

describe("resolveGroupingCover part 4", () => {
  test("the manual cover wins over the derived note", () => {
    expect.hasAssertions();

    const node = grouping(1, {
      children: [noteNode(2, FIRST_NOTE_ID)],
      cover_note: note(MANUAL_COVER_NOTE_ID),
      cover_note_id: MANUAL_COVER_NOTE_ID,
    });

    expect(resolveGroupingCover(node)).toStrictEqual(
      note(MANUAL_COVER_NOTE_ID),
    );
  });
});

describe("resolveGroupingCover part 5", () => {
  test("clearing the manual cover returns to the derived note", () => {
    expect.hasAssertions();

    const node = grouping(1, {
      children: [noteNode(2, FIRST_NOTE_ID)],
      cover_note: undefined,
    });

    expect(resolveGroupingCover(node)).toStrictEqual(note(FIRST_NOTE_ID));
  });
});
