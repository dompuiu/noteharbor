import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import showcaseTreeModule from "../../src/lib/showcase-tree";

const { findNodeById } = showcaseTreeModule,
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
  },
  showcaseTreeSupport = {
    ADDITIONAL_OWNED_NOTE_ID,
    APPENDED_NOTE_ID,
    CHILD_ENTRY_ID,
    EXTRA_SHELL_ID,
    FIRST_SHELL_ID,
    MISSING_ID,
    NESTED_GROUP_ID,
    NESTED_NOTE_ID,
    NOTE_ID,
    NOTE_RECORD_ID,
    OUT_OF_RANGE_INDEX,
    SECOND_SHELL_ID,
    SEEN_NOTE_ID,
    SIBLING_COUNT,
    SIBLING_GROUP_ID,
    THIRD_SHELL_ID,
    TOP_CATEGORY_ID,
    UNKNOWN_SOURCE_ID,
    catalogTree,
    category,
    entryNode,
    grouping,
    makeNote,
    makeShowcaseNode,
    noteLeaf,
    noteNode,
    requireNode,
    tree,
  };

export default showcaseTreeSupport;
