/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/prefer-destructuring, typescript/explicit-function-return-type, typescript/no-invalid-void-type, typescript/no-meaningless-void-operator, typescript/no-unnecessary-condition, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name, unicorn-js/no-declarations-before-early-exit, unicorn-js/try-complexity -- Async resource controller owns request lifecycle and error shaping; closure cancellation flags are read across awaits. */
import { createEffect, createSignal } from "solid-js";
import errorsModule from "./errors";

interface UseAsyncResourceOptions<T> {
  readonly clearOnError?: boolean;
  readonly errorFallback?: string;
  readonly initial: T;
  readonly onStart?: () => void;
  readonly ready?: boolean | (() => boolean);
  readonly suppressError?: (error: unknown) => boolean;
}

interface AsyncResource<T> {
  readonly data: T;
  readonly error: string;
  readonly loading: boolean;
  readonly reload: () => void;
  readonly reloadToken: number;
}

interface ResourceStart<T> {
  readonly request: Promise<T | undefined> | undefined;
  readonly token: number;
}

interface ResourceRuntime<T> extends UseAsyncResourceOptions<T> {
  readonly load: () => Promise<T | undefined> | undefined;
}

const { errorDetail } = errorsModule,
  resourceFailureMessage = function resourceFailureMessage<T>(
    error_: unknown,
    runtime: ResourceRuntime<T>,
  ): string {
    if (runtime.suppressError?.(error_) === true) {
      return "";
    }
    const detail = errorDetail(error_);
    if (detail !== "") {
      return detail;
    }
    if (runtime.errorFallback !== undefined && runtime.errorFallback !== "") {
      return runtime.errorFallback;
    }
    return "Request failed.";
  },
  resolveReady = function resolveReady<T>(
    options: Readonly<UseAsyncResourceOptions<T>>,
  ): boolean {
    if (typeof options.ready === "function") {
      return options.ready();
    }
    if (options.ready === undefined) {
      return true;
    }
    return options.ready;
  },
  applyResourceData = function applyResourceData<T>(
    next: T | undefined,
    initial: T,
    setData: (value: T) => void,
  ): void {
    if (next === undefined) {
      setData(initial);
      return;
    }
    setData(next);
  },
  useAsyncResource = function useAsyncResource<T>(
    load: () => Promise<T | undefined> | undefined,
    dependencies: () => readonly unknown[],
    options: Readonly<UseAsyncResourceOptions<T>>,
  ): AsyncResource<T> {
    const initial = options.initial,
      [data, setDataSignal] = createSignal<T>(() => initial),
      setData = function setData(value: T): void {
        setDataSignal(() => value);
      },
      [error, setError] = createSignal(""),
      [loading, setLoading] = createSignal(true),
      [reloadToken, setReloadToken] = createSignal(0),
      reload = function reload(): void {
        setReloadToken((current) => current + 1);
      },
      runtime = (): ResourceRuntime<T> => ({
        ...options,
        load,
      });
    createEffect(
      (): ResourceStart<T> | undefined => {
        const dependencyValues = dependencies();
        void dependencyValues;
        const token = reloadToken();
        if (!resolveReady(options)) {
          return undefined;
        }
        const request = load();
        return { request, token };
      },
      (started: ResourceStart<T> | undefined): (() => void) | void => {
        if (started === undefined) {
          return;
        }
        const { request, token } = started,
          currentRuntime = runtime();
        if (request === undefined) {
          setData(initial);
          setError("");
          setLoading(false);
          return;
        }
        options.onStart?.();
        setLoading(true);
        setError("");
        let isActive = true;
        void (async () => {
          try {
            const next = await request;
            if (!isActive || token !== reloadToken()) {
              return;
            }
            applyResourceData(next, initial, setData);
          } catch (error_: unknown) {
            if (!isActive || token !== reloadToken()) {
              return;
            }
            if (currentRuntime.clearOnError === true) {
              setData(initial);
            }
            setError(resourceFailureMessage(error_, currentRuntime));
          } finally {
            if (isActive && token === reloadToken()) {
              setLoading(false);
            }
          }
        })();
        return (): void => {
          isActive = false;
        };
      },
    );
    return {
      get data(): T {
        return data();
      },
      get error(): string {
        return error();
      },
      get loading(): boolean {
        return loading();
      },
      reload,
      get reloadToken(): number {
        return reloadToken();
      },
    };
  };

export default useAsyncResource;
