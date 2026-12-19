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

function note(id: number, types: string[] = ["front"]): Note {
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
}

function noteNode(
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
}

function grouping(id: number, children: ShowcaseNode[] = []): ShowcaseNode {
  return makeShowcaseNode({
    id,
    node_type: "grouping",
    name: `G${id}`,
    children,
  });
}

function category(id: number, children: ShowcaseNode[] = []): ShowcaseNode {
  return makeShowcaseNode({
    id,
    node_type: "category",
    name: `C${id}`,
    children,
  });
}

describe("collectShowcasePreviewNotes", () => {
  test("walks depth-first in display order", () => {
    const nodes = [
      category(10, [
        noteNode(400, note(100)),
        grouping(20, [noteNode(410, note(300))]),
      ]),
      category(11, [noteNode(420, note(200))]),
    ];

    expect(
      collectShowcasePreviewNotes(nodes).map((entry) => entry.nodeId),
    ).toEqual([400, 410, 420]);
  });

  test("skips empty groupings and categories", () => {
    const nodes = [
      category(10, [grouping(20, [grouping(21, [])]), noteNode(400, note(1))]),
      category(11, []),
    ];

    expect(
      collectShowcasePreviewNotes(nodes).map((entry) => entry.nodeId),
    ).toEqual([400]);
  });
});

describe("getShowcasePreviewItems", () => {
  test("expands front then back and drops imageless notes", () => {
    const both = note(1, ["front", "back"]);
    const frontOnly = note(2, ["front"]);
    const imageless = makeNote({ id: 3, denomination: "x", images: [] });
    const nodes = [
      category(10, [
        noteNode(400, both),
        noteNode(401, frontOnly),
        noteNode(402, imageless),
      ]),
    ];

    const items = getShowcasePreviewItems(nodes);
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
    const noteValue = makeNote({
      id: 1,
      denomination: "1",
      updated_at: "r",
      images: [
        makeImage({ type: "front", variant: "thumbnail", localPath: "/t.jpg" }),
        makeImage({ type: "front", variant: "full", localPath: "/f.jpg" }),
      ],
    });
    const items = getShowcasePreviewItems([noteNode(400, noteValue)]);
    expect(items[0].src).toContain("/f.jpg");
  });
});

describe("findShowcasePreviewIndex", () => {
  test("finds the exact face and falls back to the node's first item", () => {
    const items = getShowcasePreviewItems([noteNode(400, note(1, ["back"]))]);
    expect(findShowcasePreviewIndex(items, 400, "back")).toBe(0);
    expect(findShowcasePreviewIndex(items, 400, "front")).toBe(0);
    expect(findShowcasePreviewIndex(items, 999, "front")).toBe(-1);
  });
});

describe("preview param", () => {
  test("parses and builds the search string", () => {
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
    const nodes = [
      category(10, [
        noteNode(400, note(1)),
        grouping(20, [grouping(21, [noteNode(410, note(2))])]),
      ]),
    ];
    expect(getShowcasePreviewContainingLevelId(nodes, 410)).toBe(21);
    expect(getShowcasePreviewContainingLevelId(nodes, 400)).toBeNull();
    expect(getShowcasePreviewContainingLevelId(nodes, 999)).toBeNull();
  });
});

describe("showcasePreviewLabel", () => {
  test("names the note without the side", () => {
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
