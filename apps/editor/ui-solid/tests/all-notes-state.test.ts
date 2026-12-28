/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Persistence, copy and route model tests share fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import allNotesColumnsModule from "../src/lib/all-notes-columns";
import allNotesRouteModule from "../src/lib/all-notes-route";
import allNotesScreenModel from "../src/lib/all-notes-screen-model";
import copyNoteDetailsModule from "../src/lib/copy-note-details";
import fixturesModule from "./support/fixtures";
import tableColumnsModule from "../src/lib/table-columns";
import tableViewStateModule from "../src/lib/table-view-state";

const {
    hideableAllNotesColumnKeys,
    hideableAllNotesColumns,
    loadAllNotesTableState,
    normalizeSortKey,
    saveAllNotesTableState,
    allNotesColumns,
    allNotesDefaultSortKey,
    allNotesTableStateStorageKey,
  } = allNotesColumnsModule,
  {
    allNotesSortLabel,
    allNotesSortStatus,
    allNotesSortWord,
    allNotesSummary,
    collectionCountLabel,
    collectionOptionsFor,
    countNotesByCollection,
    countsFor,
    noteCountLabel,
  } = allNotesScreenModel,
  {
    normalizeSortKey: routeNormalizeSortKey,
    nextSortState,
    parseSlideshowHash,
    previewMoveTarget,
    resolveSortState,
    routeSearchState,
  } = allNotesRouteModule,
  { copyNoteDetails, copyTextToClipboard, formatNoteAsTsvRow } =
    copyNoteDetailsModule,
  { tableColumns } = tableColumnsModule,
  {
    clearAllTableStates,
    clearLegacyTableState,
    collectionStorageKey,
    defaultCollectionTableState,
    defaultVisibleColumnKeys,
    lastVisibleDataColumnKey: collectionLastVisibleDataColumnKey,
    loadCollectionTableState,
    normalizeVisibleColumnKeys,
    pruneTableStates,
    readStoredTableState,
    saveCollectionTableState,
    writeStoredTableState,
  } = tableViewStateModule,
  { makeCollection, makeNote } = fixturesModule,
  defaultVisibleKeys = function defaultVisibleKeys(): readonly string[] {
    return allNotesColumnsModule.defaultVisibleKeys();
  },
  lastVisibleDataColumnKey = function lastVisibleDataColumnKey(
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    return allNotesColumnsModule.lastVisibleDataColumnKey(visibleColumnKeys);
  },
  ABSENT_VALUES: {
    readonly collectionId?: number;
    readonly text?: string;
    readonly value?: unknown;
  } = {},
  MISSING_COLLECTION_ID = ABSENT_VALUES.collectionId,
  MISSING_TEXT = ABSENT_VALUES.text,
  MISSING_VALUE = ABSENT_VALUES.value,
  COLLECTION_ID_THREE = 3,
  COLLECTION_ID_FOUR = 4,
  COLLECTION_ID_FIVE = 5,
  COLLECTION_ID_SEVEN = 7,
  COLLECTION_ID_NINE = 9,
  HIDEABLE_COLUMN_COUNT = 6,
  TOTAL_COLLECTION_COUNT = 3,
  tablePreferencesPrefix = function tablePreferencesPrefix(): string {
    return "noteharbor.notesTableState";
  },
  setupStorage = function setupStorage(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
  },
  runTableViewStateTest =
    async function runTableViewStateTest(): Promise<void> {
      setupStorage();

      expect(defaultCollectionTableState()).toMatchObject({
        sortDirection: "asc",
        sortKey: "id",
        visibleColumnKeys: defaultVisibleColumnKeys(tableColumns),
      });
      expect(readStoredTableState("missing")).toBeUndefined();

      localStorage.setItem("bad-json", "{");

      expect(readStoredTableState("bad-json")).toBeUndefined();
      expect(localStorage.getItem("bad-json")).toBeNull();

      localStorage.setItem("bad-shape", "null");

      expect(readStoredTableState("bad-shape")).toBeUndefined();

      writeStoredTableState("saved", { sortKey: "serial" });

      expect(readStoredTableState("saved")).toStrictEqual({
        sortKey: "serial",
      });
      expect(
        normalizeVisibleColumnKeys(tableColumns, MISSING_VALUE),
      ).toStrictEqual(defaultVisibleColumnKeys(tableColumns));
      expect(
        normalizeVisibleColumnKeys(tableColumns, ["serial", "id", "missing"]),
      ).toStrictEqual(["id", "serial"]);
      expect(normalizeVisibleColumnKeys(tableColumns, ["id"])).toStrictEqual(
        defaultVisibleColumnKeys(tableColumns),
      );
      expect(collectionLastVisibleDataColumnKey(tableColumns, ["serial"])).toBe(
        "serial",
      );
      expect(
        collectionLastVisibleDataColumnKey(tableColumns, ["serial", "grade"]),
      ).toBeUndefined();
      expect(loadCollectionTableState(MISSING_COLLECTION_ID)).toStrictEqual(
        defaultCollectionTableState(),
      );
      expect(loadCollectionTableState(0)).toStrictEqual(
        defaultCollectionTableState(),
      );

      localStorage.setItem(
        collectionStorageKey(COLLECTION_ID_FOUR),
        JSON.stringify({
          sortDirection: "desc",
          sortKey: "serial",
          visibleColumnKeys: ["serial", "grade"],
        }),
      );

      expect(loadCollectionTableState(COLLECTION_ID_FOUR)).toStrictEqual({
        sortDirection: "desc",
        sortKey: "serial",
        visibleColumnKeys: ["grade", "serial"],
      });

      localStorage.setItem(
        collectionStorageKey(COLLECTION_ID_FIVE),
        JSON.stringify({
          sortDirection: "sideways",
          sortKey: "bogus",
          visibleColumnKeys: "bad",
        }),
      );

      expect(loadCollectionTableState(COLLECTION_ID_FIVE)).toStrictEqual(
        defaultCollectionTableState(),
      );

      saveCollectionTableState(0, defaultCollectionTableState());
      saveCollectionTableState(1, {
        sortDirection: "desc",
        sortKey: "serial",
        visibleColumnKeys: ["serial"],
      });

      {
        const rawState = localStorage.getItem(collectionStorageKey(1)) ?? "{}";

        expect(JSON.parse(rawState)).toStrictEqual({
          sortDirection: "desc",
          sortKey: "serial",
          visibleColumnKeys: ["serial"],
        });
      }

      const calls: unknown[] = [],
        bridge = {
          clearCollectionTableStates: vi.fn(async () => {
            await Promise.resolve();
            calls.push("clearCollection");
          }),
          removeTableState: vi.fn(async (key: string) => {
            await Promise.resolve();
            calls.push(["remove", key]);
          }),
          setTableState: vi.fn(async (key: string, state: unknown) => {
            await Promise.resolve();
            calls.push(["set", key, state]);
          }),
        };
      vi.stubGlobal("noteHarborDesktop", bridge);
      saveCollectionTableState(1, {
        sortDirection: "asc",
        sortKey: "id",
        visibleColumnKeys: ["id", "serial"],
      });
      await Promise.resolve();
      await Promise.resolve();

      expect(bridge.setTableState).toHaveBeenCalledWith("1", {
        sortDirection: "asc",
        sortKey: "id",
        visibleColumnKeys: ["id", "serial"],
      });

      localStorage.setItem(`${tablePreferencesPrefix()}.1`, "{}");
      localStorage.setItem(`${tablePreferencesPrefix()}.9`, "{}");
      localStorage.setItem(`${tablePreferencesPrefix()}.bad`, "{}");
      localStorage.setItem(`${tablePreferencesPrefix()}.2`, "{}");
      pruneTableStates([1, 2]);

      expect(
        localStorage.getItem(collectionStorageKey(COLLECTION_ID_NINE)),
      ).toBeNull();
      expect(localStorage.getItem(collectionStorageKey(1))).not.toBeNull();

      await Promise.resolve();
      await Promise.resolve();

      expect(bridge.removeTableState).toHaveBeenCalledWith("9");
      expect(bridge.removeTableState).not.toHaveBeenCalledWith("bad");

      localStorage.setItem("noteharbor.notesTableState", "{}");
      localStorage.setItem("noteharbor.notesTableColumns.1", "{}");
      localStorage.setItem(
        `${tablePreferencesPrefix()}.${COLLECTION_ID_SEVEN}`,
        "{}",
      );
      clearAllTableStates();
      await Promise.resolve();
      await Promise.resolve();

      expect(bridge.clearCollectionTableStates).toHaveBeenCalledTimes(1);
      expect(
        localStorage.getItem(collectionStorageKey(COLLECTION_ID_SEVEN)),
      ).toBeNull();
      expect(localStorage.getItem("noteharbor.notesTableState")).toBeNull();
      expect(localStorage.getItem("noteharbor.notesTableColumns.1")).toBeNull();

      localStorage.setItem(
        `${tablePreferencesPrefix()}.${COLLECTION_ID_THREE}`,
        "{}",
      );
      localStorage.setItem("noteharbor.notesTableColumns.4", "{}");
      clearLegacyTableState();

      expect(localStorage.getItem("noteharbor.notesTableColumns.4")).toBeNull();
      expect(
        localStorage.getItem(collectionStorageKey(COLLECTION_ID_THREE)),
      ).not.toBeNull();

      vi.stubGlobal("noteHarborDesktop", {});
      saveCollectionTableState(1, defaultCollectionTableState());

      expect(() => {
        clearAllTableStates();
      }).not.toThrow();

      delete globalThis.noteHarborDesktop;
    },
  runAllNotesColumnsTest =
    async function runAllNotesColumnsTest(): Promise<void> {
      setupStorage();

      expect(hideableAllNotesColumnKeys).toContain("serial");
      expect(hideableAllNotesColumns).toHaveLength(HIDEABLE_COLUMN_COUNT);
      expect(defaultVisibleKeys()).toStrictEqual(hideableAllNotesColumnKeys);
      expect(lastVisibleDataColumnKey(["serial"])).toBe("serial");
      expect(lastVisibleDataColumnKey(["serial", "grade"])).toBeUndefined();
      expect(normalizeSortKey("collection", [])).toBe("collection");
      expect(normalizeSortKey("serial", ["serial"])).toBe("serial");
      expect(normalizeSortKey("serial", [])).toBeUndefined();
      expect(normalizeSortKey("bogus", ["serial"])).toBeUndefined();
      expect(normalizeSortKey("id", ["serial"])).toBeUndefined();
      expect(normalizeSortKey(1, ["serial"])).toBeUndefined();
      expect(loadAllNotesTableState()).toStrictEqual({
        sortDirection: "asc",
        sortKey: undefined,
        visibleColumnKeys: defaultVisibleKeys(),
      });

      localStorage.setItem(
        allNotesTableStateStorageKey,
        JSON.stringify({
          sortDirection: "desc",
          sortKey: "serial",
          visibleColumnKeys: ["serial"],
        }),
      );

      expect(loadAllNotesTableState()).toStrictEqual({
        sortDirection: "desc",
        sortKey: "serial",
        visibleColumnKeys: ["serial"],
      });

      localStorage.setItem(
        allNotesTableStateStorageKey,
        JSON.stringify({
          sortDirection: "sideways",
          sortKey: "serial",
          visibleColumnKeys: ["grade"],
        }),
      );

      expect(loadAllNotesTableState()).toStrictEqual({
        sortDirection: "asc",
        sortKey: undefined,
        visibleColumnKeys: ["grade"],
      });

      localStorage.setItem(
        allNotesTableStateStorageKey,
        JSON.stringify({
          sortDirection: "asc",
          sortKey: "grade",
          visibleColumnKeys: ["grade", "serial"],
        }),
      );

      expect(loadAllNotesTableState().sortKey).toBe("grade");

      const bridge = {
        clearCollectionTableStates: vi.fn(),
        removeTableState: vi.fn(),
        setTableState: vi.fn(async () => {
          await Promise.resolve();
        }),
      };
      vi.stubGlobal("noteHarborDesktop", bridge);
      saveAllNotesTableState({
        sortDirection: "desc",
        sortKey: "serial",
        visibleColumnKeys: ["grade"],
      });
      await Promise.resolve();
      await Promise.resolve();

      expect(bridge.setTableState).toHaveBeenCalledWith("allNotes", {
        sortDirection: "desc",
        sortKey: undefined,
        visibleColumnKeys: ["grade"],
      });

      vi.stubGlobal("noteHarborDesktop", {
        ...bridge,
        setTableState: vi.fn(async () => {
          await Promise.resolve();
          throw new Error("fail");
        }),
      });
      saveAllNotesTableState({
        sortDirection: "asc",
        sortKey: "collection",
        visibleColumnKeys: defaultVisibleKeys(),
      });
      await Promise.resolve();
      await Promise.resolve();
      delete globalThis.noteHarborDesktop;
    },
  runScreenModelTest = function runScreenModelTest(): void {
    const counts = countNotesByCollection([
        makeNote({ collection_id: 1, id: 1 }),
        makeNote({ collection_id: 1, id: 2 }),
        makeNote({ collection_id: 2, id: 3 }),
      ]),
      oneCollection = countsFor({
        collections: [makeCollection({ id: 1 })],
        notes: [makeNote({ collection_id: 1 })],
        shownCount: 1,
      }),
      twoCollections = countsFor({
        collections: [makeCollection({ id: 1 }), makeCollection({ id: 2 })],
        notes: [makeNote({ collection_id: 1 })],
        shownCount: 0,
      });

    expect(noteCountLabel(1)).toBe("1 note");
    expect(noteCountLabel(2)).toBe("2 notes");
    expect(collectionCountLabel(1)).toBe("1 collection");
    expect(collectionCountLabel(TOTAL_COLLECTION_COUNT)).toBe("3 collections");
    expect(allNotesSortLabel(allNotesDefaultSortKey)).toBe("Collection");
    expect(allNotesSortLabel("serial")).toBe("Serial");
    expect(allNotesSortLabel("unknown")).toBe("#");
    expect(allNotesSortWord("asc")).toBe("ascending");
    expect(allNotesSortWord("desc")).toBe("descending");
    expect(allNotesSortStatus(undefined, "asc", "Collection")).toBe("");
    expect(allNotesSortStatus("", "asc", "Collection")).toBe("");
    expect(allNotesSortStatus("serial", "desc", "Serial")).toBe(
      " · sorted by Serial descending",
    );

    expect(counts.get(1)).toBe(2);
    expect(counts.get(COLLECTION_ID_NINE)).toBeUndefined();
    expect(
      collectionOptionsFor(
        [
          makeCollection({ id: 1, name: "A" }),
          makeCollection({ id: 2, name: "B" }),
        ],
        counts,
        TOTAL_COLLECTION_COUNT,
      ),
    ).toStrictEqual([
      { label: "All collections (3)", value: "" },
      { label: "A (2)", value: "1" },
      { label: "B (1)", value: "2" },
    ]);
    expect(
      collectionOptionsFor(
        [makeCollection({ id: 3, name: "Empty" })],
        counts,
        TOTAL_COLLECTION_COUNT,
      ),
    ).toContainEqual({ label: "Empty (0)", value: "3" });

    expect(oneCollection.countText(true)).toBe("1 of 1 note");
    expect(oneCollection.countText(false)).toBe("1 note");
    expect(oneCollection.scopeText).toBe("in 1 collection");
    expect(oneCollection.totalCount).toBe(1);

    expect(twoCollections.countText(true)).toBe("0 of 1 note");
    expect(twoCollections.scopeText).toBe("across 2 collections");
    expect(
      allNotesSummary({
        collectionCount: 2,
        findStatus: " · Find 1 of 2",
        noteCount: 1,
        sortDirection: "asc",
        sortKey: undefined,
        totalCount: 3,
      }),
    ).toBe("Showing 1 of 3 notes across 2 collections · Find 1 of 2");
    expect(
      allNotesSummary({
        collectionCount: 2,
        findStatus: "",
        noteCount: 2,
        sortDirection: "desc",
        sortKey: "serial",
        totalCount: 3,
      }),
    ).toBe(
      "Showing 2 of 3 notes across 2 collections · sorted by Serial descending",
    );
    expect(allNotesColumns.map((column) => column.key)[0]).toBe("collection");
  },
  runCopyTest = async function runCopyTest(): Promise<void> {
    const note = makeNote({
        catalog_number: "Fr.\t1",
        denomination: "1 Leu",
        grade: "65",
        grading_company: "PMG",
        issue_date: "2024",
        serial: "SER-1",
        url: "https://example.com",
      }),
      writeText = vi.fn(async () => {
        await Promise.resolve();
      }),
      execCommand = vi.fn(() => true);

    expect(formatNoteAsTsvRow(note)).toBe(
      "1 Leu\t2024\tFr. 1\tPMG\t65\t\tSER-1\thttps://example.com\t\t",
    );

    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await copyNoteDetails(note);

    expect(writeText).toHaveBeenCalledWith(formatNoteAsTsvRow(note));

    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommand,
    });
    vi.stubGlobal("navigator", {});
    await copyTextToClipboard("hello");

    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
  },
  runRoutePureTest = function runRoutePureTest(): void {
    expect(routeNormalizeSortKey("collection")).toBe("collection");
    expect(routeNormalizeSortKey("serial")).toBe("serial");
    expect(routeNormalizeSortKey("bogus")).toBeUndefined();
    expect(routeNormalizeSortKey(MISSING_TEXT)).toBeUndefined();
    expect(parseSlideshowHash(MISSING_TEXT)).toBeUndefined();
    expect(parseSlideshowHash("#other")).toBeUndefined();
    expect(parseSlideshowHash("#slideshow/5")).toStrictEqual({
      noteId: 5,
      previewKind: undefined,
    });
    expect(parseSlideshowHash("#slideshow/5/preview/back")).toStrictEqual({
      noteId: 5,
      previewKind: "back",
    });
    expect(
      resolveSortState({
        dirParam: undefined,
        hasRouteSort: false,
        routeSortKey: undefined,
        savedSort: { sortDirection: "desc", sortKey: "serial" },
      }),
    ).toStrictEqual({ sortDirection: "desc", sortKey: "serial" });
    expect(
      resolveSortState({
        dirParam: "desc",
        hasRouteSort: true,
        routeSortKey: "serial",
        savedSort: { sortDirection: "asc", sortKey: undefined },
      }),
    ).toStrictEqual({ sortDirection: "desc", sortKey: "serial" });
    expect(
      resolveSortState({
        dirParam: "asc",
        hasRouteSort: true,
        routeSortKey: "serial",
        savedSort: { sortDirection: "desc", sortKey: undefined },
      }),
    ).toStrictEqual({ sortDirection: "asc", sortKey: "serial" });
    expect(
      resolveSortState({
        dirParam: "desc",
        hasRouteSort: true,
        routeSortKey: undefined,
        savedSort: { sortDirection: "desc", sortKey: "serial" },
      }),
    ).toStrictEqual({ sortDirection: "asc", sortKey: undefined });

    const state = routeSearchState(
        "?collection=2&fc=serial%3A1&sort=serial&dir=desc",
        { sortDirection: "asc", sortKey: undefined },
      ),
      notes = [{ id: 1 }, { id: 2 }];

    expect(state).toMatchObject({
      hasRouteSort: true,
      rawCollection: 2,
      routeSortKey: "serial",
      sortDirection: "desc",
      sortKey: "serial",
    });
    expect(state.conditions[0]).toMatchObject({ field: "serial", value: "1" });
    expect(
      routeSearchState("", { sortDirection: "asc", sortKey: undefined }),
    ).toMatchObject({ hasRouteSort: false, rawCollection: Number.NaN });
    expect(nextSortState("serial", undefined, "asc")).toStrictEqual({
      sortDirection: "asc",
      sortKey: "serial",
    });
    expect(nextSortState("serial", "serial", "asc")).toStrictEqual({
      sortDirection: "desc",
      sortKey: "serial",
    });
    expect(nextSortState("serial", "serial", "desc")).toStrictEqual({
      sortDirection: "asc",
      sortKey: undefined,
    });

    expect(
      previewMoveTarget({
        offset: 0,
        previewKind: "front",
        slideshowIndex: 0,
        visibleNotes: notes,
      }),
    ).toBeUndefined();
    expect(
      previewMoveTarget({
        offset: 1,
        previewKind: "front",
        slideshowIndex: -1,
        visibleNotes: notes,
      }),
    ).toBeUndefined();
    expect(
      previewMoveTarget({
        offset: 1,
        previewKind: "front",
        slideshowIndex: 0,
        visibleNotes: [],
      }),
    ).toBeUndefined();
    expect(
      previewMoveTarget({
        offset: 1,
        previewKind: "front",
        slideshowIndex: 0,
        visibleNotes: notes,
      }),
    ).toStrictEqual({ itemIndex: 1, noteIndex: 0 });
    expect(
      previewMoveTarget({
        offset: 1,
        previewKind: "back",
        slideshowIndex: 1,
        visibleNotes: notes,
      }),
    ).toStrictEqual({ itemIndex: 0, noteIndex: 0 });
    expect(
      previewMoveTarget({
        offset: -1,
        previewKind: "front",
        slideshowIndex: 0,
        visibleNotes: notes,
      }),
    ).toStrictEqual({ itemIndex: 1, noteIndex: 1 });
    expect(
      previewMoveTarget({
        offset: 1,
        previewKind: "unknown",
        slideshowIndex: 0,
        visibleNotes: notes,
      }),
    ).toStrictEqual({ itemIndex: 0, noteIndex: 0 });
    expect(
      previewMoveTarget({
        offset: -1,
        previewKind: "unknown",
        slideshowIndex: 0,
        visibleNotes: notes,
      }),
    ).toStrictEqual({ itemIndex: 1, noteIndex: 0 });
    expect(
      previewMoveTarget({
        offset: -3,
        previewKind: "back",
        slideshowIndex: 1,
        visibleNotes: notes,
      }),
    ).toStrictEqual({ itemIndex: 0, noteIndex: 0 });
  };

describe("all notes state and persistence", () => {
  test("reads, writes, prunes and clears collection table states", async () => {
    expect.hasAssertions();

    await runTableViewStateTest();
  });

  test("normalizes and persists all notes table state", async () => {
    expect.hasAssertions();

    await runAllNotesColumnsTest();
  });

  test("derives labels, counts and summaries", () => {
    expect.hasAssertions();

    runScreenModelTest();
  });

  test("copies note details through clipboard or fallback", async () => {
    expect.hasAssertions();

    await runCopyTest();
  });

  test("parses and builds all notes route state", () => {
    expect.hasAssertions();

    runRoutePureTest();
  });
});
