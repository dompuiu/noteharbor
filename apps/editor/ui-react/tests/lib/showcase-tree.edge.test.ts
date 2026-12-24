import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import showcaseTreeModule from "../../src/lib/showcase-tree";

const { containerNodes, showcaseNodeLabel, showcaseNodeTypeLabel } =
    showcaseTreeModule,
  { makeCatalogEntry, makeNote, makeShowcaseNode } = fixturesModule;

describe("showcaseTree labels", () => {
  test("handles missing nodes and labels", () => {
    expect.hasAssertions();
    expect(containerNodes()).toStrictEqual([]);
    expect(
      containerNodes([makeShowcaseNode({ id: 1, node_type: "note" })]),
    ).toStrictEqual([]);
    expect(showcaseNodeLabel()).toBe("item");
    expect(showcaseNodeTypeLabel()).toBe("Item");
  });
});

describe("showcaseTree labels part 2", () => {
  test("labels catalog entries and notes from their data", () => {
    expect.hasAssertions();

    const catalogNode = makeShowcaseNode({
        entry: makeCatalogEntry({ catalog_number: "Fr. 1" }),
        id: 2,
        node_type: "catalog_entry",
      }),
      noteCard = makeShowcaseNode({
        id: 3,
        node_type: "note",
        note: makeNote({ denomination: "20 lei" }),
      });

    expect(showcaseNodeTypeLabel(catalogNode)).toBe("Placeholder");
    expect(showcaseNodeLabel(noteCard)).toBe("20 lei");
  });
});
