/* oxlint-disable eslint/max-lines-per-function -- equivalence cases share fixtures; splitting would hide the cases. */
import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import showcasePreviewModule from "../../src/lib/showcase-preview";
import showcaseTreeIndexModule from "../../src/lib/showcase-tree-index";
import showcaseTreeModule from "../../src/lib/showcase-tree";
import showcaseTreeSupport from "./showcase-tree.support";

const {
    buildShowcaseTreeIndex,
    findNodeByIdFromIndex,
    findNodeIdForNoteFromIndex,
    findNodeIdPathFromIndex,
    findParentIdFromIndex,
    noteCountForNodeFromIndex,
  } = showcaseTreeIndexModule,
  {
    catalogCounts,
    countNoteNodes,
    filterCatalogTree,
    findNodeById,
    findNodeIdForNote,
    findNodeIdPath,
    findParentId,
    moveNodeTree,
    reorderNodeTree,
  } = showcaseTreeModule,
  { collectShowcasePreviewNotes, getShowcasePreviewItems } =
    showcasePreviewModule,
  { makeImage, makeNote, makeShowcaseNode } = fixturesModule,
  {
    APPENDED_NOTE_ID,
    FIRST_SHELL_ID,
    MISSING_ID,
    NESTED_GROUP_ID,
    NOTE_ID,
    SEEN_NOTE_ID,
    TOP_CATEGORY_ID,
    catalogTree,
    requireNode,
    tree,
  } = showcaseTreeSupport,
  NOTE_A_NODE_ID = 201,
  NOTE_B_NODE_ID = 202,
  GROUP_NODE_ID = 90,
  ROOT_NODE_ID = 10,
  NOTE_A_ID = 101,
  NOTE_B_ID = 102,
  NOTE_A_RECORD_ID = 103,
  NOTE_B_RECORD_ID = 104,
  FILTER_COUNTS = {
    all: { complete: false, owned: 1, seen: 1, total: 6, unseen: 4 },
    owned: { complete: true, owned: 1, seen: 0, total: 1, unseen: 0 },
    seen: { complete: false, owned: 0, seen: 1, total: 1, unseen: 0 },
    unseen: { complete: false, owned: 0, seen: 0, total: 4, unseen: 4 },
  } as const,
  makePreviewNote = function makePreviewNote(
    id: number,
    denomination: string,
    types: readonly string[],
  ): DomainTypes.Note {
    return makeNote({
      denomination,
      id,
      images: types.map((type) =>
        makeImage({ localPath: `/${id}-${type}.jpg`, type, variant: "full" }),
      ),

      updated_at: `r-${id}`,
    });
  },
  previewTree = function previewTree(): readonly DomainTypes.ShowcaseNode[] {
    const noteA = makePreviewNote(NOTE_A_ID, "1", ["front", "back"]),
      noteB = makePreviewNote(NOTE_B_ID, "2", ["front"]);

    return [
      makeShowcaseNode({
        children: [
          makeShowcaseNode({
            children: [],
            id: NOTE_A_NODE_ID,
            node_type: "note",
            note: noteA,
          }),
          makeShowcaseNode({
            children: [
              makeShowcaseNode({
                children: [],
                id: NOTE_B_NODE_ID,
                node_type: "note",
                note: noteB,
              }),
            ],
            id: GROUP_NODE_ID,
            name: "Inner",
            node_type: "grouping",
          }),
        ],
        id: ROOT_NODE_ID,
        name: "Root",
        node_type: "category",
      }),
    ];
  },
  expectLookupParity = function expectLookupParity(
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): void {
    const index = buildShowcaseTreeIndex(nodes),
      ids = [
        1,
        2,
        NOTE_ID,
        SEEN_NOTE_ID,
        TOP_CATEGORY_ID,
        NESTED_GROUP_ID,
        FIRST_SHELL_ID,
        MISSING_ID,
      ];

    for (const id of ids) {
      expect(findNodeByIdFromIndex(index, id)).toBe(findNodeById(nodes, id));
      expect(findNodeIdPathFromIndex(index, id)).toStrictEqual(
        findNodeIdPath(nodes, id),
      );
      expect(findParentIdFromIndex(index, id)).toBe(findParentId(nodes, id));
    }

    expect(findNodeIdForNoteFromIndex(index, NOTE_A_RECORD_ID)).toBe(
      findNodeIdForNote(nodes, NOTE_A_RECORD_ID),
    );
    expect(findNodeIdForNoteFromIndex(index, NOTE_B_RECORD_ID)).toBe(
      findNodeIdForNote(nodes, NOTE_B_RECORD_ID),
    );
  },
  expectCountParity = function expectCountParity(
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): void {
    const index = buildShowcaseTreeIndex(nodes);

    expect(noteCountForNodeFromIndex(index, 1)).toBe(
      countNoteNodes([nodes[0]]),
    );
    expect(noteCountForNodeFromIndex(index, TOP_CATEGORY_ID)).toBe(
      countNoteNodes([nodes[1]]),
    );
    expect(noteCountForNodeFromIndex(index, NOTE_ID)).toBe(1);
    expect(noteCountForNodeFromIndex(index, FIRST_SHELL_ID)).toBe(0);
    expect(noteCountForNodeFromIndex(index, MISSING_ID)).toBe(0);
  },
  expectFilterParity = function expectFilterParity(): void {
    const nodes = catalogTree();

    for (const filter of ["all", "owned", "seen", "unseen"] as const) {
      const filtered = filterCatalogTree(nodes, filter),
        index = buildShowcaseTreeIndex(filtered),
        ids = Object.keys(index.byId).map(Number);

      expect(catalogCounts(filtered)).toStrictEqual(FILTER_COUNTS[filter]);

      for (const id of ids) {
        expect(findNodeByIdFromIndex(index, id)).toBe(
          findNodeById(filtered, id),
        );
      }
    }
  },
  expectPreviewParity = function expectPreviewParity(): void {
    const nodes = previewTree();

    expect(
      collectShowcasePreviewNotes(nodes).map((entry) => entry.nodeId),
    ).toStrictEqual([NOTE_A_NODE_ID, NOTE_B_NODE_ID]);
    expect(
      getShowcasePreviewItems(nodes).map((item) => item.alt),
    ).toStrictEqual(["1, Front", "1, Back", "2, Front"]);
  },
  expectMoveReorderParity = function expectMoveReorderParity(): void {
    const moved = moveNodeTree(tree(), {
        index: 0,
        nodeId: SEEN_NOTE_ID,
        parentId: TOP_CATEGORY_ID,
      }),
      movedIndex = buildShowcaseTreeIndex(moved),
      reordered = reorderNodeTree(moved, TOP_CATEGORY_ID, [SEEN_NOTE_ID]),
      appended = reorderNodeTree(tree(), 1, [NOTE_ID, 2, APPENDED_NOTE_ID]),
      appendedIndex = buildShowcaseTreeIndex(appended);

    expect(findNodeIdPathFromIndex(movedIndex, SEEN_NOTE_ID)).toStrictEqual(
      findNodeIdPath(moved, SEEN_NOTE_ID),
    );
    expect(findParentIdFromIndex(movedIndex, SEEN_NOTE_ID)).toBe(
      findParentId(moved, SEEN_NOTE_ID),
    );
    expect(
      requireNode(reordered, TOP_CATEGORY_ID).children.map((node) => node.id),
    ).toStrictEqual([SEEN_NOTE_ID]);
    expect(findNodeIdPathFromIndex(appendedIndex, NOTE_ID)).toStrictEqual([
      1,
      NOTE_ID,
    ]);
    expect(noteCountForNodeFromIndex(appendedIndex, 1)).toBe(
      countNoteNodes([requireNode(appended, 1)]),
    );
  };

describe("showcase tree index lookups", () => {
  test("matches tree walkers for ids, paths, parents, and note ids", () => {
    expect.hasAssertions();

    expectLookupParity(catalogTree());
  });

  test("matches findNodeIdForNote when only note_id is present", () => {
    expect.hasAssertions();

    const nodeId = 700,
      noteId = 701,
      nodes = [
        makeShowcaseNode({
          children: [],
          id: nodeId,
          node_type: "note",
          note_id: noteId,
        }),
      ],
      index = buildShowcaseTreeIndex(nodes);

    expect(findNodeIdForNoteFromIndex(index, noteId)).toBe(
      findNodeIdForNote(nodes, noteId),
    );
  });
});

describe("showcase tree index counts", () => {
  test("stores subtree note counts that match countNoteNodes", () => {
    expect.hasAssertions();

    expectCountParity(catalogTree());
  });
});

describe("showcase tree index equivalence", () => {
  test("filters and counts match the tree helpers", () => {
    expect.hasAssertions();

    expectFilterParity();
  });

  test("preview collection matches after indexable tree changes", () => {
    expect.hasAssertions();

    expectPreviewParity();
  });
});

describe("showcase tree index after mutations", () => {
  test("move and reorder keep index lookups aligned with helpers", () => {
    expect.hasAssertions();

    expectMoveReorderParity();
  });
});
