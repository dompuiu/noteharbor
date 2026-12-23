import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import showcaseTreeModule from "../../src/lib/showcase-tree";

const {
    appendChildren,
    appendPositionFor,
    applyChildOrder,
    catalogCounts,
    catalogEntryCaption,
    catalogEntryIdentity,
    catalogEntryLabel,
    catalogEntryState,
    catalogPresentationNotes,
    countNoteNodes,
    filterCatalogTree,
    findNodeById,
    findNodeIdForNote,
    findNodeIdPath,
    findNodePath,
    moveNodeTree,
    nodeCatalogState,
    normalizeCatalogEntry,
    noteOwnedInTree,
    removeNodeTree,
    reorderNodeTree,
    sameCatalogEntry,
    setNoteOwned,
    showcaseCountLabel,
    showcaseNodeLabel,
    showcaseNoteState,
    updateNodeTree,
    visibleChildNodes,
  } = showcaseTreeModule,
  { makeCatalogEntry, makeNote, makeShowcaseNode } = fixturesModule,
  NOTE_ID = 3,
  SEEN_NOTE_ID = 4,
  ADDITIONAL_OWNED_NOTE_ID = 5,
  APPENDED_NOTE_ID = 6,
  NESTED_NOTE_ID = 7,
  CHILD_ENTRY_ID = 8,
  FIRST_SHELL_ID = 20,
  SECOND_SHELL_ID = 21,
  THIRD_SHELL_ID = 22,
  FOURTH_SHELL_ID = 23,
  EXTRA_SHELL_ID = 30,
  TOP_CATEGORY_ID = 5,
  NESTED_GROUP_ID = 6,
  SIBLING_GROUP_ID = 3,
  NOTE_ID_OFFSET = 100,
  NOTE_RECORD_ID = NOTE_ID + NOTE_ID_OFFSET,
  MISSING_ID = 999,
  UNKNOWN_SOURCE_ID = 99,
  SIBLING_COUNT = 3,
  OUT_OF_RANGE_INDEX = 99,
  noteNode = function noteNode(id: number): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children: [],
      id,
      name: undefined,
      node_type: "note",
    });
  },
  grouping = function grouping(
    id: number,
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name: `Group ${id}`,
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
      name: `Category ${id}`,
      node_type: "category",
    });
  },
  requireNode = function requireNode(
    nodes: readonly DomainTypes.ShowcaseNode[],
    id: number,
  ): DomainTypes.ShowcaseNode {
    const node = findNodeById(nodes, id);

    if (!node) {
      throw new Error(`expected node ${id} in the tree`);
    }

    return node;
  },
  // Category 1 > [Group 2 > note 4, note 3], category 5.
  tree = function tree(): readonly DomainTypes.ShowcaseNode[] {
    return [
      category(1, [grouping(2, [noteNode(SEEN_NOTE_ID)]), noteNode(NOTE_ID)]),
      category(TOP_CATEGORY_ID),
    ];
  },
  entryNode = function entryNode(id: number): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children: [],
      entry: makeCatalogEntry({
        catalog_number: "22a",
        denomination: "20 lei",
        issue_date: "1877",
        source: "Pick catalog",
      }),
      id,
      node_type: "catalog_entry",
    });
  },
  noteLeaf = function noteLeaf(
    id: number,
    isOwned: boolean,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: makeNote({ id: id + NOTE_ID_OFFSET, owned: isOwned }),
    });
  },
  // Category 1 > grouping 2 > shells 20 and 21; shell 22 and owned note leaf 3
  // Under category 1; category 5 > grouping 6 > shell 23, seen note leaf 4.
  catalogTree = function catalogTree(): readonly DomainTypes.ShowcaseNode[] {
    return [
      category(1, [
        grouping(2, [entryNode(FIRST_SHELL_ID), entryNode(SECOND_SHELL_ID)]),
        entryNode(THIRD_SHELL_ID),
        noteLeaf(NOTE_ID, true),
      ]),
      category(TOP_CATEGORY_ID, [
        grouping(NESTED_GROUP_ID, [entryNode(FOURTH_SHELL_ID)]),
        noteLeaf(SEEN_NOTE_ID, false),
      ]),
    ];
  };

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

  test("refuses a target inside the moved subtree", () => {
    expect.hasAssertions();

    const before = tree();

    expect(moveNodeTree(before, { index: 0, nodeId: 1, parentId: 2 })).toBe(
      before,
    );
  });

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

  test("keeps a grouping with a nested note in view mode", () => {
    expect.hasAssertions();

    const children = [
      grouping(2, [grouping(NESTED_GROUP_ID, [noteNode(NESTED_NOTE_ID)])]),
    ];

    expect(
      visibleChildNodes(children, false).map((node) => node.id),
    ).toStrictEqual([2]);
  });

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

// ── Catalog fixtures ──────────────────────────────────────────────────────

describe("catalogEntryState", () => {
  test("a planned shell is always unseen", () => {
    expect.hasAssertions();
    expect(catalogEntryState()).toBe("unseen");
    expect(nodeCatalogState(entryNode(FIRST_SHELL_ID))).toBe("unseen");
    expect(nodeCatalogState(entryNode(SECOND_SHELL_ID))).toBe("unseen");
  });
});

describe("showcaseNoteState", () => {
  test("a note leaf follows the note's owned flag", () => {
    expect.hasAssertions();
    expect(showcaseNoteState(noteLeaf(NOTE_ID, true))).toBe("owned");
    expect(showcaseNoteState(noteLeaf(SEEN_NOTE_ID, false))).toBe("seen");
  });
});

describe("nodeCatalogState", () => {
  test("answers for entries and note leaves but not containers", () => {
    expect.hasAssertions();
    expect(nodeCatalogState(entryNode(FIRST_SHELL_ID))).toBe("unseen");
    expect(nodeCatalogState(noteLeaf(NOTE_ID, true))).toBe("owned");
    expect(nodeCatalogState(category(1))).toBeUndefined();
    expect(nodeCatalogState(grouping(2))).toBeUndefined();
  });
});

describe("normalizeCatalogEntry and sameCatalogEntry", () => {
  test("normalizes the five metadata fields to trimmed strings", () => {
    expect.hasAssertions();
    expect(
      normalizeCatalogEntry({
        catalog_number: " 22a ",
        denomination: " 20 lei",
        issue_date: "1877 ",
        notes: " Watch the overprint. ",
      }),
    ).toStrictEqual({
      catalog_number: "22a",
      denomination: "20 lei",
      issue_date: "1877",
      notes: "Watch the overprint.",
      source: "",
    });
  });

  test("compares metadata ignoring surrounding whitespace", () => {
    expect.hasAssertions();
    expect(
      sameCatalogEntry(
        { catalog_number: " 22a", denomination: "20 lei" },
        { catalog_number: "22a ", denomination: "20 lei " },
      ),
    ).toBe(true);
    expect(
      sameCatalogEntry({ catalog_number: "22a" }, { catalog_number: "22b" }),
    ).toBe(false);
  });
});

describe("catalogPresentationNotes", () => {
  test("keeps one slide per owned note leaf and skips seen notes and shells", () => {
    expect.hasAssertions();

    const tree = [
      category(1, [
        grouping(2, [
          entryNode(FIRST_SHELL_ID),
          noteLeaf(ADDITIONAL_OWNED_NOTE_ID, true),
        ]),
        noteLeaf(NOTE_ID, true),
        noteLeaf(SEEN_NOTE_ID, false),
      ]),
    ];

    expect(
      catalogPresentationNotes(tree).map(
        (slide: { readonly nodeId: number }) => slide.nodeId,
      ),
    ).toStrictEqual([ADDITIONAL_OWNED_NOTE_ID, NOTE_ID]);
  });

  test("a slide carries the leaf's own note", () => {
    expect.hasAssertions();

    const tree = [entryNode(EXTRA_SHELL_ID), noteLeaf(NESTED_NOTE_ID, true)];

    expect(catalogPresentationNotes(tree)).toStrictEqual([
      { nodeId: NESTED_NOTE_ID, note: noteLeaf(NESTED_NOTE_ID, true).note },
    ]);
  });
});

describe("catalogCounts", () => {
  test("counts entries and note leaves by state at every depth", () => {
    expect.hasAssertions();
    expect(catalogCounts(catalogTree())).toStrictEqual({
      complete: false,
      owned: 1,
      seen: 1,
      total: 6,
      unseen: 4,
    });
  });

  test("is complete only when nothing is seen or unseen", () => {
    expect.hasAssertions();

    const tree = [
      category(1, [
        noteLeaf(NOTE_ID, true),
        noteLeaf(ADDITIONAL_OWNED_NOTE_ID, true),
      ]),
    ];

    expect(catalogCounts(tree)).toMatchObject({
      complete: true,
      owned: 2,
      seen: 0,
      unseen: 0,
    });
  });

  test("an empty tree is not complete", () => {
    expect.hasAssertions();
    expect(catalogCounts([])).toMatchObject({
      complete: false,
      total: 0,
    });
  });
});

describe("filterCatalogTree", () => {
  test("all hands the tree back untouched", () => {
    expect.hasAssertions();

    const tree = catalogTree();

    expect(filterCatalogTree(tree, "all")).toBe(tree);
  });

  test("keeps owned note leaves and drops the groupings around them", () => {
    expect.hasAssertions();

    const filtered = filterCatalogTree(catalogTree(), "owned");

    expect(findNodeById(filtered, NOTE_ID)?.id).toBe(NOTE_ID);
    expect(findNodeById(filtered, 2)).toBeUndefined();
    expect(findNodeById(filtered, FIRST_SHELL_ID)).toBeUndefined();
    expect(findNodeById(filtered, TOP_CATEGORY_ID)).toBeUndefined();
  });

  test("keeps every shell and drops the note leaves", () => {
    expect.hasAssertions();

    const filtered = filterCatalogTree(catalogTree(), "unseen");

    expect(findNodeById(filtered, THIRD_SHELL_ID)?.id).toBe(THIRD_SHELL_ID);
    expect(
      findNodeById(filtered, 2)?.children.map((node) => node.id),
    ).toStrictEqual([FIRST_SHELL_ID, SECOND_SHELL_ID]);
    expect(findNodeById(filtered, NOTE_ID)).toBeUndefined();
    expect(findNodeById(filtered, SEEN_NOTE_ID)).toBeUndefined();
  });

  test("keeps seen note leaves", () => {
    expect.hasAssertions();

    const filtered = filterCatalogTree(catalogTree(), "seen");

    expect(findNodeById(filtered, SEEN_NOTE_ID)?.id).toBe(SEEN_NOTE_ID);
    expect(findNodeById(filtered, NESTED_GROUP_ID)).toBeUndefined();
    expect(findNodeById(filtered, NOTE_ID)).toBeUndefined();
  });

  test("returns an empty tree when nothing matches", () => {
    expect.hasAssertions();

    const tree = [category(1, [noteLeaf(NOTE_ID, true)])];

    expect(filterCatalogTree(tree, "unseen")).toStrictEqual([]);
  });

  test("drops an empty sibling grouping but keeps the matching branch", () => {
    expect.hasAssertions();

    const tree = [
        category(1, [
          grouping(2, [noteLeaf(APPENDED_NOTE_ID, false)]),
          grouping(SIBLING_GROUP_ID, [noteLeaf(NESTED_NOTE_ID, true)]),
          entryNode(THIRD_SHELL_ID),
        ]),
      ],
      filtered = filterCatalogTree(tree, "unseen");

    expect(filtered[0].children.map((node) => node.id)).toStrictEqual([
      THIRD_SHELL_ID,
    ]);
  });
});

describe("catalogEntryIdentity", () => {
  test("keeps only the catalog value, with the denomination as fallback", () => {
    expect.hasAssertions();
    expect(catalogEntryIdentity({ catalog_number: "P22a" })).toBe("Pick 22a");
    expect(catalogEntryIdentity({ denomination: "20 lei" })).toBe("20 lei");
    expect(catalogEntryIdentity({})).toBe("Unidentified");
  });
});

describe("catalogEntryCaption", () => {
  test("reads catalog · date · denomination, with the compact form on request", () => {
    expect.hasAssertions();

    const entry = {
      catalog_number: "17",
      denomination: "1 Leu",
      issue_date: "03/12/1915",
    };

    expect(catalogEntryCaption({ entry })).toBe("Pick 17 · 03/12/1915 · 1 Leu");
    expect(catalogEntryCaption({ compact: true, entry })).toBe(
      "P17 · 03/12/1915 · 1 Leu",
    );
  });

  test("falls back to the identity when the entry carries no details", () => {
    expect.hasAssertions();
    expect(catalogEntryCaption({ entry: {} })).toBe("Unidentified");
    expect(catalogEntryCaption()).toBe("Unidentified");
  });
});

describe("catalogEntryLabel", () => {
  test("names the entry by catalog value, denomination, and date", () => {
    expect.hasAssertions();
    expect(
      catalogEntryLabel({
        catalog_number: "22a",
        denomination: "20 lei",
        issue_date: "1877",
        source: "Pick catalog",
      }),
    ).toBe("Pick 22a, 20 lei, 1877");
  });

  test("normalizes an existing Pick prefix", () => {
    expect.hasAssertions();
    expect(catalogEntryLabel({ catalog_number: "P22a" })).toBe("Pick 22a");
  });

  test("falls back to the denomination and then to Unidentified", () => {
    expect.hasAssertions();
    expect(catalogEntryLabel({ denomination: "20 lei" })).toBe("20 lei");
    expect(catalogEntryLabel({})).toBe("Unidentified");
  });
});

describe("showcaseCountLabel", () => {
  test("a catalog showcase prints owned over entry count", () => {
    expect.hasAssertions();
    expect(
      showcaseCountLabel({
        catalog_entry_count: 11,
        entry_count: 11,
        note_count: 3,
        owned_count: 8,
      }),
    ).toBe("8 / 11");
  });

  test("a presentation-only showcase keeps the note count", () => {
    expect.hasAssertions();
    expect(
      showcaseCountLabel({
        catalog_entry_count: 0,
        entry_count: 0,
        note_count: 12,
        owned_count: 0,
      }),
    ).toBe("12");
  });

  test("a payload without counts falls back", () => {
    expect.hasAssertions();
    expect(showcaseCountLabel({ name: "Draft" })).toBeUndefined();
    expect(showcaseCountLabel()).toBeUndefined();
  });
});

describe("findNodeIdForNote", () => {
  test("finds the note leaf that shows the note", () => {
    expect.hasAssertions();

    const tree = [
      category(1, [entryNode(FIRST_SHELL_ID), noteLeaf(NOTE_ID, true)]),
    ];

    expect(findNodeIdForNote(tree, NOTE_RECORD_ID)).toBe(NOTE_ID);
    expect(findNodeIdForNote(tree, MISSING_ID)).toBeUndefined();
  });
});

describe("noteOwnedInTree", () => {
  test("reads the live flag from the note leaf", () => {
    expect.hasAssertions();

    const tree = [
      category(1, [entryNode(FIRST_SHELL_ID), noteLeaf(NOTE_ID, true)]),
    ];

    expect(noteOwnedInTree(tree, NOTE_RECORD_ID)).toBe(true);
    expect(noteOwnedInTree(tree, MISSING_ID)).toBeUndefined();
  });
});

describe("setNoteOwned", () => {
  test("marks every note leaf that shows the note", () => {
    expect.hasAssertions();

    const tree = [
        category(1, [entryNode(FIRST_SHELL_ID), noteLeaf(NOTE_ID, false)]),
      ],
      next = setNoteOwned(tree, NOTE_RECORD_ID, true);

    expect(next).not.toBe(tree);
    expect(next[0].children.at(1)?.note).toStrictEqual(
      makeNote({ id: NOTE_RECORD_ID, owned: true }),
    );
    expect(next[0].children.at(0)).toBe(tree[0].children.at(0));
  });

  test("marks a note leaf by the Note's own id", () => {
    expect.hasAssertions();

    const tree = [category(1, [noteLeaf(NOTE_ID, true)])],
      next = setNoteOwned(tree, NOTE_RECORD_ID, false);

    expect(next[0].children.at(0)?.note).toStrictEqual(
      makeNote({ id: NOTE_RECORD_ID, owned: false }),
    );
  });

  test("keeps the same tree when nothing carries the flag", () => {
    expect.hasAssertions();

    const tree = [category(1, [noteLeaf(NOTE_ID, true)])];

    expect(setNoteOwned(tree, MISSING_ID, false)).toBe(tree);
    expect(setNoteOwned(tree, NOTE_RECORD_ID, true)).toBe(tree);
  });
});
