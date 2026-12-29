import { describe, expect, test } from "vitest";
import showcaseTreeModule from "../../src/lib/showcase-tree";
import showcaseTreeSupport from "./showcase-tree.support";

const {
    appendPositionFor,
    countNoteNodes,
    moveNodeTree,
    showcaseNodeLabel,
    visibleChildNodes,
  } = showcaseTreeModule,
  {
    CHILD_ENTRY_ID,
    MISSING_ID,
    NESTED_GROUP_ID,
    NESTED_NOTE_ID,
    NOTE_ID,
    OUT_OF_RANGE_INDEX,
    SEEN_NOTE_ID,
    SIBLING_COUNT,
    TOP_CATEGORY_ID,
    UNKNOWN_SOURCE_ID,
    entryNode,
    grouping,
    makeNote,
    makeShowcaseNode,
    noteNode,
    requireNode,
    tree,
  } = showcaseTreeSupport;

describe("appendPositionFor", () => {
  test("counts the list as it stands after the source leaves", () => {
    expect.hasAssertions();

    const children = [grouping(2), noteNode(NOTE_ID), noteNode(SEEN_NOTE_ID)];

    expect(appendPositionFor(children, NOTE_ID)).toBe(2);
    expect(appendPositionFor(children, UNKNOWN_SOURCE_ID)).toBe(SIBLING_COUNT);
  });
});

describe("showcaseNodeLabel", () => {
  test("names a grouping by its own name", () => {
    expect.hasAssertions();
    expect(showcaseNodeLabel(grouping(2))).toBe("Group 2");
  });

  test("names a note by its display parts", () => {
    expect.hasAssertions();

    const node = makeShowcaseNode({
      id: 3,
      node_type: "note",
      note: makeNote({ denomination: "1 leu", issue_date: "1915" }),
    });

    expect(showcaseNodeLabel(node)).toContain("1 leu");
  });
});

describe("moveNodeTree", () => {
  test("reparents a note into a grouping at the requested index", () => {
    expect.hasAssertions();

    const before = tree(),
      after = moveNodeTree(before, { index: 1, nodeId: NOTE_ID, parentId: 2 });

    expect(requireNode(after, 1).children.map((node) => node.id)).toStrictEqual(
      [2],
    );
    expect(requireNode(after, 2).children.map((node) => node.id)).toStrictEqual(
      [SEEN_NOTE_ID, NOTE_ID],
    );
    // The caller's tree is untouched.
    expect(
      requireNode(before, 2).children.map((node) => node.id),
    ).toStrictEqual([SEEN_NOTE_ID]);
  });
});

describe("moveNodeTree part 2", () => {
  test("moves a grouping to the top level", () => {
    expect.hasAssertions();

    const after = moveNodeTree(tree(), {
      index: 0,
      nodeId: 2,
      parentId: undefined,
    });

    expect(after.map((node) => node.id)).toStrictEqual([2, 1, TOP_CATEGORY_ID]);
    expect(requireNode(after, 1).children.map((node) => node.id)).toStrictEqual(
      [NOTE_ID],
    );
  });
});

describe("moveNodeTree part 3", () => {
  test("clamps the index to the target list", () => {
    expect.hasAssertions();

    const after = moveNodeTree(tree(), {
      index: OUT_OF_RANGE_INDEX,
      nodeId: NOTE_ID,
      parentId: 2,
    });

    expect(requireNode(after, 2).children.map((node) => node.id)).toStrictEqual(
      [SEEN_NOTE_ID, NOTE_ID],
    );
  });
});

describe("moveNodeTree part 4", () => {
  test("refuses a target inside the moved subtree", () => {
    expect.hasAssertions();

    const before = tree();

    expect(moveNodeTree(before, { index: 0, nodeId: 1, parentId: 2 })).toBe(
      before,
    );
  });
});

describe("moveNodeTree part 5", () => {
  test("returns the tree unchanged for a missing node", () => {
    expect.hasAssertions();

    const before = tree();

    expect(
      moveNodeTree(before, { index: 0, nodeId: MISSING_ID, parentId: 2 }),
    ).toBe(before);
  });
});

describe("countNoteNodes", () => {
  test("counts note nodes at every depth", () => {
    expect.hasAssertions();
    expect(countNoteNodes(tree())).toBe(2);
  });

  test("is zero for an empty tree", () => {
    expect.hasAssertions();
    expect(countNoteNodes([])).toBe(0);
  });
});

describe("visibleChildNodes", () => {
  test("keeps everything in edit mode", () => {
    expect.hasAssertions();

    const children = [grouping(2), noteNode(NOTE_ID)];

    expect(visibleChildNodes(children, true)).toBe(children);
  });

  test("hides empty groupings in view mode but keeps notes", () => {
    expect.hasAssertions();

    const children = [grouping(2), noteNode(NOTE_ID)];

    expect(
      visibleChildNodes(children, false).map((node) => node.id),
    ).toStrictEqual([NOTE_ID]);
  });
});

describe("visibleChildNodes part 2", () => {
  test("keeps a grouping with a nested note in view mode", () => {
    expect.hasAssertions();

    const children = [
      grouping(2, [grouping(NESTED_GROUP_ID, [noteNode(NESTED_NOTE_ID)])]),
    ];

    expect(
      visibleChildNodes(children, false).map((node) => node.id),
    ).toStrictEqual([2]);
  });
});

describe("visibleChildNodes part 3", () => {
  test("hides a grouping holding only empty groupings in view mode", () => {
    expect.hasAssertions();

    const children = [grouping(2, [grouping(NESTED_GROUP_ID)])];

    expect(visibleChildNodes(children, false)).toStrictEqual([]);
  });

  test("keeps a grouping that holds a catalog entry", () => {
    expect.hasAssertions();

    const children = [grouping(2, [entryNode(CHILD_ENTRY_ID)])];

    expect(
      visibleChildNodes(children, false).map((node) => node.id),
    ).toStrictEqual([2]);
  });
});
