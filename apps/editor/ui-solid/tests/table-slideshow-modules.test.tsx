/* oxlint-disable eslint/arrow-body-style, eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/no-ternary, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/require-await, typescript/strict-void-return, unicorn/consistent-function-scoping, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-conditional-in-test, vitest/no-hooks, vitest/padding-around-all, vitest/require-top-level-describe -- Table slideshow modules test route actions, synchronization, view derivation, and detail cache timing. */
import { afterEach, describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import tableRouteModule from "../src/lib/table-route";
import tableSlideshowSyncModule from "../src/lib/table-slideshow-sync";
import tableSlideshowViewModule from "../src/lib/table-slideshow-view";
import tableSlideshowActionsModule from "../src/lib/use-table-slideshow-actions";
import useTableSlideshow from "../src/lib/use-table-slideshow";
import tableSlideshowDetailCacheModule from "../src/lib/use-all-notes-detail-cache";
import useAllNotesSlideshowModule from "../src/lib/use-all-notes-slideshow-state";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", () => {
  const value = {
    default: {
      getNote: vi.fn(),
    },
  };
  return value;
});

const { getNote } = apiModule,
  { emptyTableRoute } = tableRouteModule,
  { syncSlideshowRoute } = tableSlideshowSyncModule,
  {
    buildSlideshowContextNotes,
    deriveSlideshowView,
    resolveSlideshowCollectionId,
    resolveSlideshowContextParameters,
  } = tableSlideshowViewModule,
  { createActions } = tableSlideshowActionsModule,
  { useSlideshowDetailCache } = tableSlideshowDetailCacheModule,
  { useAllNotesSlideshow } = useAllNotesSlideshowModule,
  { makeCondition, makeNote } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  route = function route(
    overrides: Readonly<Record<string, unknown>> = {},
  ): ReturnType<typeof emptyTableRoute> {
    return { ...emptyTableRoute(), ...overrides };
  },
  notes = [
    makeNote({ denomination: "One Leu", id: 1 }),
    makeNote({ denomination: "Two Lei", id: 2 }),
  ],
  flush = function flush(): void {
    flushStagedWrites();
  };

afterEach(() => {
  vi.useRealTimers();
});

describe("table slideshow actions", () => {
  test("opens, closes, changes notes, previews, moves, jumps, and handles missing targets", () => {
    expect.hasAssertions();

    const focusRestoreNoteIdReference: { current: number | undefined } = {
        current: undefined,
      },
      navigate = vi.fn(),
      slideshowRoute = vi.fn(
        (
          noteId: number | undefined,
          overrides: Readonly<Record<string, unknown>> = {},
        ) => ({ kind: "slideshow", noteId, ...overrides }),
      ),
      setActiveNoteId = vi.fn(),
      resetColumnScroll = vi.fn(),
      baseOptions = {
        currentRoute: route({
          kind: "slideshow",
          noteId: 1,
          previewKind: "front",
        }),
        focusRestoreNoteIdRef: focusRestoreNoteIdReference,
        resetColumnScroll,
        setActiveNoteId,
      },
      options = baseOptions as never,
      view = {
        slideshowNotes: notes,
        slideshowRouteActive: true,
      },
      actions = createActions({
        navigation: {
          navigateToTableRoute: navigate,
          slideshowRoute: slideshowRoute as never,
        },
        options,
        view,
      });

    actions.openSlideshow();
    expect(setActiveNoteId).toHaveBeenLastCalledWith(undefined);
    expect(navigate).not.toHaveBeenCalled();
    actions.openSlideshow(0);
    expect(navigate).not.toHaveBeenCalled();
    actions.openSlideshow(2);
    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 2,
    });

    navigate.mockClear();
    slideshowRoute.mockClear();
    actions.closeSlideshow();
    expect(focusRestoreNoteIdReference.current).toBe(1);
    expect(setActiveNoteId).toHaveBeenLastCalledWith(1);
    expect(resetColumnScroll).toHaveBeenCalled();
    expect(navigate).toHaveBeenLastCalledWith(emptyTableRoute(), {
      replace: true,
    });

    navigate.mockClear();
    actions.changeSlideshowIndex(1);

    expect(slideshowRoute).toHaveBeenCalledWith(2);
    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 2,
    });

    actions.changeSlideshowIndex((current: number) => current + 1);

    expect(navigate).toHaveBeenCalledTimes(2);

    const inactiveView = {
        slideshowNotes: notes,
        slideshowRouteActive: false,
      },
      inactiveActions = createActions({
        navigation: {
          navigateToTableRoute: navigate,
          slideshowRoute: slideshowRoute as never,
        },
        options,
        view: inactiveView,
      });
    navigate.mockClear();
    inactiveActions.changeSlideshowIndex(0);

    expect(navigate).not.toHaveBeenCalled();

    const emptyActions = createActions({
      navigation: {
        navigateToTableRoute: navigate,
        slideshowRoute: slideshowRoute as never,
      },
      options,
      view: { slideshowNotes: [], slideshowRouteActive: true },
    });
    emptyActions.changeSlideshowIndex(0);

    expect(navigate).not.toHaveBeenCalled();

    navigate.mockClear();
    actions.openPreview(1, "invalid");

    expect(navigate).not.toHaveBeenCalled();

    actions.openPreview(2, "back");

    expect(slideshowRoute).toHaveBeenCalledWith(2, { previewKind: "back" });
    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 2,
      previewKind: "back",
    });

    navigate.mockClear();
    actions.closePreview(2);

    expect(navigate).toHaveBeenLastCalledWith(
      { kind: "slideshow", noteId: 2 },
      { replace: true },
    );

    navigate.mockClear();
    actions.movePreview(1);

    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 1,
      previewKind: "back",
    });

    actions.movePreview(2);

    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 2,
      previewKind: "front",
    });

    navigate.mockClear();
    const noPreview = createActions({
      navigation: {
        navigateToTableRoute: navigate,
        slideshowRoute: slideshowRoute as never,
      },
      options: {
        ...baseOptions,
        currentRoute: route({ kind: "slideshow", noteId: 1 }),
      } as never,
      view,
    });
    noPreview.movePreview(1);
    noPreview.jumpToPreview(1);

    expect(navigate).not.toHaveBeenCalled();

    actions.jumpToPreview(2);

    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 1,
      previewKind: "back",
    });

    actions.jumpToPreview(3);

    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 2,
      previewKind: "front",
    });

    actions.jumpToPreview(99);

    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 2,
      previewKind: "back",
    });

    navigate.mockClear();

    expect(actions.jumpPreview("start")).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
    expect(actions.jumpPreview("end")).toBe(true);
    expect(navigate).toHaveBeenLastCalledWith({
      kind: "slideshow",
      noteId: 2,
      previewKind: "back",
    });

    const endRoute = route({
        kind: "slideshow",
        noteId: 2,
        previewKind: "back",
      }),
      atEnd = createActions({
        navigation: {
          navigateToTableRoute: navigate,
          slideshowRoute: slideshowRoute as never,
        },
        options: { ...baseOptions, currentRoute: endRoute } as never,
        view,
      });
    navigate.mockClear();

    expect(atEnd.jumpPreview("end")).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("table slideshow sync", () => {
  test("handles loading, table routes, create and edit references, and active slideshow routes", () => {
    expect.hasAssertions();

    const pendingSlideshowLandingReference: {
        current:
          | {
              readonly landingId: number | undefined;
              readonly removedId: number;
            }
          | undefined;
      } = { current: undefined },
      navigate = vi.fn(),
      slideshowRoute = vi.fn((noteId: number | undefined) => {
        return {
          kind: "slideshow",
          noteId,
        };
      }),
      baseContext = {
        loading: false,
        navigateToTableRoute: navigate,
        notes,
        pendingSlideshowLandingRef: pendingSlideshowLandingReference,
        slideshowBaseNotes: notes,
        slideshowRoute: slideshowRoute as never,
      };

    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "create" }),
      loading: true,
    });
    expect(navigate).not.toHaveBeenCalled();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "table" }),
    });
    expect(navigate).not.toHaveBeenCalled();

    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "create", afterId: 7 }),
    });
    expect(navigate).toHaveBeenLastCalledWith(
      { kind: "create" },
      { replace: true },
    );
    navigate.mockClear();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "create", afterId: 7 }),
      notes: [makeNote({ id: 7 })],
    });
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "create", beforeId: 0 }),
    });
    expect(navigate).not.toHaveBeenCalled();

    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "edit", noteId: 9 }),
    });
    expect(navigate).toHaveBeenLastCalledWith(emptyTableRoute(), {
      replace: true,
    });
    navigate.mockClear();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "edit", noteId: 2 }),
    });
    expect(navigate).not.toHaveBeenCalled();

    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "slideshow", noteId: 9 }),
    });
    expect(navigate).toHaveBeenLastCalledWith(emptyTableRoute(), {
      replace: true,
    });
    pendingSlideshowLandingReference.current = { landingId: 2, removedId: 9 };
    navigate.mockClear();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "slideshow", noteId: 9 }),
    });
    expect(pendingSlideshowLandingReference.current).toBeUndefined();
    expect(navigate).toHaveBeenLastCalledWith(
      { kind: "slideshow", noteId: 2 },
      { replace: true },
    );
    pendingSlideshowLandingReference.current = {
      landingId: undefined,
      removedId: 9,
    };
    navigate.mockClear();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "slideshow", noteId: 9 }),
    });

    expect(navigate).toHaveBeenLastCalledWith(emptyTableRoute(), {
      replace: true,
    });

    navigate.mockClear();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({
        kind: "slideshow",
        noteId: 1,
        overlayCreate: true,
        overlayEdit: true,
        previewKind: "bogus",
        slideshowCollectionId: 1,
        slideshowConditions: [makeCondition()],
        slideshowSortDirection: "desc",
        slideshowSortKey: "catalog_number",
      }),
    });

    expect(navigate).toHaveBeenLastCalledWith(
      {
        kind: "slideshow",
        noteId: 1,
        overlayCreate: true,
        overlayEdit: true,
        previewKind: undefined,
        slideshowCollectionId: 1,
        slideshowConditions: [makeCondition()],
        slideshowSortDirection: "desc",
        slideshowSortKey: "catalog_number",
      },
      { replace: true },
    );

    navigate.mockClear();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({
        kind: "slideshow",
        noteId: 1,
        previewKind: "back",
      }),
    });

    expect(navigate).not.toHaveBeenCalled();

    navigate.mockClear();
    syncSlideshowRoute({
      ...baseContext,
      currentRoute: route({ kind: "slideshow", noteId: 1, previewKind: "" }),
    });

    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("table slideshow view", () => {
  test("derives views, context notes, kinds, and parameters", () => {
    expect.hasAssertions();

    expect(resolveSlideshowCollectionId(3)).toBe(3);
    expect(resolveSlideshowCollectionId(1.5)).toBeUndefined();
    expect(resolveSlideshowCollectionId(undefined)).toBeUndefined();

    const conditions = [makeCondition()],
      contextRoute = route({
        kind: "slideshow",
        noteId: 2,
        slideshowCollectionId: 1,
        slideshowConditions: conditions,
        slideshowSortDirection: "desc",
        slideshowSortKey: "denomination",
      });

    expect(
      resolveSlideshowContextParameters(route({ kind: "table" })),
    ).toBeUndefined();
    expect(
      resolveSlideshowContextParameters(
        route({ kind: "slideshow", noteId: 1 }),
      ),
    ).toBeUndefined();
    expect(resolveSlideshowContextParameters(contextRoute)).toStrictEqual({
      conditions,
      sortDirection: "desc",
      sortKey: "denomination",
    });
    expect(
      resolveSlideshowContextParameters(
        route({
          kind: "slideshow",
          noteId: 2,
          slideshowCollectionId: 1,
          slideshowSortKey: "invalid",
        }),
      ),
    ).toStrictEqual({
      conditions: [],
      sortDirection: "asc",
      sortKey: "id",
    });
    expect(
      resolveSlideshowContextParameters(
        route({
          kind: "slideshow",
          noteId: 2,
          slideshowConditions: conditions,
          slideshowSortKey: "grade",
        }),
      ),
    ).toStrictEqual({
      conditions,
      sortDirection: "asc",
      sortKey: "grade",
    });

    expect(
      buildSlideshowContextNotes(route({ kind: "table" }), notes),
    ).toBeUndefined();
    expect(buildSlideshowContextNotes(contextRoute, notes)).toHaveLength(2);

    const ordered = [notes[1], notes[0]],
      tableView = deriveSlideshowView({
        conditions,
        currentRoute: route({ kind: "table" }),
        loading: false,
        orderedNotes: ordered,
        slideshowContextNotes: undefined,
      });

    expect(tableView.slideshowBaseNotes).toBeUndefined();
    expect(tableView.slideshowNotes).toStrictEqual([]);
    expect(tableView.slideshowIndex).toBe(-1);
    expect(tableView.slideshowOpen).toBe(false);
    expect(tableView.slideshowRouteActive).toBe(false);
    expect(tableView.slideshowFilterConditions).toBe(conditions);

    const liveView = deriveSlideshowView({
      conditions,
      currentRoute: route({ kind: "slideshow", noteId: 1 }),
      loading: false,
      orderedNotes: ordered,
      slideshowContextNotes: undefined,
    });

    expect(liveView.slideshowBaseNotes).toBe(ordered);
    expect(liveView.slideshowNotes).toBe(ordered);
    expect(liveView.slideshowIndex).toBe(1);
    expect(liveView.slideshowOpen).toBe(true);
    expect(liveView.slideshowRouteActive).toBe(true);
    expect(liveView.slideshowFilterConditions).toStrictEqual([]);

    const loadingView = deriveSlideshowView({
      conditions,
      currentRoute: route({ kind: "slideshow", noteId: 1 }),
      loading: true,
      orderedNotes: ordered,
      slideshowContextNotes: undefined,
    });

    expect(loadingView.slideshowNotes).toStrictEqual([]);
    expect(loadingView.slideshowIndex).toBe(-1);
    expect(loadingView.slideshowOpen).toBe(false);

    const contextView = deriveSlideshowView({
      conditions,
      currentRoute: contextRoute,
      loading: false,
      orderedNotes: ordered,
      slideshowContextNotes: ordered,
    });

    expect(contextView.slideshowBaseNotes).toBe(ordered);
    expect(contextView.slideshowNotes).toBe(ordered);
    expect(contextView.slideshowIndex).toBe(0);
    expect(contextView.slideshowFilterConditions).toStrictEqual(conditions);

    expect(
      deriveSlideshowView({
        conditions,
        currentRoute: contextRoute,
        loading: false,
        orderedNotes: ordered,
        slideshowContextNotes: undefined,
      }).slideshowBaseNotes,
    ).toStrictEqual([]);
  });
});

describe("use table slideshow", () => {
  test("exposes navigation, preview, route, and getter methods", () => {
    expect.hasAssertions();

    const navigate = vi.fn(),
      state: {
        slideshow?: ReturnType<typeof useTableSlideshow>;
      } = {},
      options = {
        collectionId: 1,
        conditions: [],
        currentRoute: route({
          kind: "slideshow",
          noteId: 1,
          previewKind: "front",
        }),
        focusRestoreNoteIdRef: { current: undefined },
        loading: false,
        navigate,
        notes,
        orderedNotes: notes,
        pathname: "/catalog/collections/1",
        resetColumnScroll: vi.fn(),
        setActiveNoteId: vi.fn(),
        sortDirection: "asc" as const,
        sortKey: "id",
      },
      Harness = function Harness(): JSX.Element {
        state.slideshow = useTableSlideshow(options);
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    flush();
    const { slideshow } = state;
    if (!slideshow) {
      throw new Error("table slideshow did not initialize");
    }

    expect(slideshow.slideshowNotes).toStrictEqual(notes);
    expect(slideshow.slideshowIndex).toBe(0);
    expect(slideshow.slideshowOpen).toBe(true);
    expect(slideshow.slideshowRouteActive).toBe(true);
    expect(slideshow.slideshowFilterConditions).toStrictEqual([]);
    expect(slideshow.pendingSlideshowLandingRef.current).toBeUndefined();
    expect(slideshow.slideshowRoute(2, { previewKind: "back" })).toMatchObject({
      kind: "slideshow",
      noteId: 2,
      previewKind: "back",
    });

    slideshow.changeSlideshowIndex(1);

    expect(navigate).toHaveBeenCalled();

    slideshow.closePreview(2);
    slideshow.openPreview(2, "back");
    slideshow.jumpToPreview(2);
    slideshow.movePreview(1);

    expect(slideshow.jumpPreview("end")).toBe(true);

    slideshow.openSlideshow(2);
    slideshow.navigateToTableRoute({ kind: "table" }, { replace: true });

    expect(navigate).toHaveBeenCalledWith("/catalog/collections/1", {
      replace: true,
    });

    slideshow.closeSlideshow();
    unmount();
  });
});

describe("use table slideshow context notes", () => {
  test("reuses context notes when only the note changes and re-derives on context change", () => {
    expect.hasAssertions();

    const [currentRoute, setCurrentRoute] = createSignal(
        route({
          kind: "slideshow",
          noteId: 1,
          slideshowCollectionId: 1,
          slideshowConditions: undefined,
          slideshowSortDirection: "asc",
          slideshowSortKey: "id",
        }),
      ),
      state: {
        slideshow?: ReturnType<typeof useTableSlideshow>;
      } = {},
      options = {
        collectionId: 1,
        get conditions(): readonly DomainTypes.FilterCondition[] {
          return [];
        },
        get currentRoute(): ReturnType<typeof route> {
          return currentRoute();
        },
        focusRestoreNoteIdRef: { current: undefined },
        loading: false,
        navigate: vi.fn(),
        get notes(): readonly ReturnType<typeof makeNote>[] {
          return notes;
        },
        get orderedNotes(): readonly ReturnType<typeof makeNote>[] {
          return notes;
        },
        pathname: "/catalog/collections/1",
        resetColumnScroll: vi.fn(),
        setActiveNoteId: vi.fn(),
        sortDirection: "asc" as const,
        sortKey: "id",
      },
      Harness = function Harness(): JSX.Element {
        state.slideshow = useTableSlideshow(options);
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    flush();
    const { slideshow } = state;
    if (!slideshow) {
      throw new Error("table slideshow did not initialize");
    }
    const firstNotes = slideshow.slideshowNotes;

    setCurrentRoute(
      route({
        kind: "slideshow",
        noteId: 2,
        slideshowCollectionId: 1,
        slideshowConditions: undefined,
        slideshowSortDirection: "asc",
        slideshowSortKey: "id",
      }),
    );
    flush();

    expect(slideshow.slideshowNotes).toBe(firstNotes);

    setCurrentRoute(
      route({
        kind: "slideshow",
        noteId: 2,
        slideshowCollectionId: 1,
        slideshowConditions: [
          makeCondition({ field: "denomination", value: "Two Lei" }),
        ],
        slideshowSortDirection: "asc",
        slideshowSortKey: "id",
      }),
    );
    flush();

    expect(slideshow.slideshowNotes).not.toBe(firstNotes);
    expect(slideshow.slideshowNotes.map((note) => note.id)).toStrictEqual([2]);
    unmount();
  });
});

describe("all-notes slideshow detail cache", () => {
  test("prefetches targets, dedupes requests, ignores missing notes, trims cache, and resets", async () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    vi.mocked(getNote).mockImplementation(async (id: number) => {
      return {
        note: makeNote({ id, collection_id: 1 }),
      };
    });
    const manyNotes = Array.from({ length: 15 }, (_, index) =>
        makeNote({ id: index + 1 }),
      ),
      [resetKey, setResetKey] = createSignal("a"),
      [slideshowActive, setSlideshowActive] = createSignal(false),
      [slideshowIndex, setSlideshowIndex] = createSignal(-1),
      [visibleNotes, setVisibleNotes] = createSignal(notes),
      state: {
        cache?: ReturnType<typeof useSlideshowDetailCache>;
      } = {},
      Harness = function Harness(): JSX.Element {
        state.cache = useSlideshowDetailCache({
          get resetKey(): unknown {
            return resetKey();
          },
          get slideshowActive(): boolean {
            return slideshowActive();
          },
          get slideshowIndex(): number {
            return slideshowIndex();
          },
          get visibleNotes(): readonly (typeof notes)[number][] {
            return visibleNotes();
          },
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    flush();
    const { cache } = state;
    if (!cache) {
      throw new Error("detail cache did not initialize");
    }

    expect(cache.noteDetails().size).toBe(0);

    setSlideshowActive(true);
    flush();
    vi.advanceTimersByTime(250);
    await Promise.resolve();

    expect(getNote).not.toHaveBeenCalled();

    setSlideshowIndex(-1);
    flush();
    vi.advanceTimersByTime(250);
    await Promise.resolve();

    expect(getNote).not.toHaveBeenCalled();

    setSlideshowIndex(0);
    flush();
    vi.advanceTimersByTime(249);
    await Promise.resolve();

    expect(getNote).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(getNote).toHaveBeenCalledWith(1, 1);
    expect(getNote).toHaveBeenCalledWith(2, 1);
    expect(cache.noteDetails().keys().toArray()).toStrictEqual([1, 2]);

    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(getNote).toHaveBeenCalledTimes(2);

    // Pending requests are deduped across effect runs.
    const deferred = function deferred<T>(): {
        readonly promise: Promise<T>;
        readonly resolve: (value: T) => void;
      } {
        let resolve!: (value: T) => void;
        const promise = new Promise<T>((promiseResolve) => {
          resolve = promiseResolve;
        });
        return { promise, resolve };
      },
      pendingNotes = [makeNote({ id: 20 }), makeNote({ id: 21 })],
      firstDeferred = deferred<{
        readonly note: ReturnType<typeof makeNote>;
      }>(),
      secondDeferred = deferred<{
        readonly note: ReturnType<typeof makeNote>;
      }>();
    vi.mocked(getNote).mockReset();
    vi.mocked(getNote)
      .mockReturnValueOnce(firstDeferred.promise)
      .mockReturnValueOnce(secondDeferred.promise);
    setVisibleNotes(pendingNotes);
    setSlideshowIndex(0);
    setResetKey("b");
    flush();
    vi.advanceTimersByTime(250);
    await Promise.resolve();

    expect(getNote).toHaveBeenCalledTimes(2);

    setVisibleNotes([...pendingNotes]);
    flush();
    vi.advanceTimersByTime(250);
    await Promise.resolve();

    expect(getNote).toHaveBeenCalledTimes(2);

    firstDeferred.resolve({ note: makeNote({ id: 20 }) });
    secondDeferred.resolve({ note: makeNote({ id: 21 }) });
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(cache.noteDetails().keys().toArray()).toStrictEqual([20, 21]);

    // Missing payload and error payloads are ignored.
    vi.mocked(getNote).mockRejectedValueOnce(new Error("not found"));
    vi.mocked(getNote).mockResolvedValueOnce({ note: undefined as never });
    setVisibleNotes([
      makeNote({ id: 30 }),
      makeNote({ id: 31 }),
      makeNote({ id: 32 }),
    ]);
    setSlideshowIndex(1);
    flush();
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(cache.noteDetails().has(30)).toBe(false);

    // Unmount after request starts ignores the late payload.
    const lateDeferred = deferred<{
      readonly note: ReturnType<typeof makeNote>;
    }>();
    vi.mocked(getNote).mockReset();
    vi.mocked(getNote).mockReturnValueOnce(lateDeferred.promise);
    setVisibleNotes([makeNote({ id: 40 })]);
    setSlideshowIndex(0);
    flush();
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    unmount();
    lateDeferred.resolve({ note: makeNote({ id: 40 }) });
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(cache.noteDetails().size).toBe(2);
    expect(cache.noteDetails().has(40)).toBe(false);

    // Trim keeps at most twelve entries.
    vi.mocked(getNote).mockReset();
    vi.mocked(getNote).mockImplementation(async (id: number) => {
      return {
        note: makeNote({ id, collection_id: 1 }),
      };
    });
    const trimState: {
        cache?: ReturnType<typeof useSlideshowDetailCache>;
      } = {},
      [trimIndex, setTrimIndex] = createSignal(0),
      [trimNotes, setTrimNotes] = createSignal(manyNotes),
      TrimHarness = function TrimHarness(): JSX.Element {
        trimState.cache = useSlideshowDetailCache({
          resetKey: "trim",
          slideshowActive: true,
          get slideshowIndex(): number {
            return trimIndex();
          },
          get visibleNotes(): readonly (typeof notes)[number][] {
            return trimNotes();
          },
        });
        return <div />;
      },
      trimRender = render(() => <TrimHarness />);
    flush();
    for (let index = 0; index < 15; index += 3) {
      setTrimIndex(index);
      flush();
      vi.advanceTimersByTime(250);
      await Promise.resolve();
      await Promise.resolve();
      flush();
    }
    const trimCache = trimState.cache;
    if (!trimCache) {
      throw new Error("trim cache did not initialize");
    }

    expect(trimCache.noteDetails().size).toBeLessThanOrEqual(12);
    expect(trimCache.noteDetails().size).toBeGreaterThan(0);

    setTrimNotes([...manyNotes].toReversed());

    expect(getNote).toHaveBeenCalled();

    trimRender.unmount();
  });
});

describe("all notes slideshow note merging", () => {
  test("merges prefetched details onto visible notes and leaves others untouched", async () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    vi.mocked(getNote).mockImplementation(async (id: number) => {
      return {
        note:
          id === 1
            ? makeNote({
                collection_name: "Detail Collection",
                denomination: "Detailed",
                id,
              })
            : undefined,
      } as never;
    });
    const [slideshowActive, setSlideshowActive] = createSignal(true),
      [slideshowIndex, setSlideshowIndex] = createSignal(0),
      state: {
        slideshow?: ReturnType<typeof useAllNotesSlideshow>;
      } = {},
      onMissingNote = vi.fn(),
      Harness = function Harness(): JSX.Element {
        state.slideshow = useAllNotesSlideshow({
          closeLocation: { hash: "", pathname: "/", search: "" },
          loading: false,
          onMissingNote,
          resetKey: "merge",
          rowsPending: false,
          get slideshowActive(): boolean {
            return slideshowActive();
          },
          get slideshowIndex(): number {
            return slideshowIndex();
          },
          visibleNotes: notes,
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    flush();
    const { slideshow } = state;
    if (!slideshow) {
      throw new Error("slideshow state did not initialize");
    }

    expect(slideshow.slideshowOpen).toBe(true);

    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(slideshow.slideshowNotes[0]).toMatchObject({
      collection_name: "Detail Collection",
      denomination: "Detailed",
      id: 1,
    });
    expect(slideshow.slideshowNotes[1]).toMatchObject({
      denomination: "Two Lei",
      id: 2,
    });

    setSlideshowIndex(-1);
    flush();

    expect(onMissingNote).toHaveBeenCalled();

    setSlideshowActive(false);
    flush();
    unmount();
  });
});
