import { describe, expect, test } from "vitest";
import showcaseTreeModule from "../../src/lib/showcase-tree";
import showcaseTreeSupport from "./showcase-tree.support";

const {
    catalogEntryCaption,
    catalogEntryIdentity,
    catalogEntryLabel,
    findNodeIdForNote,
    noteOwnedInTree,
    setNoteOwned,
    showcaseCountLabel,
  } = showcaseTreeModule,
  {
    FIRST_SHELL_ID,
    MISSING_ID,
    NOTE_ID,
    NOTE_RECORD_ID,
    category,
    entryNode,
    makeNote,
    noteLeaf,
  } = showcaseTreeSupport;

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
});

describe("catalogEntryCaption part 2", () => {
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
});

describe("catalogEntryLabel part 2", () => {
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
});

describe("showcaseCountLabel part 2", () => {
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
});

describe("setNoteOwned part 2", () => {
  test("marks a note leaf by the Note's own id", () => {
    expect.hasAssertions();

    const tree = [category(1, [noteLeaf(NOTE_ID, true)])],
      next = setNoteOwned(tree, NOTE_RECORD_ID, false);

    expect(next[0].children.at(0)?.note).toStrictEqual(
      makeNote({ id: NOTE_RECORD_ID, owned: false }),
    );
  });
});

describe("setNoteOwned part 3", () => {
  test("keeps the same tree when nothing carries the flag", () => {
    expect.hasAssertions();

    const tree = [category(1, [noteLeaf(NOTE_ID, true)])];

    expect(setNoteOwned(tree, MISSING_ID, false)).toBe(tree);
    expect(setNoteOwned(tree, NOTE_RECORD_ID, true)).toBe(tree);
  });
});
