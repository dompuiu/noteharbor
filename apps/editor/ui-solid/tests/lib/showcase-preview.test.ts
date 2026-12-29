import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import showcasePreviewModule from "../../src/lib/showcase-preview";

const {
    buildShowcasePreviewSearch,
    collectShowcasePreviewNotes,
    findShowcasePreviewIndex,
    getShowcasePreviewContainingLevelId,
    getShowcasePreviewItems,
    parseShowcasePreviewParam,
    showcasePreviewLabel,
  } = showcasePreviewModule,
  { makeImage, makeNote, makeShowcaseNode } = fixturesModule,
  ROOT_CATEGORY_ID = 10,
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
  note = function note(
    id: number,
    types: readonly string[] = ["front"],
  ): DomainTypes.Note {
    return makeNote({
      denomination: `${id}`,
      id,
      images: types.map((type) => {
        const returnValue = makeImage({
          localPath: `/api/images/notes/${id}/${type}.jpg`,
          type,
          variant: "full",
        });
        return returnValue;
      }),
      updated_at: `rev-${id}`,
    });
  },
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children: [],
      id,
      name: undefined,
      node_type: "note",
      note: theNote,
    });
  },
  grouping = function grouping(
    id: number,
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name: `G${id}`,
      node_type: "grouping",
    });
  },
  category = function category(
    id: number,
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name: `C${id}`,
      node_type: "category",
    });
  },
  expectPreviewKeys = function expectPreviewKeys(
    items: ReturnType<typeof getShowcasePreviewItems>,
  ): void {
    expect(items.map((item) => `${item.nodeId}:${item.kind}`)).toStrictEqual([
      "400:front",
      "400:back",
      "401:front",
    ]);
  },
  expectLevel = function expectLevel(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
    expected?: number,
  ): void {
    expect(getShowcasePreviewContainingLevelId(nodes, nodeId)).toBe(expected);
  },
  runDepthFirst = function runDepthFirst(): void {
    const nestedNoteNode = noteNode(NESTED_NOTE_NODE_ID, note(THIRD_NOTE_ID)),
      nodes = [
        category(ROOT_CATEGORY_ID, [
          noteNode(FIRST_NOTE_NODE_ID, note(FIRST_NOTE_ID)),
          grouping(GROUPING_NODE_ID, [nestedNoteNode]),
        ]),
        category(SIBLING_CATEGORY_ID, [
          noteNode(LAST_NOTE_NODE_ID, note(SECOND_NOTE_ID)),
        ]),
      ];

    expect(
      collectShowcasePreviewNotes(nodes).map((entry) => entry.nodeId),
    ).toStrictEqual([
      FIRST_NOTE_NODE_ID,
      NESTED_NOTE_NODE_ID,
      LAST_NOTE_NODE_ID,
    ]);
  },
  runExpandsItems = function runExpandsItems(): void {
    const both = note(1, ["front", "back"]),
      frontOnly = note(2, ["front"]),
      imageless = makeNote({ denomination: "x", id: 3, images: [] }),
      nodes = [
        category(ROOT_CATEGORY_ID, [
          noteNode(FIRST_NOTE_NODE_ID, both),
          noteNode(SECOND_NOTE_NODE_ID, frontOnly),
          noteNode(IMAGELESS_NOTE_NODE_ID, imageless),
        ]),
      ],
      items = getShowcasePreviewItems(nodes);

    expectPreviewKeys(items);

    // Every item carries its note for the popover heading, including backs.
    expect(items.map((item) => item.note.id)).toStrictEqual([1, 1, 2]);
    expect(showcasePreviewLabel(items[1].note)).toBe("1");
  },
  runPrefersFull = function runPrefersFull(): void {
    const noteValue = makeNote({
        denomination: "1",
        id: 1,
        images: [
          makeImage({
            localPath: "/t.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({ localPath: "/f.jpg", type: "front", variant: "full" }),
        ],
        updated_at: "r",
      }),
      items = getShowcasePreviewItems([
        noteNode(FIRST_NOTE_NODE_ID, noteValue),
      ]);

    expect(items[0].src).toContain("/f.jpg");
  },
  expectParsedParameters = function expectParsedParameters(): void {
    expect(parseShowcasePreviewParam("410:back")).toStrictEqual({
      kind: "back",
      nodeId: 410,
    });
    expect(parseShowcasePreviewParam("410:side")).toBeUndefined();
    expect(parseShowcasePreviewParam()).toBeUndefined();
  },
  runPreviewParameter = function runPreviewParameter(): void {
    expectParsedParameters();

    expect(
      buildShowcasePreviewSearch({
        node: "20",
        previewKind: "front",
        previewNodeId: 410,
      }),
    ).toBe("?node=20&preview=410%3Afront");
    expect(
      buildShowcasePreviewSearch({
        node: undefined,
        previewKind: "front",
        previewNodeId: 410,
      }),
    ).toBe("?preview=410%3Afront");
  },
  runContainingLevel = function runContainingLevel(): void {
    const nestedGroup = grouping(NESTED_GROUPING_NODE_ID, [
        noteNode(NESTED_NOTE_NODE_ID, note(2)),
      ]),
      nodes = [
        category(ROOT_CATEGORY_ID, [
          noteNode(FIRST_NOTE_NODE_ID, note(1)),
          grouping(GROUPING_NODE_ID, [nestedGroup]),
        ]),
      ];

    expectLevel(nodes, NESTED_NOTE_NODE_ID, NESTED_GROUPING_NODE_ID);
    expectLevel(nodes, FIRST_NOTE_NODE_ID);
    expectLevel(nodes, MISSING_NODE_ID);
  };

describe("collectShowcasePreviewNotes", () => {
  test("walks depth-first in display order", () => {
    expect.hasAssertions();

    runDepthFirst();
  });
});

describe("collectShowcasePreviewNotes part 2", () => {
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
    ).toStrictEqual([FIRST_NOTE_NODE_ID]);
  });
});

describe("getShowcasePreviewItems", () => {
  test("expands front then back and drops imageless notes", () => {
    expect.hasAssertions();

    runExpandsItems();
  });
});

describe("getShowcasePreviewItems part 2", () => {
  test("prefers the full image over the thumbnail", () => {
    expect.hasAssertions();

    runPrefersFull();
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

    runPreviewParameter();
  });
});

describe("containing level", () => {
  test("returns the deepest grouping ancestor or undefined at root", () => {
    expect.hasAssertions();

    runContainingLevel();
  });
});

describe("showcasePreviewLabel", () => {
  test("names the note without the side", () => {
    expect.hasAssertions();
    expect(
      showcasePreviewLabel(
        makeNote({
          catalog_number: "17",
          denomination: "1 leu",
          issue_date: "1917",
        }),
      ),
    ).toBe("1 leu, Pick 17, 1917");
  });
});
