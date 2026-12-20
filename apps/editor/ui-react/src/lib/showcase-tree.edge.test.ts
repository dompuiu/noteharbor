import { describe, expect, test } from "vitest";
import fixturesModule from "../test/fixtures";
import showcaseTreeModule from "./showcase-tree";

const { containerNodes, showcaseNodeLabel, showcaseNodeTypeLabel } =
    showcaseTreeModule,
  { makeCatalogEntry, makeNote, makeShowcaseNode } = fixturesModule;

describe("showcaseTree labels", () => {
  test("handles missing nodes and labels", () => {
    expect.hasAssertions();
    expect(containerNodes(undefined)).toStrictEqual([]);
    expect(
      containerNodes([makeShowcaseNode({ id: 1, node_type: "note" })]),
    ).toStrictEqual([]);
    expect(showcaseNodeLabel(undefined)).toBe("item");
    expect(showcaseNodeTypeLabel(undefined)).toBe("Item");
  });

  test("labels catalog entries and notes from their data", () => {
    expect.hasAssertions();
    expect(
      showcaseNodeTypeLabel(
        makeShowcaseNode({
          entry: makeCatalogEntry({ catalog_number: "Fr. 1" }),
          id: 2,
          node_type: "catalog_entry",
        }),
      ),
    ).toBe("Placeholder");
    expect(
      showcaseNodeLabel(
        makeShowcaseNode({
          id: 3,
          node_type: "note",
          note: makeNote({ denomination: "20 lei" }),
        }),
      ),
    ).toBe("20 lei");
  });
});
