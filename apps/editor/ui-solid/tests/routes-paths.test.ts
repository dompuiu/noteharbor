import { describe, expect, test } from "vitest";
import routesModule from "../src/lib/routes";

const { CATALOG_ROUTES, showcaseNodeSearch } = routesModule,
  COLLECTION_ID = 2,
  NODE_ID = 4,
  NOTE_ID = 7;

describe("route builders", () => {
  test("builds the note slideshow address with its hash", () => {
    expect.hasAssertions();

    expect(CATALOG_ROUTES.noteSlideshow(COLLECTION_ID, NOTE_ID)).toBe(
      "/catalog/collections/2/view#slideshow/7",
    );
  });

  test("builds optional showcase node search", () => {
    expect.hasAssertions();

    // eslint-disable-next-line unicorn/no-useless-undefined -- Exercises the omitted node id branch.
    expect(showcaseNodeSearch(undefined)).toBe("");
    expect(showcaseNodeSearch(NODE_ID)).toBe("?node=4");
  });
});
