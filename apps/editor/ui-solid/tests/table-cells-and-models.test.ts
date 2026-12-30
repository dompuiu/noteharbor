/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, eslint/one-var, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Table cell and model tests keep fixtures and assertions together. */
import { describe, expect, test, vi } from "vitest";
import type TableViewTypes from "../src/types/table-view";
import fixturesModule from "./support/fixtures";
import noteRowModelModule from "../src/lib/note-row-model";
import notesTableModelModule from "../src/lib/notes-table-model";
import { render } from "@solidjs/testing-library";
import tableCellsModule from "../src/lib/table-cells";
import tableColumnsModule from "../src/lib/table-columns";
import tableRouteModule from "../src/lib/table-route";
import tableSurfaceHelpers from "../src/lib/table-surface-helpers";
import tagChipPlanModule from "../src/lib/tag-chip-plan";

const {
    cellClass,
    compileHighlightTerms,
    highlightTerms,
    noteThumbnailPath,
    stickyCellAttributes,
    versionedImagePath,
  } = tableCellsModule,
  { buildNoteRowModel, noteRowLabel } = noteRowModelModule,
  { createNotesTableModel, rowModelCacheLimit } = notesTableModelModule,
  { computeVisibleTagPlan, tableTagClass } = tagChipPlanModule,
  { dropPlacementFor, scrollContentClassName } = tableSurfaceHelpers,
  { buildTableHash, conditionsFromRoute, emptyTableRoute, parseTableHash } =
    tableRouteModule,
  { getTableColumn, tableColumns } = tableColumnsModule,
  { makeCondition, makeImage, makeNote } = fixturesModule,
  CACHE_OVERFLOW_ITERATIONS = 205,
  CANVAS_CHAR_WIDTH = 7,
  WIDE_TAG_WIDTH = 100,
  THIRD_TAG_ID = 3,
  TAG_COUNT = 3,
  FULL_ROW_WIDTH = 1000,
  NARROW_TAG_WIDTH = 40,
  CANVAS_TAG_WIDTH = 30,
  CANVAS_TAG_ID = 4,
  CACHE_TAG_COUNT = 600,
  CACHE_TAG_ID_OFFSET = 1000,
  HUGE_TAG_WIDTH = 1_000_000,
  REORDER_COLUMN_WIDTH = 24,
  FIRST_FILL_ID = 3,
  NOTE_ID = 7,
  MISSING_NOTE_ID = 999,
  BLANK_FILTER_LENGTH = 3,
  BLANK_FILTER = " ".repeat(BLANK_FILTER_LENGTH),
  MISSING = undefined,
  requireColumn = function requireColumn(
    key: string,
  ): NonNullable<ReturnType<typeof getTableColumn>> {
    const column = getTableColumn(key);
    if (column === undefined) {
      throw new Error(`Missing table column: ${key}`);
    }
    return column;
  },
  serialColumn = requireColumn("serial"),
  gradeColumn = requireColumn("grade"),
  actionsColumn = requireColumn("actions"),
  thumbnailColumn = requireColumn("thumbnail"),
  idColumn = requireColumn("id"),
  reorderColumn = requireColumn("reorder"),
  tagsColumn = requireColumn("tags"),
  catalogColumn = requireColumn("catalog_number"),
  selectionColumn = requireColumn("selection"),
  tag = function tag(
    name: string,
    id = 1,
  ): { readonly id: number; readonly name: string } {
    return { id, name };
  },
  measureTextStub = function measureTextStub(text: string): { width: number } {
    return { width: text.length * CANVAS_CHAR_WIDTH };
  },
  isCanvasContextStub = function isCanvasContextStub(
    value: unknown,
  ): value is CanvasRenderingContext2D {
    return value instanceof Object && "font" in value && "measureText" in value;
  },
  createCanvasContextStub =
    function createCanvasContextStub(): CanvasRenderingContext2D {
      const contextStub: unknown = {
        font: "",
        measureText: measureTextStub,
      };
      if (!isCanvasContextStub(contextStub)) {
        throw new TypeError("Canvas context stub has the wrong shape");
      }
      return contextStub;
    },
  fillHighlightCache = function fillHighlightCache(): void {
    for (let index = 0; index < CACHE_OVERFLOW_ITERATIONS; index += 1) {
      compileHighlightTerms([`term${String(index)}`]);
    }
  },
  hashForUnknownRouteKind = function hashForUnknownRouteKind(): string {
    const route = { ...emptyTableRoute(), noteId: 5 };
    Reflect.set(route, "kind", "unknown");
    return buildTableHash(route);
  },
  runCellClassTest = function runCellClassTest(): void {
    expect(cellClass(serialColumn)).toContain("align-left");
    expect(cellClass({ ...gradeColumn, align: "center" })).toContain(
      "align-center",
    );
    expect(cellClass(actionsColumn)).toContain("table-actions-cell");
    expect(cellClass(thumbnailColumn)).toContain("table-thumb-cell");
    expect(cellClass(idColumn)).toContain("table-order-cell");
    expect(cellClass(reorderColumn)).toContain("drag-cell");
    expect(cellClass(tagsColumn)).toContain("tags-column");
    expect(cellClass({ ...serialColumn, align: "right" })).toContain(
      "align-right",
    );
  },
  runThumbnailPathTest = function runThumbnailPathTest(): void {
    const note = makeNote({
        id: 4,
        images: [
          makeImage({
            localPath: "/back-full.jpg",
            type: "back",
            variant: "full",
          }),
          makeImage({
            localPath: "/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
        ],
        updated_at: "v2",
      }),
      frontFullNote = makeNote({
        images: [
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
        updated_at: undefined,
      }),
      backThumbNote = makeNote({
        images: [
          makeImage({
            localPath: "/back-thumb.jpg",
            type: "back",
            variant: "thumbnail",
          }),
        ],
        updated_at: undefined,
      }),
      backFullNote = makeNote({
        images: [
          makeImage({
            localPath: "/back.jpg",
            type: "back",
            variant: "full",
          }),
        ],
        updated_at: undefined,
      }),
      emptyNote = makeNote({ images: [] });

    expect(noteThumbnailPath(note)).toBe("/front-thumb.jpg?v=v2");
    expect(noteThumbnailPath(frontFullNote)).toBe("/front-full.jpg");
    expect(noteThumbnailPath(backThumbNote)).toBe("/back-thumb.jpg");
    expect(noteThumbnailPath(backFullNote)).toBe("/back.jpg");
    expect(noteThumbnailPath(emptyNote)).toBeUndefined();
    expect(versionedImagePath("/a.jpg?x=1", "v1")).toBe("/a.jpg?x=1&v=v1");
    expect(versionedImagePath(undefined, "v1")).toBeUndefined();
    expect(versionedImagePath("/a.jpg", MISSING)).toBe("/a.jpg");
  },
  runStickyStyleTest = function runStickyStyleTest(): void {
    const plain = stickyCellAttributes(serialColumn, "base", {
        firstPinnedEndColumnKey: "actions",
        lastStickyColumnKey: "catalog_number",
        stickyLeftByColumn: { serial: 10 },
        stickyRightByColumn: {},
      }),
      stickyLast = stickyCellAttributes(catalogColumn, "base", {
        firstPinnedEndColumnKey: "actions",
        lastStickyColumnKey: "catalog_number",
        stickyLeftByColumn: {},
        stickyRightByColumn: {},
      }),
      pinnedEndFirst = stickyCellAttributes(actionsColumn, "base", {
        firstPinnedEndColumnKey: "actions",
        lastStickyColumnKey: "catalog_number",
        stickyLeftByColumn: {},
        stickyRightByColumn: { actions: 5 },
      }),
      unpinnedEndFirst = stickyCellAttributes(
        { ...actionsColumn, pin: "end" },
        "base",
        {
          firstPinnedEndColumnKey: undefined,
          lastStickyColumnKey: undefined,
          stickyLeftByColumn: {},
          stickyRightByColumn: {},
        },
      ),
      selection = stickyCellAttributes(
        selectionColumn,
        cellClass(selectionColumn),
        {
          firstPinnedEndColumnKey: "actions",
          lastStickyColumnKey: "catalog_number",
          stickyLeftByColumn: { selection: 24 },
          stickyRightByColumn: {},
        },
      );

    expect(plain).toStrictEqual({ elementClass: "base" });
    expect(selection).toStrictEqual({
      elementClass: "align-center table-col-selection table-sticky-cell",
      style: { "--table-sticky-left": "24px" },
    });
    expect(stickyLast).toStrictEqual({
      elementClass: "base table-sticky-cell table-sticky-end",
      style: { "--table-sticky-left": "0px" },
    });
    expect(pinnedEndFirst).toStrictEqual({
      elementClass:
        "base table-sticky-cell table-sticky-cell--end table-sticky-end-right",
      style: { "--table-sticky-right": "5px" },
    });
    expect(unpinnedEndFirst).toStrictEqual({
      elementClass: "base table-sticky-cell table-sticky-cell--end",
      style: { "--table-sticky-right": "0px" },
    });
  },
  runHighlightCacheTest = function runHighlightCacheTest(): void {
    const pattern = compileHighlightTerms(["a", "ab", "a"]);

    expect(compileHighlightTerms()).toBeUndefined();
    expect(compileHighlightTerms([])).toBeUndefined();
    expect(pattern).toBeInstanceOf(RegExp);
    expect(compileHighlightTerms(["ab", "a"])).toBe(pattern);

    fillHighlightCache();
  },
  runHighlightRenderTest = function runHighlightRenderTest(): void {
    const result = render(() => highlightTerms("Alpha beta", ["alpha", "x."])),
      noMatch = render(() => highlightTerms("Alpha", ["zzz"])),
      empty = render(() => highlightTerms(undefined, ["x"])),
      plain = render(() => highlightTerms("plain")),
      special = render(() => highlightTerms("a+b", ["a+"]));

    expect(result.container.querySelector("mark")?.textContent).toBe("Alpha");
    expect(noMatch.container.textContent).toBe("Alpha");
    expect(empty.container.textContent).toBe("");
    expect(plain.container.textContent).toBe("plain");
    expect(special.container.querySelector("mark")?.textContent).toBe("a+");
  },
  expectTagPlanCases = function expectTagPlanCases(
    tags: readonly ReturnType<typeof tag>[],
    narrow: ReturnType<typeof computeVisibleTagPlan>,
    tiny: ReturnType<typeof computeVisibleTagPlan>,
  ): void {
    expect(computeVisibleTagPlan(tags, Number.NaN)).toStrictEqual({
      hiddenTags: [],
      visibleTags: tags,
    });
    expect(computeVisibleTagPlan(tags, FULL_ROW_WIDTH)).toStrictEqual({
      hiddenTags: [],
      visibleTags: tags,
    });
    expect(narrow.visibleTags.length + narrow.hiddenTags.length).toBe(
      TAG_COUNT,
    );
    expect(narrow.hiddenTags.length).toBeGreaterThan(0);
    expect(tiny.visibleTags).toStrictEqual([]);
    expect(tiny.hiddenTags).toStrictEqual(tags);
  },
  runTagPlanTest = function runTagPlanTest(): void {
    const spy = vi
        .spyOn(HTMLCanvasElement.prototype, "getContext")
        .mockReturnValue(createCanvasContextStub()),
      tags = [tag("short"), tag("longer-tag", 2), tag("x", THIRD_TAG_ID)],
      narrow = computeVisibleTagPlan(tags, NARROW_TAG_WIDTH),
      tiny = computeVisibleTagPlan(tags, 1),
      canvasPlan = computeVisibleTagPlan(
        [tag("abcdef", CANVAS_TAG_ID)],
        CANVAS_TAG_WIDTH,
      ),
      many = Array.from({ length: CACHE_TAG_COUNT }, (_, index) =>
        tag(`cache-tag-${String(index)}`, index + CACHE_TAG_ID_OFFSET),
      );

    expect(tableTagClass).toBe("tag table-tag");
    expect(computeVisibleTagPlan([], WIDE_TAG_WIDTH)).toStrictEqual({
      hiddenTags: [],
      visibleTags: [],
    });

    expectTagPlanCases(tags, narrow, tiny);
    spy.mockRestore();

    expect(canvasPlan.hiddenTags).toHaveLength(1);
    expect(
      computeVisibleTagPlan(many, HUGE_TAG_WIDTH).visibleTags,
    ).toHaveLength(CACHE_TAG_COUNT);
  },
  runNoteRowLabelTest = function runNoteRowLabelTest(): void {
    expect(noteRowLabel(makeNote({ denomination: " 1 Leu ", id: 2 }))).toBe(
      "1 Leu",
    );
    expect(
      noteRowLabel(
        makeNote({ catalog_number: " Fr. 1 ", denomination: "", id: 3 }),
      ),
    ).toBe("Fr. 1");
    expect(
      noteRowLabel(makeNote({ catalog_number: "", denomination: "", id: 9 })),
    ).toBe("note 9");
  },
  runRowModelTest = function runRowModelTest(): void {
    const note = makeNote({
        id: 3,
        images: [
          makeImage({
            localPath: "/front.jpg",
            type: "front",
            variant: "thumbnail",
          }),
        ],
        tags: [tag("one"), tag("two", 2)],
      }),
      model = buildNoteRowModel({
        columnWidths: { tags: 30 },
        columns: tableColumns,
        firstPinnedEndColumnKey: "actions",
        lastStickyColumnKey: "catalog_number",
        marks: { serial: ["x"] },
        note,
        stickyLeftByColumn: { catalog_number: 10 },
        stickyRightByColumn: { actions: 2 },
      }),
      noTagsColumn = buildNoteRowModel({
        columnWidths: {},
        columns: [serialColumn],
        lastStickyColumnKey: undefined,
        note,
        stickyLeftByColumn: {},
      });

    expect(model.frontThumb).toBe("/front.jpg");
    expect(model.marks).toStrictEqual({ serial: ["x"] });
    expect(model.cells.get("catalog_number")?.style).toStrictEqual({
      "--table-sticky-left": "10px",
    });
    expect(model.cells.get("actions")?.style).toStrictEqual({
      "--table-sticky-right": "2px",
    });
    expect(model.tagPlan?.visibleTags.length).toBeLessThan(2);
    expect(noTagsColumn.tagPlan).toBeUndefined();
    expect(noTagsColumn.marks).toStrictEqual({});
  },
  runTableModelWithStateTest = function runTableModelWithStateTest(): void {
    const note = makeNote({ collection_order: 1, id: NOTE_ID }),
      notesById = new Map([[NOTE_ID, note]]),
      model = createNotesTableModel(
        {
          columns: tableColumns,
          conditions: [makeCondition({ field: "serial", value: "1" })],
          notesById,
          searchColumns: [serialColumn],
        },
        { isVScrollVisible: true, tableWidth: 900 },
      ),
      row = model.rowModelsByNoteId.get(NOTE_ID);

    expect(model.totalColumnCount).toBe(tableColumns.length + 1);
    expect(model.columnWidths.reorder).toBe(REORDER_COLUMN_WIDTH);
    expect(row?.cells.size).toBe(tableColumns.length);
    expect(model.rowModelsByNoteId.get(NOTE_ID)).toBe(row);
    expect(model.rowModelsByNoteId.get(MISSING_NOTE_ID)).toBeUndefined();
    expect(model.rowModelsByNoteId.get(NOTE_ID)?.marks).toBeDefined();
    expect(model.tableCellAttributes(catalogColumn).elementClass).toContain(
      "table-sticky-cell",
    );
  },
  runBoundedRowModelCacheTest = function runBoundedRowModelCacheTest(): void {
    const noteCount = rowModelCacheLimit * 2 + 2,
      notesById = new Map(
        Array.from({ length: noteCount }, (_, index) => {
          const id = index + 1;
          return [id, makeNote({ collection_order: id, id })];
        }),
      ),
      model = createNotesTableModel(
        {
          columns: [serialColumn],
          conditions: [],
          notesById,
          searchColumns: [],
        },
        { isVScrollVisible: false, tableWidth: 1200 },
      ),
      rowFor = (id: number): TableViewTypes.NoteRowModel | undefined =>
        model.rowModelsByNoteId.get(id),
      first = rowFor(1),
      second = rowFor(2),
      fill = function fill(start: number, end: number): void {
        for (let id = start; id <= end; id += 1) {
          expect(rowFor(id)).toBeDefined();
        }
      };

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(rowFor(1)).toBe(first);

    fill(FIRST_FILL_ID, rowModelCacheLimit);

    // A pinned visible row survives more distinct visits than the cache holds.
    model.rowModelsByNoteId.retain([1]);
    fill(rowModelCacheLimit + 1, noteCount - 1);

    expect(rowFor(1)).toBe(first);
    expect(rowFor(2)).not.toBe(second);

    // Once unpinned, an old row is evicted by the next new row model.
    model.rowModelsByNoteId.retain([]);

    expect(rowFor(noteCount)).toBeDefined();
    expect(rowFor(1)).not.toBe(first);
  },
  runFullWindowRowModelCacheTest =
    function runFullWindowRowModelCacheTest(): void {
      const extraId = rowModelCacheLimit + 1,
        nextId = rowModelCacheLimit + 2,
        notesById = new Map(
          Array.from({ length: nextId }, (_, index) => {
            const id = index + 1;
            return [id, makeNote({ collection_order: id, id })];
          }),
        ),
        model = createNotesTableModel(
          {
            columns: [serialColumn],
            conditions: [],
            notesById,
            searchColumns: [],
          },
          { isVScrollVisible: false, tableWidth: 1200 },
        ),
        rowFor = (id: number): TableViewTypes.NoteRowModel | undefined =>
          model.rowModelsByNoteId.get(id),
        pinnedIds = Array.from(
          { length: rowModelCacheLimit },
          (_, index) => index + 1,
        ),
        first = rowFor(1);

      for (const id of pinnedIds) {
        expect(rowFor(id)).toBeDefined();
      }

      model.rowModelsByNoteId.retain(pinnedIds);
      const extra = rowFor(extraId);

      expect(rowFor(extraId)).toBe(extra);
      expect(rowFor(nextId)).toBeDefined();

      expect(rowFor(extraId)).not.toBe(extra);
      expect(rowFor(1)).toBe(first);
    },
  runDefaultTableModelTest = function runDefaultTableModelTest(): void {
    const defaultModel = createNotesTableModel(
      {
        columns: tableColumns,
        conditions: [],
        notesById: new Map(),
        searchColumns: [],
      },
      { isVScrollVisible: false, tableWidth: undefined },
    );

    expect(defaultModel.totalColumnCount).toBe(tableColumns.length);
    expect(defaultModel.columnWidths.catalog_number).toBeGreaterThan(0);
  },
  runSurfaceHelpersTest = function runSurfaceHelpersTest(): void {
    expect(dropPlacementFor(MISSING, 1)).toBeUndefined();
    expect(
      dropPlacementFor({ noteId: 2, placement: "after" }, 1),
    ).toBeUndefined();
    expect(dropPlacementFor({ noteId: 1, placement: "before" }, 1)).toBe(
      "before",
    );
    expect(scrollContentClassName(false, false)).toBe("table-scroll-content");
    expect(scrollContentClassName(true, true)).toBe(
      "table-scroll-content is-empty-view has-bulk-bar",
    );
  },
  runParseTableHashFallbackTest =
    function runParseTableHashFallbackTest(): void {
      expect(emptyTableRoute()).toMatchObject({ kind: "table" });
      expect(parseTableHash("")).toMatchObject({ kind: "table" });
      expect(parseTableHash("#")).toMatchObject({ kind: "table" });
      expect(parseTableHash("#unknown")).toMatchObject({ kind: "table" });
      expect(parseTableHash("#edit/12")).toMatchObject({
        kind: "edit",
        noteId: 12,
      });
      expect(parseTableHash("#new?after=2")).toMatchObject({
        afterId: 2,
        kind: "create",
      });
      expect(parseTableHash("#new?before=3")).toMatchObject({
        beforeId: 3,
        kind: "create",
      });
      expect(parseTableHash("#new?after=bad")).toMatchObject({
        afterId: undefined,
        kind: "create",
      });
      expect(parseTableHash("#slideshow/0")).toMatchObject({ kind: "table" });
      expect(parseTableHash("#slideshow/bad")).toMatchObject({
        kind: "table",
      });
    },
  runParseSlideshowHashTest = function runParseSlideshowHashTest(): void {
    expect(
      parseTableHash(
        "#slideshow/5/preview/BACK?collection=2&fc=serial%3A1&sort=serial&dir=desc&q=rare&overlay=edit&f_serial=SER-1&f_tags=Silver&f_grade=",
      ),
    ).toMatchObject({
      kind: "slideshow",
      noteId: 5,
      overlayEdit: true,
      previewKind: "back",
      slideshowCollectionId: 2,
      slideshowConditions: [{ field: "serial", value: "1" }],
      slideshowFilters: { serial: "SER-1", tags: "Silver" },
      slideshowQuery: "rare",
      slideshowSortDirection: "desc",
      slideshowSortKey: "serial",
    });
    expect(
      parseTableHash("#slideshow/5?overlay=create&dir=sideways&sort=bad"),
    ).toMatchObject({
      kind: "slideshow",
      overlayCreate: true,
      slideshowSortDirection: undefined,
      slideshowSortKey: undefined,
    });
    expect(parseTableHash("#slideshow/5?fc=")).toMatchObject({
      previewKind: undefined,
      slideshowConditions: [],
    });
  },
  runBuildSlideshowHashTest = function runBuildSlideshowHashTest(): void {
    const hash = buildTableHash({
      kind: "slideshow",
      noteId: 5,
      overlayCreate: true,
      previewKind: "front",
      slideshowCollectionId: 2,
      slideshowConditions: [makeCondition({ field: "serial", value: "1" })],
      slideshowSortDirection: "asc",
      slideshowSortKey: "serial",
    });

    expect(hash).toContain("#slideshow/5/preview/front?overlay=create");
    expect(hash).toContain("collection=2");
    expect(hash).toContain("sort=serial");
    expect(hash).toContain("dir=asc");
    expect(
      buildTableHash({ kind: "slideshow", noteId: 5, overlayEdit: true }),
    ).toContain("overlay=edit");
    expect(
      buildTableHash({ kind: "slideshow", noteId: 5, slideshowConditions: [] }),
    ).toBe("#slideshow/5?fc=");
    expect(buildTableHash({ kind: "slideshow", noteId: 5 })).toBe(
      "#slideshow/5",
    );
  },
  runBuildOtherHashesTest = function runBuildOtherHashesTest(): void {
    expect(buildTableHash({ kind: "edit", noteId: 9 })).toBe("#edit/9");
    expect(buildTableHash({ kind: "edit", noteId: undefined })).toBe("");
    expect(hashForUnknownRouteKind()).toBe("");
    expect(buildTableHash({ kind: "create" })).toBe("#new");
    expect(buildTableHash({ beforeId: 4, kind: "create" })).toBe(
      "#new?before=4",
    );
    expect(buildTableHash({ afterId: 4, kind: "create" })).toBe("#new?after=4");
    expect(buildTableHash({ kind: "table" })).toBe("");
    expect(buildTableHash()).toBe("");
    expect(
      buildTableHash({ kind: "slideshow", noteId: 2, previewKind: "" }),
    ).toBe("#slideshow/2");
  },
  runConditionsFromRouteTest = function runConditionsFromRouteTest(): void {
    const conditions = conditionsFromRoute({
        ...emptyTableRoute(),
        kind: "slideshow",
        slideshowConditions: [makeCondition({ field: "serial", value: "1" })],
        slideshowFilters: {
          all: "rare",
          id: "1",
          serial: "SER-2",
          tags: "silver",
        },
        slideshowQuery: "extra",
      }),
      tooWide = conditionsFromRoute({
        ...emptyTableRoute(),
        kind: "slideshow",
        slideshowFilters: { serial: "1-101" },
      }),
      badFilter = conditionsFromRoute({
        ...emptyTableRoute(),
        kind: "slideshow",
        slideshowFilters: { serial: BLANK_FILTER },
      });

    expect(
      conditions.map((condition) => [condition.field, condition.value]),
    ).toStrictEqual([
      ["serial", "1"],
      ["all", "rare"],
      ["serial", "SER-2"],
      ["tags", "silver"],
      ["all", "extra"],
    ]);
    expect(conditionsFromRoute(emptyTableRoute())).toStrictEqual([]);
    expect(
      conditionsFromRoute({ ...emptyTableRoute(), kind: "slideshow" }),
    ).toStrictEqual([]);
    expect(tooWide[0]?.value).toBe("1-101");
    expect(badFilter).toStrictEqual([]);
  };

describe("table cells, tags and rows", () => {
  test("build cell classes", () => {
    expect.hasAssertions();

    runCellClassTest();
  });

  test("build thumbnail paths and versioned image paths", () => {
    expect.hasAssertions();

    runThumbnailPathTest();
  });

  test("build sticky cell styles", () => {
    expect.hasAssertions();

    runStickyStyleTest();
  });

  test("highlight terms with a bounded cache", () => {
    expect.hasAssertions();

    runHighlightCacheTest();
  });

  test("render plain and matched terms", () => {
    expect.hasAssertions();

    runHighlightRenderTest();
  });

  test("plan visible tags by width with canvas and fallback metrics", () => {
    expect.hasAssertions();

    runTagPlanTest();
  });

  test("build note row labels", () => {
    expect.hasAssertions();

    runNoteRowLabelTest();
  });

  test("build note row models", () => {
    expect.hasAssertions();

    runRowModelTest();
  });
});

describe("table models, surface helpers and routes", () => {
  test("build notes table models and cache rows", () => {
    expect.hasAssertions();

    runTableModelWithStateTest();
  });

  test("bound the notes table row-model cache", () => {
    expect.hasAssertions();

    runBoundedRowModelCacheTest();
  });

  test("keep full-window pinned rows cached past the limit", () => {
    expect.hasAssertions();

    runFullWindowRowModelCacheTest();
  });

  test("build notes table models with default dimensions", () => {
    expect.hasAssertions();

    runDefaultTableModelTest();
  });

  test("resolve drop placements and scroll classes", () => {
    expect.hasAssertions();

    runSurfaceHelpersTest();
  });

  test("parse table hashes and fallback routes", () => {
    expect.hasAssertions();

    runParseTableHashFallbackTest();
  });

  test("parse slideshow routes", () => {
    expect.hasAssertions();

    runParseSlideshowHashTest();
  });

  test("build slideshow hashes", () => {
    expect.hasAssertions();

    runBuildSlideshowHashTest();
  });

  test("build edit, create and table hashes", () => {
    expect.hasAssertions();

    runBuildOtherHashesTest();
  });

  test("derive conditions from routes", () => {
    expect.hasAssertions();

    runConditionsFromRouteTest();
  });
});
