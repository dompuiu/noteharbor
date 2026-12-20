import { describe, expect, test } from "vitest";
import type { Note, ShowcaseNode } from "../types/domain";
import { makeImage, makeNote, makeShowcaseNode } from "../test/fixtures";
import {
  buildShowcasePreviewSearch,
  collectShowcasePreviewNotes,
  findShowcasePreviewIndex,
  getShowcasePreviewContainingLevelId,
  getShowcasePreviewItems,
  parseShowcasePreviewParam,
  showcasePreviewLabel,
} from "./showcasePreview";

const ROOT_CATEGORY_ID = 10,
  SIBLING_CATEGORY_ID = 11,
  GROUPING_NODE_ID = 20,
  NESTED_GROUPING_NODE_ID = 21,
  FIRST_NOTE_NODE_ID = 400,
  SECOND_NOTE_NODE_ID = 401,
  IMAGELESS_NOTE_NODE_ID = 402,
  NESTED_NOTE_NODE_ID = 410,
  LAST_NOTE_NODE_ID = 420,
  MISSING_NODE_ID = 999,
  FIRST_NOTE_ID = 100,
  SECOND_NOTE_ID = 200,
  THIRD_NOTE_ID = 300,
  note = function note(id: number, types: string[] = ["front"]): Note {
    return makeNote({
      id,
      denomination: `${id}`,
      updated_at: `rev-${id}`,
      images: types.map((type) =>
        makeImage({
          type,
          variant: "full",
          localPath: `/api/images/notes/${id}/${type}.jpg`,
        }),
      ),
    });
  },
  noteNode = function noteNode(
    id: number,
    theNote: Note,
    children: ShowcaseNode[] = [],
  ): ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      name: null,
      note: theNote,
      children,
    });
  },
  grouping = function grouping(
    id: number,
    children: ShowcaseNode[] = [],
  ): ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "grouping",
      name: `G${id}`,
      children,
    });
  },
  category = function category(
    id: number,
    children: ShowcaseNode[] = [],
  ): ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "category",
      name: `C${id}`,
      children,
    });
  };

describe("collectShowcasePreviewNotes", () => {
  test("walks depth-first in display order", () => {
    expect.hasAssertions();

    const nodes = [
      category(ROOT_CATEGORY_ID, [
        noteNode(FIRST_NOTE_NODE_ID, note(FIRST_NOTE_ID)),
        grouping(GROUPING_NODE_ID, [
          noteNode(NESTED_NOTE_NODE_ID, note(THIRD_NOTE_ID)),
        ]),
      ]),
      category(SIBLING_CATEGORY_ID, [
        noteNode(LAST_NOTE_NODE_ID, note(SECOND_NOTE_ID)),
      ]),
    ];

    expect(
      collectShowcasePreviewNotes(nodes).map((entry) => entry.nodeId),
    ).toEqual([FIRST_NOTE_NODE_ID, NESTED_NOTE_NODE_ID, LAST_NOTE_NODE_ID]);
  });

  test("skips empty groupings and categories", () => {
    expect.hasAssertions();

    const nodes = [
      category(ROOT_CATEGORY_ID, [
        grouping(GROUPING_NODE_ID, [grouping(NESTED_GROUPING_NODE_ID, [])]),
        noteNode(FIRST_NOTE_NODE_ID, note(1)),
      ]),
      category(SIBLING_CATEGORY_ID, []),
    ];

    expect(
      collectShowcasePreviewNotes(nodes).map((entry) => entry.nodeId),
    ).toEqual([FIRST_NOTE_NODE_ID]);
  });
});

describe("getShowcasePreviewItems", () => {
  test("expands front then back and drops imageless notes", () => {
    expect.hasAssertions();

    const both = note(1, ["front", "back"]),
      frontOnly = note(2, ["front"]),
      imageless = makeNote({ id: 3, denomination: "x", images: [] }),
      nodes = [
        category(ROOT_CATEGORY_ID, [
          noteNode(FIRST_NOTE_NODE_ID, both),
          noteNode(SECOND_NOTE_NODE_ID, frontOnly),
          noteNode(IMAGELESS_NOTE_NODE_ID, imageless),
        ]),
      ],
      items = getShowcasePreviewItems(nodes);

    expect(items.map((i) => `${i.nodeId}:${i.kind}`)).toEqual([
      "400:front",
      "400:back",
      "401:front",
    ]);
    // Every item carries its note for the popover heading, including backs.
    expect(items.map((i) => i.note.id)).toEqual([1, 1, 2]);
    expect(showcasePreviewLabel(items[1].note)).toBe("1");
  });

  test("prefers the full image over the thumbnail", () => {
    expect.hasAssertions();

    const noteValue = makeNote({
        id: 1,
        denomination: "1",
        updated_at: "r",
        images: [
          makeImage({
            type: "front",
            variant: "thumbnail",
            localPath: "/t.jpg",
          }),
          makeImage({ type: "front", variant: "full", localPath: "/f.jpg" }),
        ],
      }),
      items = getShowcasePreviewItems([
        noteNode(FIRST_NOTE_NODE_ID, noteValue),
      ]);

    expect(items[0].src).toContain("/f.jpg");
  });
});

describe("findShowcasePreviewIndex", () => {
  test("finds the exact face and falls back to the node's first item", () => {
    expect.hasAssertions();

    const items = getShowcasePreviewItems([
      noteNode(FIRST_NOTE_NODE_ID, note(1, ["back"])),
    ]);

    expect(findShowcasePreviewIndex(items, FIRST_NOTE_NODE_ID, "back")).toBe(0);
    expect(findShowcasePreviewIndex(items, FIRST_NOTE_NODE_ID, "front")).toBe(
      0,
    );
    expect(findShowcasePreviewIndex(items, MISSING_NODE_ID, "front")).toBe(-1);
  });
});

describe("preview param", () => {
  test("parses and builds the search string", () => {
    expect.hasAssertions();
    expect(parseShowcasePreviewParam("410:back")).toEqual({
      kind: "back",
      nodeId: 410,
    });
    expect(parseShowcasePreviewParam("410:side")).toBeNull();
    expect(parseShowcasePreviewParam(null)).toBeNull();
    expect(
      buildShowcasePreviewSearch({
        node: "20",
        previewNodeId: 410,
        previewKind: "front",
      }),
    ).toBe("?node=20&preview=410%3Afront");
    expect(
      buildShowcasePreviewSearch({
        node: null,
        previewNodeId: 410,
        previewKind: "front",
      }),
    ).toBe("?preview=410%3Afront");
  });
});

describe("containing level", () => {
  test("returns the deepest grouping ancestor or null at root", () => {
    expect.hasAssertions();

    const nodes = [
      category(ROOT_CATEGORY_ID, [
        noteNode(FIRST_NOTE_NODE_ID, note(1)),
        grouping(GROUPING_NODE_ID, [
          grouping(NESTED_GROUPING_NODE_ID, [
            noteNode(NESTED_NOTE_NODE_ID, note(2)),
          ]),
        ]),
      ]),
    ];

    expect(
      getShowcasePreviewContainingLevelId(nodes, NESTED_NOTE_NODE_ID),
    ).toBe(NESTED_GROUPING_NODE_ID);
    expect(
      getShowcasePreviewContainingLevelId(nodes, FIRST_NOTE_NODE_ID),
    ).toBeNull();
    expect(
      getShowcasePreviewContainingLevelId(nodes, MISSING_NODE_ID),
    ).toBeNull();
  });
});

describe("showcasePreviewLabel", () => {
  test("names the note without the side", () => {
    expect.hasAssertions();
    expect(
      showcasePreviewLabel(
        makeNote({
          denomination: "1 leu",
          catalog_number: "17",
          issue_date: "1917",
        }),
      ),
    ).toBe("1 leu, Pick 17, 1917");
  });
});
