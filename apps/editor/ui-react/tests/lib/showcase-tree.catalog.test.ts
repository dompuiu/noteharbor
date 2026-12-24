import { describe, expect, test } from "vitest";
import showcaseTreeModule from "../../src/lib/showcase-tree";
import showcaseTreeSupport from "./showcase-tree.support";

const {
    catalogCounts,
    catalogEntryState,
    catalogPresentationNotes,
    filterCatalogTree,
    findNodeById,
    nodeCatalogState,
    normalizeCatalogEntry,
    sameCatalogEntry,
    showcaseNoteState,
  } = showcaseTreeModule,
  {
    ADDITIONAL_OWNED_NOTE_ID,
    APPENDED_NOTE_ID,
    EXTRA_SHELL_ID,
    FIRST_SHELL_ID,
    NESTED_GROUP_ID,
    NESTED_NOTE_ID,
    NOTE_ID,
    SECOND_SHELL_ID,
    SEEN_NOTE_ID,
    SIBLING_GROUP_ID,
    THIRD_SHELL_ID,
    TOP_CATEGORY_ID,
    catalogTree,
    category,
    entryNode,
    grouping,
    noteLeaf,
  } = showcaseTreeSupport,
  runPresentationNotes = function runPresentationNotes(): void {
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
  };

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
});

describe("normalizeCatalogEntry and sameCatalogEntry part 2", () => {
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

    runPresentationNotes();
  });
});

describe("catalogPresentationNotes part 2", () => {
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
});

describe("catalogCounts part 2", () => {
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
});

describe("catalogCounts part 3", () => {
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
});

describe("filterCatalogTree part 2", () => {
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
});

describe("filterCatalogTree part 3", () => {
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
});

describe("filterCatalogTree part 4", () => {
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
