/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, vitest/max-expects, eslint/sort-imports, eslint/max-lines, eslint/no-magic-numbers, eslint/no-await-in-loop, typescript/explicit-function-return-type, unicorn/no-useless-undefined, vitest/padding-around-all, eslint/init-declarations, vitest/no-conditional-in-test, unicorn-js/prefer-string-repeat, unicorn-js/consistent-arrow-return-style, unicorn-js/no-unnecessary-parameters, typescript/require-await, typescript/promise-function-async -- Focused branch tests share deferred fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import { renderHook } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import apiCategoriesModule from "../src/lib/api-categories";
import apiScrapeModule from "../src/lib/api-scrape";
import fixturesModule from "./support/fixtures";
import tableCellsStickyModule from "../src/lib/table-cells-sticky";
import tableColumnsModule from "../src/lib/table-columns";
import tableRouteModule from "../src/lib/table-route";
import tableSlideshowPreviewModule from "../src/lib/table-slideshow-preview";
import useAsyncResource from "../src/lib/use-async-resource";
import useCollectionEditing from "../src/lib/use-collection-editing";
import useNoteImages from "../src/lib/use-note-images";
import usePacedMove from "../src/lib/use-paced-move";
import type DomainTypes from "../src/types/domain";
import deferred from "./support/deferred";
import solidHarness from "./support/solid-harness";

const { makeCollection, makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  settle = async function settle(): Promise<void> {
    for (let index = 0; index < 6; index += 1) {
      await resolveStagedWrites();
    }
  },
  submitEvent = function submitEvent(): LockedDOMFormEvent {
    const form = document.createElement("form");
    Reflect.set(form, "preventDefault", vi.fn());
    return new Event("submit", {
      cancelable: true,
    }) as unknown as LockedDOMFormEvent;
  },
  makeEditingOptions = function makeEditingOptions(
    overrides: Readonly<Record<string, unknown>> = {},
  ) {
    const [editMode, setEditMode] = createSignal(false),
      [isNew, setIsNew] = createSignal(false),
      [collection, setCollection] = createSignal<
        DomainTypes.Collection | undefined
      >(undefined),
      [collectionId, setCollectionId] = createSignal<number | undefined>(
        undefined,
      ),
      [collections, setCollections] = createSignal<
        readonly DomainTypes.Collection[]
      >([]),
      [scopeTick, setScopeTick] = createSignal(0),
      confirm = vi.fn(async (): Promise<boolean> => true),
      createCollection = vi.fn(async () => makeCollection({ id: 9 })),
      deleteCollection = vi.fn(async () => ({ nextCollectionId: undefined })),
      renameCollection = vi.fn(async (id: number, name: string) =>
        makeCollection({ id, name }),
      ),
      navigate = vi.fn<(to: string) => void>(),
      toastShow = vi.fn(),
      base = {
        beginPendingCollection: vi.fn(),
        collection,
        collectionId,
        collections,
        confirm,
        confirmOpen: (): boolean => false,
        createCollection,
        deleteCollection,
        discardPendingCollection: vi.fn(() => true),
        editMode,
        isNew: (): boolean => {
          scopeTick();
          return isNew();
        },
        loadingCollections: (): boolean => false,
        navigate,
        pendingCollection: (): undefined => undefined,
        renameCollection,
        toastHost: { show: toastShow },
        updatePendingCollectionName: vi.fn(),
        ...overrides,
      };
    return {
      base,
      confirm,
      createCollection,
      deleteCollection,
      navigate,
      renameCollection,
      setCollection,
      setCollectionId,
      setCollections,
      setEditMode,
      setIsNew,
      setScopeTick,
      toastShow,
    };
  };

describe("collection editing hook branches", () => {
  test("covers guarded early returns, focus setup and rename saving state", async () => {
    expect.hasAssertions();

    // Focus effect sees a missing DOM ref and returns safely.
    {
      const options = makeEditingOptions();
      options.setCollection(makeCollection({ id: 1, name: "Default" }));
      options.setCollectionId(1);
      options.setEditMode(true);
      options.setCollections([makeCollection({ id: 1, name: "Default" })]);
      const hook = renderHook(() => useCollectionEditing(options.base));
      await settle();
      expect(hook.result.isCollectionEditing).toBe(true);
      expect(hook.result.nameFieldRef.current).toBeNull();
      hook.cleanup();
    }

    // New-route dirty check with edit mode.
    {
      const options = makeEditingOptions();
      options.setIsNew(true);
      options.setEditMode(true);
      const hook = renderHook(() => useCollectionEditing(options.base));
      hook.result.changeName("Fresh");
      flushStagedWrites();
      await settle();
      expect(hook.result.canSaveCollectionEdit).toBe(true);
      hook.cleanup();
    }

    // Commit without a collection and save outside edit/new routes return early.
    {
      const options = makeEditingOptions();
      const hook = renderHook(() => useCollectionEditing(options.base));
      hook.result.changeName("   ");
      flushStagedWrites();
      hook.result.commitName();
      expect(hook.result.errorText).toBe("");
      hook.result.submitCollectionEdit(submitEvent());
      hook.result.submitNewCollection(submitEvent());
      await settle();
      expect(options.createCollection).not.toHaveBeenCalled();
      hook.cleanup();
    }

    // Delete and rename actions without a collection return early.
    {
      const options = makeEditingOptions();
      const hook = renderHook(() => useCollectionEditing(options.base));
      await hook.result.handleDeleteCollectionAction();
      expect(options.confirm).not.toHaveBeenCalled();
      hook.result.startCollectionRename();
      flushStagedWrites();
      hook.result.submitCollectionRename(submitEvent());
      await settle();
      expect(hook.result.renamingCollection).toBe(false);
      expect(options.renameCollection).not.toHaveBeenCalled();
      hook.cleanup();
    }

    // Cancel and submit while a rename request is still saving.
    {
      const options = makeEditingOptions();
      options.setCollection(makeCollection({ id: 1, name: "Default" }));
      options.setCollectionId(1);
      const pending = deferred<DomainTypes.Collection>();
      options.renameCollection.mockImplementationOnce(async () => {
        await Promise.resolve();
        return pending.promise;
      });
      const hook = renderHook(() => useCollectionEditing(options.base));
      hook.result.startCollectionRename();
      flushStagedWrites();
      hook.result.changeRenameDraft("Renamed");
      flushStagedWrites();
      hook.result.submitCollectionRename(submitEvent());
      await settle();
      expect(hook.result.savingCollectionRename).toBe(true);
      hook.result.cancelCollectionRename();
      hook.result.submitCollectionRename(submitEvent());
      expect(hook.result.renamingCollection).toBe(true);
      expect(options.renameCollection).toHaveBeenCalledTimes(1);
      pending.resolve(makeCollection({ id: 1, name: "Renamed" }));
      await settle();
      expect(hook.result.savingCollectionRename).toBe(false);
      expect(hook.result.renamingCollection).toBe(false);
      hook.cleanup();
    }

    // Same rename scope rerun keeps the rename form untouched.
    {
      const options = makeEditingOptions();
      options.setCollection(makeCollection({ id: 1, name: "Default" }));
      options.setCollectionId(1);
      const hook = renderHook(() => useCollectionEditing(options.base));
      hook.result.startCollectionRename();
      flushStagedWrites();
      expect(hook.result.renamingCollection).toBe(true);
      options.setScopeTick(1);
      await settle();
      expect(hook.result.renamingCollection).toBe(true);
      hook.cleanup();
    }
  });
});

describe("async resource branches", () => {
  test("clears to initial on undefined resolution, uses generic failure, and ignores stale rejections", async () => {
    expect.hasAssertions();

    {
      let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
      renderHook(() => {
        model = useAsyncResource(
          async () => undefined,
          () => [],
          {
            initial: ["initial"],
          },
        );
      });
      await settle();
      expect(model?.data).toStrictEqual(["initial"]);
      expect(model?.loading).toBe(false);
    }

    {
      const failure = deferred<string[]>();
      let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
      renderHook(() => {
        model = useAsyncResource(
          async () => failure.promise,
          () => [],
          {
            initial: [],
          },
        );
      });
      await settle();
      // eslint-disable-next-line unicorn/error-message -- Blank error exercises the generic fallback.
      failure.reject(new Error(""));
      await settle();
      expect(model?.error).toBe("Request failed.");
    }

    {
      const first = deferred<string[]>(),
        second = deferred<string[]>(),
        loads = [first, second],
        [index, setIndex] = createSignal(0);
      let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
      renderHook(() => {
        model = useAsyncResource(
          async () => loads[index()].promise,
          () => [index()],
          { initial: [] },
        );
      });
      await settle();
      setIndex(1);
      await settle();
      first.reject(new Error("stale"));
      await settle();
      expect(model?.error).toBe("");
      expect(model?.loading).toBe(true);
      second.resolve(["fresh"]);
      await settle();
      expect(model?.data).toStrictEqual(["fresh"]);
      expect(model?.loading).toBe(false);
    }
  });
});

describe("small library branches", () => {
  test("deletes a category through the API", async () => {
    expect.hasAssertions();
    const fetchMock = vi.fn(async () => ({
      json: async (): Promise<unknown> => ({
        category: { id: 5, name: "World" },
      }),
      ok: true,
      status: 200,
    }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await apiCategoriesModule.deleteCategory(5);
    expect(fetchMock).toHaveBeenCalledWith("/api/categories/5", {
      method: "DELETE",
    });
    expect(result).toStrictEqual({ category: { id: 5, name: "World" } });
  });

  test("detects slideshow contexts only for slideshow routes with context fields", () => {
    expect.hasAssertions();
    const empty = tableRouteModule.emptyTableRoute();
    expect(tableRouteModule.hasSlideshowContext(empty)).toBe(false);
    expect(
      tableRouteModule.hasSlideshowContext({ ...empty, kind: "create" }),
    ).toBe(false);
    expect(
      tableRouteModule.hasSlideshowContext({
        ...empty,
        kind: "slideshow",
        slideshowQuery: "rare",
      }),
    ).toBe(true);
  });

  test("returns empty sticky attributes for a non-sticky column without base classes", () => {
    expect.hasAssertions();
    const serial = tableColumnsModule.tableColumns.find(
      (column) => column.key === "serial",
    );
    if (!serial) {
      throw new Error("Missing serial column");
    }
    expect(
      tableCellsStickyModule.stickyCellAttributes(serial, "", {
        firstPinnedEndColumnKey: undefined,
        lastStickyColumnKey: undefined,
        stickyLeftByColumn: {},
      }),
    ).toStrictEqual({});
  });

  test("aborts a scrape fetch when the timeout buffer elapses", async () => {
    expect.hasAssertions();
    vi.useFakeTimers();
    let capturedSignal: AbortSignal | undefined,
      resolveFetch: ((value: unknown) => void) | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise((resolve) => {
        resolveFetch = resolve;
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const pending = apiScrapeModule.scrapePreview("https://example.com", {
      timeoutMs: 1000,
    });
    await Promise.resolve();
    expect(capturedSignal?.aborted).toBe(false);
    vi.advanceTimersByTime(6000);
    expect(capturedSignal?.aborted).toBe(true);
    resolveFetch?.({
      json: async (): Promise<unknown> => ({ images: [], scraped_data: {} }),
      ok: true,
      status: 200,
    });
    await expect(pending).resolves.toMatchObject({ images: [] });
  });

  test("clears a previous settle timer for overlapping paced moves", () => {
    expect.hasAssertions();
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const hook = renderHook(() =>
      usePacedMove({
        continuousWindowMs: 250,
        discreteSettleMs: 1000,
        intervalMs: 100,
        settleMs: 300,
      }),
    );
    const moves: number[] = [];
    hook.result.requestMove(() => {
      moves.push(1);
    });
    flushStagedWrites();
    hook.result.requestMove(() => {
      moves.push(2);
    });
    vi.advanceTimersByTime(100);
    flushStagedWrites();
    expect(moves).toStrictEqual([1, 2]);
    expect(hook.result.walking).toBe(true);
    hook.cleanup();
  });

  test("ignores image preview moves when the note has no preview items", () => {
    expect.hasAssertions();
    const hook = renderHook(() =>
      useNoteImages({ denomination: () => "One Leu" }),
    );
    hook.result.moveImagePreview(1);
    flushStagedWrites();
    expect(hook.result.imagePreviewKey).toBeUndefined();
    hook.result.loadNote(makeNote({ images: [] }));
    flushStagedWrites();
    hook.result.moveImagePreview(-1);
    flushStagedWrites();
    expect(hook.result.imagePreviewKey).toBeUndefined();
    hook.cleanup();
  });

  test("returns no jump target when a slideshow notes slot is missing", () => {
    expect.hasAssertions();
    const sparseNotes = Array.from({
      length: 1,
    }) as unknown as readonly DomainTypes.Note[];
    expect(
      tableSlideshowPreviewModule.resolveJumpPreview({
        currentRoute: {
          ...tableRouteModule.emptyTableRoute(),
          kind: "slideshow",
          noteId: 1,
          previewKind: "front",
        },
        position: 1,
        slideshowNotes: sparseNotes,
      }),
    ).toBeUndefined();
  });
});
