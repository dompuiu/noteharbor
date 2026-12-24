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
  { makeCondition } = tableFiltersModule,
  slideshowEditHash =
    "#slideshow/7/preview/back?overlay=edit" +
    "&collection=3&fc=grade%3AUNC&sort=grade&dir=desc",
  expectedSlideshowEditRoute = {
    kind: "slideshow",
    noteId: 7,
    overlayCreate: false,
    overlayEdit: true,
    previewKind: "back",
    slideshowCollectionId: 3,
    slideshowConditions: [{ field: "grade", negated: false, value: "UNC" }],
    slideshowSortDirection: "desc",
    slideshowSortKey: "grade",
  },
  slideshowRoundTripRoute = {
    kind: "slideshow" as const,
    noteId: 7,
    previewKind: "front",
    slideshowCollectionId: 3,
    slideshowConditions: [makeCondition("grade", "UNC")],
    slideshowSortDirection: "desc" as const,
    slideshowSortKey: defaultSortKey,
  },
  expectedSlideshowRoundTrip = {
    kind: "slideshow",
    noteId: 7,
    previewKind: "front",
    slideshowCollectionId: 3,
    slideshowSortDirection: "desc",
    slideshowSortKey: defaultSortKey,
  },
  registerEmptyHashTest = function registerEmptyHashTest(): void {
    test("an empty hash is the table route", () => {
      expect.hasAssertions();
      expect(parseTableHash("")).toStrictEqual(emptyTableRoute());
      expect(parseTableHash("#")).toStrictEqual(emptyTableRoute());
    });
  },
  registerUnknownPathTest = function registerUnknownPathTest(): void {
    test("an unknown path falls back to the table route", () => {
      expect.hasAssertions();
      expect(parseTableHash("#something/else")).toStrictEqual(
        emptyTableRoute(),
      );
    });
  },
  registerSlideshowMissingIdTest =
    function registerSlideshowMissingIdTest(): void {
      test("a slideshow link without a note id is the table route", () => {
        expect.hasAssertions();
        expect(parseTableHash("#slideshow")).toStrictEqual(emptyTableRoute());
        expect(parseTableHash("#slideshow/nope")).toStrictEqual(
          emptyTableRoute(),
        );
      });
    },
  registerParseCreateRouteTest = function registerParseCreateRouteTest(): void {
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
  },
  registerParseEditRouteTest = function registerParseEditRouteTest(): void {
    test("reads the edit route from the note editor hash", () => {
      expect.hasAssertions();
      expect(parseTableHash("#edit/12")).toMatchObject({
        kind: "edit",
        noteId: 12,
      });
    });
  },
  registerParseSlideshowRouteTest =
    function registerParseSlideshowRouteTest(): void {
      test("reads a slideshow link with its context and overlays", () => {
        expect.hasAssertions();

        const route = parseTableHash(slideshowEditHash);

        expect(route).toMatchObject(expectedSlideshowEditRoute);
      });
    },
  registerLegacyParametersTest = function registerLegacyParametersTest(): void {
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
  },
  registerEmptyBuildTests = function registerEmptyBuildTests(): void {
    test("the table route has no hash", () => {
      expect.hasAssertions();
      expect(buildTableHash()).toBe("");
      expect(buildTableHash({ kind: "table" })).toBe("");
    });
  },
  registerCreateAfterHashTest = function registerCreateAfterHashTest(): void {
    test("round-trips a create hash", () => {
      expect.hasAssertions();

      const hash = buildTableHash({ afterId: 4, kind: "create" });

      expect(hash).toBe("#new?after=4");
      expect(parseTableHash(hash)).toMatchObject({
        afterId: 4,
        kind: "create",
      });
    });
  },
  registerCreateBeforeHashTest = function registerCreateBeforeHashTest(): void {
    test("round-trips a create hash before a note", () => {
      expect.hasAssertions();

      const hash = buildTableHash({ beforeId: 9, kind: "create" });

      expect(hash).toBe("#new?before=9");
      expect(parseTableHash(hash)).toMatchObject({
        beforeId: 9,
        kind: "create",
      });
    });
  },
  registerEditHashTest = function registerEditHashTest(): void {
    test("round-trips an edit hash", () => {
      expect.hasAssertions();

      const hash = buildTableHash({ kind: "edit", noteId: 12 });

      expect(parseTableHash(hash)).toMatchObject({ kind: "edit", noteId: 12 });
    });
  },
  registerSlideshowHashTest = function registerSlideshowHashTest(): void {
    test("round-trips a slideshow hash with its snapshot", () => {
      expect.hasAssertions();

      const hash = buildTableHash(slideshowRoundTripRoute),
        parsed = parseTableHash(hash);

      expect(parsed).toMatchObject(expectedSlideshowRoundTrip);
      expect(parsed.slideshowConditions).toMatchObject([
        { field: "grade", negated: false, value: "UNC" },
      ]);
      expect(buildTableHash(parsed)).toBe(hash);
    });
  },
  registerOverlayHashTest = function registerOverlayHashTest(): void {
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
  },
  registerEmptySlideshowHashTest =
    function registerEmptySlideshowHashTest(): void {
      test("a slideshow hash with no note id is empty", () => {
        expect.hasAssertions();
        expect(buildTableHash({ kind: "slideshow", noteId: undefined })).toBe(
          "",
        );
      });
    };

describe("parseTableHash", () => {
  registerEmptyHashTest();
  registerUnknownPathTest();
  registerSlideshowMissingIdTest();
  registerParseCreateRouteTest();
  registerParseEditRouteTest();
  registerParseSlideshowRouteTest();
  registerLegacyParametersTest();
});

describe("buildTableHash", () => {
  registerEmptyBuildTests();
  registerCreateAfterHashTest();
  registerCreateBeforeHashTest();
  registerEditHashTest();
  registerSlideshowHashTest();
  registerOverlayHashTest();
  registerEmptySlideshowHashTest();
});

describe("hasSlideshowContext", () => {
  test("is false for the table route and a plain slideshow", () => {
    expect.hasAssertions();
    expect(hasSlideshowContext(emptyTableRoute())).toBe(false);
    expect(hasSlideshowContext()).toBe(false);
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
