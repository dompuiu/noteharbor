import { describe, expect, test } from "vitest";
import showcaseTreeModule from "../../src/lib/showcase-tree";
import showcaseTreeSupport from "./showcase-tree.support";

const {
    appendChildren,
    applyChildOrder,
    findNodeById,
    findNodeIdPath,
    findNodePath,
    removeNodeTree,
    reorderNodeTree,
    updateNodeTree,
  } = showcaseTreeModule,
  {
    APPENDED_NOTE_ID,
    MISSING_ID,
    NOTE_ID,
    SEEN_NOTE_ID,
    TOP_CATEGORY_ID,
    noteNode,
    requireNode,
    tree,
  } = showcaseTreeSupport;

describe("findNodePath", () => {
  test("returns the nodes along an id chain", () => {
    expect.hasAssertions();

    const path = findNodePath(tree(), [1, 2, SEEN_NOTE_ID]);

    expect(path.map((node) => node.id)).toStrictEqual([1, 2, SEEN_NOTE_ID]);
  });

  test("stops at the last resolvable level when an id is stale", () => {
    expect.hasAssertions();

    const path = findNodePath(tree(), [1, MISSING_ID]);

    expect(path.map((node) => node.id)).toStrictEqual([1]);
  });
});

describe("findNodeIdPath", () => {
  test("returns the id chain to a nested node", () => {
    expect.hasAssertions();
    expect(findNodeIdPath(tree(), SEEN_NOTE_ID)).toStrictEqual([
      1,
      2,
      SEEN_NOTE_ID,
    ]);
  });

  test("returns empty for an id not in the tree", () => {
    expect.hasAssertions();
    expect(findNodeIdPath(tree(), MISSING_ID)).toStrictEqual([]);
  });
});

describe("findNodeById", () => {
  test("finds a node at any depth", () => {
    expect.hasAssertions();
    expect(findNodeById(tree(), SEEN_NOTE_ID)?.id).toBe(SEEN_NOTE_ID);
  });

  test("returns undefined for a missing node", () => {
    expect.hasAssertions();
    expect(findNodeById(tree(), MISSING_ID)).toBeUndefined();
  });
});

describe("updateNodeTree", () => {
  test("replaces one nested node and keeps untouched references", () => {
    expect.hasAssertions();

    const before = tree(),
      after = updateNodeTree(before, SEEN_NOTE_ID, (node) => {
        const returnValue = {
          ...node,
          name: "updated",
        };
        return returnValue;
      });

    expect(requireNode(after, SEEN_NOTE_ID).name).toBe("updated");
    expect(findNodeById(after, NOTE_ID)).toBe(before[0].children.at(1));
    expect(after[1]).toBe(before[1]);
  });
});

describe("updateNodeTree part 2", () => {
  test("returns the same array when nothing changed", () => {
    expect.hasAssertions();

    const before = tree();

    expect(updateNodeTree(before, MISSING_ID, (node) => node)).toBe(before);
  });
});

describe("removeNodeTree", () => {
  test("removes a nested node and its subtree", () => {
    expect.hasAssertions();

    const after = removeNodeTree(tree(), 2);

    expect(findNodeById(after, 2)).toBeUndefined();
    expect(findNodeById(after, SEEN_NOTE_ID)).toBeUndefined();
    expect(findNodeById(after, NOTE_ID)?.id).toBe(NOTE_ID);
  });
});

describe("appendChildren", () => {
  test("appends to the matching parent anywhere in the tree", () => {
    expect.hasAssertions();

    const after = appendChildren(tree(), 2, [noteNode(APPENDED_NOTE_ID)]);

    expect(requireNode(after, 2).children.map((node) => node.id)).toStrictEqual(
      [SEEN_NOTE_ID, APPENDED_NOTE_ID],
    );
  });
});

describe("applyChildOrder", () => {
  test("orders the known ids and keeps the omitted ones at the end", () => {
    expect.hasAssertions();

    const children = [noteNode(1), noteNode(2), noteNode(NOTE_ID)];

    expect(
      applyChildOrder(children, [NOTE_ID, 1]).map((node) => node.id),
    ).toStrictEqual([NOTE_ID, 1, 2]);
  });
});

describe("reorderNodeTree", () => {
  test("reorders the top level when the parent is undefined", () => {
    expect.hasAssertions();

    const after = reorderNodeTree(tree(), undefined, [TOP_CATEGORY_ID, 1]);

    expect(after.map((node) => node.id)).toStrictEqual([TOP_CATEGORY_ID, 1]);
  });

  test("reorders a nested parent's children", () => {
    expect.hasAssertions();

    const after = reorderNodeTree(tree(), 1, [NOTE_ID, 2]);

    expect(requireNode(after, 1).children.map((node) => node.id)).toStrictEqual(
      [NOTE_ID, 2],
    );
  });
});
