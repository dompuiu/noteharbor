/* oxlint-disable eslint/max-lines-per-function, vitest/max-expects -- Reactive primitive cases assert multiple snapshots and states together. */
import { describe, expect, test, vi } from "vitest";
import { createSignal } from "solid-js";
import reactiveModule from "../src/lib/reactive";
import { renderHook } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";

const {
    createDeferredValue,
    createDomId,
    createDragStore,
    createExternalStore,
    createLatestEffect,
    createPageFocusController,
    createReducerStore,
  } = reactiveModule,
  { resolveStagedWrites } = solidHarness,
  STORE_START = "one",
  STORE_NEXT = "two",
  REDUCED_TOTAL = 3,
  applyIncrement = function applyIncrement(
    state: number,
    action: number,
  ): number {
    return state + action;
  },
  createExternalSource = function createExternalSource(): {
    emit: (next: string) => void;
    isSubscribed: () => boolean;
    store: {
      getSnapshot: () => string;
      subscribe: (listener: () => void) => () => void;
    };
  } {
    const state: {
      listener: (() => void) | undefined;
      snapshot: string;
    } = { listener: undefined, snapshot: STORE_START };
    return {
      emit: function emit(next: string): void {
        state.snapshot = next;
        state.listener?.();
      },
      isSubscribed: function isSubscribed(): boolean {
        return state.listener !== undefined;
      },
      store: {
        getSnapshot: function getSnapshot(): string {
          return state.snapshot;
        },
        subscribe: function subscribe(onChange: () => void): () => void {
          state.listener = onChange;
          return (): void => {
            state.listener = undefined;
          };
        },
      },
    };
  },
  runExternalStore = async function runExternalStore(): Promise<void> {
    const source = createExternalSource(),
      hook = renderHook(() => createExternalStore(source.store));
    await resolveStagedWrites();

    expect(hook.result()).toBe(STORE_START);
    expect(source.isSubscribed()).toBe(true);

    source.emit(STORE_NEXT);
    await resolveStagedWrites();

    expect(hook.result()).toBe(STORE_NEXT);

    hook.cleanup();

    expect(source.isSubscribed()).toBe(false);
  },
  runReducerStore = async function runReducerStore(): Promise<void> {
    const hook = renderHook(() => createReducerStore(applyIncrement, 1));

    expect(hook.result.state()).toBe(1);

    hook.result.dispatch(2);
    await resolveStagedWrites();

    expect(hook.result.state()).toBe(REDUCED_TOTAL);
  },
  runDeferred = async function runDeferred(): Promise<void> {
    const hook = renderHook(() => {
      const [source, setSource] = createSignal(1),
        deferred = createDeferredValue(source);
      return { deferred, setSource };
    });

    expect(hook.result.deferred()).toBe(1);

    hook.result.setSource(2);
    await resolveStagedWrites();

    expect(hook.result.deferred()).toBe(2);
  },
  runDomIds = function runDomIds(): void {
    const defaultId = createDomId(),
      customId = createDomId("row"),
      otherId = createDomId("row");

    expect(defaultId.startsWith("nh-")).toBe(true);
    expect(customId.startsWith("row-")).toBe(true);
    expect(customId).not.toBe(otherId);
  },
  runLatestEffect = async function runLatestEffect(): Promise<void> {
    const seen: number[] = [],
      hook = renderHook(() => {
        const [source, setSource] = createSignal(1);
        createLatestEffect(source, (value: number) => {
          seen.push(value);
        });
        return setSource;
      });
    await resolveStagedWrites();

    expect(seen).toStrictEqual([1]);

    hook.result(2);
    await resolveStagedWrites();

    expect(seen).toStrictEqual([1, 2]);
  },
  expectDragStoreNotifies = function expectDragStoreNotifies(
    store: {
      readonly getSnapshot: () => { readonly id: number } | undefined;
    },
    seen: readonly (number | undefined)[],
  ): void {
    expect(store.getSnapshot()).toStrictEqual({ id: 1 });
    expect(seen).toStrictEqual([1, 1]);
  },
  runDragStore = async function runDragStore(): Promise<void> {
    const store = createDragStore<{ readonly id: number }>(),
      seen: (number | undefined)[] = [],
      unsubscribe = store.subscribe(() => {
        seen.push(store.getSnapshot()?.id);
      });

    expect(store.getSnapshot()).toBeUndefined();

    store.setSnapshot(undefined);
    store.setSnapshot({ id: 1 });
    store.setSnapshot({ id: 1 });
    await resolveStagedWrites();

    expectDragStoreNotifies(store, seen);

    unsubscribe();
    store.setSnapshot(undefined);

    expect(store.getSnapshot()).toBeUndefined();
  },
  runFocusController = function runFocusController(): void {
    const controller = createPageFocusController(),
      button = document.createElement("button"),
      focusSpy = vi.spyOn(button, "focus");

    controller.focus();

    expect(focusSpy).not.toHaveBeenCalled();

    controller.setAnchor(button);
    controller.focus();

    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });

    // eslint-disable-next-line unicorn/no-null -- Clears the mounted anchor.
    controller.setAnchor(null);
    controller.focus();

    expect(focusSpy).toHaveBeenCalledTimes(1);
  };

describe("solid reactive primitives", () => {
  test("external store seeds from its snapshot and follows updates", async () => {
    expect.hasAssertions();

    await runExternalStore();
  });

  test("reducer store dispatches into its store-backed state", async () => {
    expect.hasAssertions();

    await runReducerStore();
  });

  test("deferred value follows its source after settling", async () => {
    expect.hasAssertions();

    await runDeferred();
  });

  test("dom ids are unique and honor prefixes", () => {
    expect.hasAssertions();

    runDomIds();
  });

  test("latest effect sees the initial and later source values", async () => {
    expect.hasAssertions();

    await runLatestEffect();
  });

  test("drag store notifies subscribers and dedupes snapshots", async () => {
    expect.hasAssertions();

    await runDragStore();
  });

  test("page focus controller focuses a mounted anchor only", () => {
    expect.hasAssertions();

    runFocusController();
  });
});
