import { describe, expect, test } from "vitest";
import { makeCatalogEntry, makeNote, makeShowcaseNode } from "../test/fixtures";
import {
  containerNodes,
  showcaseNodeLabel,
  showcaseNodeTypeLabel,
} from "./showcaseTree";

describe("showcaseTree labels", () => {
  test("handles missing nodes and catalog entries", () => {
    expect.hasAssertions();
    expect(containerNodes(null)).toEqual([]);
    expect(
      containerNodes([makeShowcaseNode({ id: 1, node_type: "note" })]),
    ).toEqual([]);
    expect(showcaseNodeLabel(null)).toBe("item");
    expect(showcaseNodeTypeLabel(null)).toBe("Item");
    expect(
      showcaseNodeTypeLabel(
        makeShowcaseNode({
          id: 2,
          node_type: "catalog_entry",
          entry: makeCatalogEntry({ catalog_number: "Fr. 1" }),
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
