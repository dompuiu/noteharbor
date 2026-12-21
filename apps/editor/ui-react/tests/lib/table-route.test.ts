import { describe, expect, test } from "vitest";
import tableColumnsModule from "../../src/lib/table-columns";
import tableFiltersModule from "../../src/lib/table-filters";
import tableRouteModule from "../../src/lib/table-route";

const {
    buildTableHash,
    conditionsFromRoute,
    emptyTableRoute,
    hasSlideshowContext,
    isCreateRoute,
    isEditNoteRoute,
    parseTableHash,
  } = tableRouteModule,
  { defaultSortKey } = tableColumnsModule,
  { makeCondition } = tableFiltersModule;

describe("parseTableHash", () => {
  test("an empty hash is the table route", () => {
    expect.hasAssertions();
    expect(parseTableHash("")).toStrictEqual(emptyTableRoute());
    expect(parseTableHash("#")).toStrictEqual(emptyTableRoute());
  });

  test("an unknown path falls back to the table route", () => {
    expect.hasAssertions();
    expect(parseTableHash("#something/else")).toStrictEqual(emptyTableRoute());
  });

  test("a slideshow link without a note id is the table route", () => {
    expect.hasAssertions();
    expect(parseTableHash("#slideshow")).toStrictEqual(emptyTableRoute());
    expect(parseTableHash("#slideshow/nope")).toStrictEqual(emptyTableRoute());
  });

  test("reads the create route with its position", () => {
    expect.hasAssertions();
    expect(parseTableHash("#new?after=4")).toMatchObject({
      afterId: 4,
      beforeId: undefined,
      kind: "create",
    });
    expect(parseTableHash("#new?before=9")).toMatchObject({
      afterId: undefined,
      beforeId: 9,
      kind: "create",
    });
  });

  test("reads the edit route from the note editor hash", () => {
    expect.hasAssertions();
    expect(parseTableHash("#edit/12")).toMatchObject({
      kind: "edit",
      noteId: 12,
    });
  });

  test("reads a slideshow link with its context and overlays", () => {
    expect.hasAssertions();

    const hash =
        "#slideshow/7/preview/back?overlay=edit" +
        "&collection=3&fc=grade%3AUNC&sort=grade&dir=desc",
      route = parseTableHash(hash);

    expect(route).toMatchObject({
      kind: "slideshow",
      noteId: 7,
      overlayCreate: false,
      overlayEdit: true,
      previewKind: "back",
      slideshowCollectionId: 3,
      slideshowConditions: [{ field: "grade", negated: false, value: "UNC" }],
      slideshowSortDirection: "desc",
      slideshowSortKey: "grade",
    });
  });

  test("reads the older f_ and q link parameters", () => {
    expect.hasAssertions();

    const route = parseTableHash("#slideshow/7?f_grade=UNC&q=specimen");

    expect(route.slideshowFilters).toStrictEqual({ grade: "UNC" });
    expect(route.slideshowQuery).toBe("specimen");
    expect(conditionsFromRoute(route)).toMatchObject([
      { field: "grade", value: "UNC" },
      { field: "all", value: "specimen" },
    ]);
  });
});

describe("buildTableHash", () => {
  test("the table route has no hash", () => {
    expect.hasAssertions();
    expect(buildTableHash(undefined)).toBe("");
    expect(buildTableHash({ kind: "table" })).toBe("");
  });

  test("round-trips a create hash", () => {
    expect.hasAssertions();

    const hash = buildTableHash({ afterId: 4, kind: "create" });

    expect(hash).toBe("#new?after=4");
    expect(parseTableHash(hash)).toMatchObject({
      afterId: 4,
      kind: "create",
    });
  });

  test("round-trips a create hash before a note", () => {
    expect.hasAssertions();

    const hash = buildTableHash({ beforeId: 9, kind: "create" });

    expect(hash).toBe("#new?before=9");
    expect(parseTableHash(hash)).toMatchObject({
      beforeId: 9,
      kind: "create",
    });
  });

  test("round-trips an edit hash", () => {
    expect.hasAssertions();

    const hash = buildTableHash({ kind: "edit", noteId: 12 });

    expect(parseTableHash(hash)).toMatchObject({ kind: "edit", noteId: 12 });
  });

  test("round-trips a slideshow hash with its snapshot", () => {
    expect.hasAssertions();

    const route = {
        kind: "slideshow" as const,
        noteId: 7,
        previewKind: "front",
        slideshowCollectionId: 3,
        slideshowConditions: [makeCondition("grade", "UNC")],
        slideshowSortDirection: "desc" as const,
        slideshowSortKey: defaultSortKey,
      },
      hash = buildTableHash(route),
      parsed = parseTableHash(hash);

    expect(parsed).toMatchObject({
      kind: "slideshow",
      noteId: 7,
      previewKind: "front",
      slideshowCollectionId: 3,
      slideshowSortDirection: "desc",
      slideshowSortKey: defaultSortKey,
    });
    expect(parsed.slideshowConditions).toMatchObject([
      { field: "grade", negated: false, value: "UNC" },
    ]);
    expect(buildTableHash(parsed)).toBe(hash);
  });

  test("keeps the overlay flag on a slideshow hash", () => {
    expect.hasAssertions();

    const hash = buildTableHash({
        kind: "slideshow",
        noteId: 7,
        overlayCreate: true,
      }),
      parsed = parseTableHash(hash);

    expect(parsed.overlayCreate).toBe(true);
    expect(isCreateRoute(parsed)).toBe(true);
    expect(isEditNoteRoute(parsed)).toBe(false);
  });

  test("a slideshow hash with no note id is empty", () => {
    expect.hasAssertions();
    expect(buildTableHash({ kind: "slideshow", noteId: undefined })).toBe("");
  });
});

describe("hasSlideshowContext", () => {
  test("is false for the table route and a plain slideshow", () => {
    expect.hasAssertions();
    expect(hasSlideshowContext(emptyTableRoute())).toBe(false);
    expect(hasSlideshowContext(undefined)).toBe(false);
    expect(hasSlideshowContext(parseTableHash("#slideshow/7"))).toBe(false);
  });

  test("is true once the link carries a sort or a filter", () => {
    expect.hasAssertions();
    expect(hasSlideshowContext(parseTableHash("#slideshow/7?sort=grade"))).toBe(
      true,
    );
    expect(
      hasSlideshowContext(parseTableHash("#slideshow/7?collection=3")),
    ).toBe(true);
  });
});
