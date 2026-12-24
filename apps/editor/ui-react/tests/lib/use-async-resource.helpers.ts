import { act, renderHook, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import useAsyncResource from "../../src/lib/use-async-resource";

interface Deferred<T> {
  readonly promise: Readonly<Promise<T>>;
  readonly reject: (reason: unknown) => void;
  readonly resolve: (value: T) => void;
}

interface ResourceState<T> {
  readonly current: {
    readonly data: T;
    readonly error: string;
    readonly loading: boolean;
    readonly reload: () => void;
    readonly reloadToken: number;
  };
}

interface PromiseHookOptions<T> {
  readonly clearOnError?: boolean;
  readonly errorFallback?: string;
  readonly initial: T;
  readonly onStart?: () => void;
  readonly ready?: boolean;
  readonly suppressError?: (error: unknown) => boolean;
}

const noop = function noop(): void {},
  deferred = function deferred<T>(): Deferred<T> {
    let resolve: (value: T) => void = noop,
      reject: (reason: unknown) => void = noop;
    const promise = new Promise<T>((resource, rej) => {
      resolve = resource;
      reject = rej;
    });
    return { promise, reject, resolve };
  },
  reloadResource = function reloadResource(result: {
    readonly current: { readonly reload: () => void };
  }): void {
    act(() => {
      result.current.reload();
    });
  },
  waitForResourceData = async function waitForResourceData<T>(
    result: { readonly current: { readonly data: T } },
    expected: T,
  ): Promise<void> {
    await waitFor(() => {
      expect(result.current.data).toStrictEqual(expected);
    });
  },
  waitForResourceError = async function waitForResourceError(
    result: { readonly current: { readonly error: string } },
    expectedError: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(result.current.error).toBe(expectedError);
    });
  },
  waitForLoadingFinished = async function waitForLoadingFinished(result: {
    readonly current: { readonly loading: boolean };
  }): Promise<void> {
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
  },
  settleRejected = async function settleRejected<T>(
    request: Deferred<T>,
    reason: unknown,
  ): Promise<void> {
    await act(async () => {
      request.reject(reason);
      await Promise.resolve();
    });
  },
  settleResolved = async function settleResolved<T>(
    request: Deferred<T>,
    value: T,
  ): Promise<void> {
    await act(async () => {
      request.resolve(value);
      await Promise.resolve();
    });
  },
  loadLoadedResource = async function loadLoadedResource(): Promise<string[]> {
    await Promise.resolve();
    return ["loaded"];
  },
  renderOnStartHook = function renderOnStartHook(onStart: () => void): {
    readonly rerender: (properties: { readonly ready: boolean }) => void;
  } {
    const initialProperties: { readonly ready: boolean } = { ready: false };
    return renderHook(
      ({ ready }: { readonly ready: boolean }) => {
        const returnValue = useAsyncResource(loadLoadedResource, [], {
          initial: [],
          onStart,
          ready,
        });
        return returnValue;
      },
      { initialProps: initialProperties },
    );
  },
  renderInFlightHook = function renderInFlightHook(
    loads: readonly Deferred<string[]>[],
  ): {
    readonly rerender: (properties: { readonly id: number }) => void;
    readonly result: ResourceState<string[]>;
  } {
    return renderHook(
      ({ id }: { readonly id: number }) => {
        const returnValue = useAsyncResource(
          async () => loads[id - 1].promise,
          [id],
          { initial: [] },
        );
        return returnValue;
      },
      { initialProps: { id: 1 } },
    );
  },
  renderPromiseHook = function renderPromiseHook<T>(
    request: Deferred<T>,
    options: PromiseHookOptions<T>,
  ): { readonly result: ResourceState<T> } {
    return renderHook(() => {
      const returnValue = useAsyncResource(
        async () => request.promise,
        [],
        options,
      );
      return returnValue;
    });
  },
  renderResourceHook = function renderResourceHook<T>(
    load: () => Promise<T | undefined> | undefined,
    options: PromiseHookOptions<T>,
  ): { readonly result: ResourceState<T> } {
    return renderHook(() => {
      const returnValue = useAsyncResource(load, [], options);
      return returnValue;
    });
  },
  asyncResourceHelpersModule = {
    deferred,
    reloadResource,
    renderInFlightHook,
    renderOnStartHook,
    renderPromiseHook,
    renderResourceHook,
    settleRejected,
    settleResolved,
    waitForLoadingFinished,
    waitForResourceData,
    waitForResourceError,
  };

export default asyncResourceHelpersModule;
