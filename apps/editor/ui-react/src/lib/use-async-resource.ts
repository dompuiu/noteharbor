import {
  type DependencyList,
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import errorsModule from "./errors";
import useDependencyVersion from "./use-dependency-version";

interface UseAsyncResourceOptions<T> {
  // The value the resource holds before its first load and after a reset.
  readonly initial: T;
  // False leaves the resource exactly as it was: no request runs while the
  // Caller is not ready (its collection list is still loading).
  readonly ready?: boolean;
  // The message when the error has none of its own.
  readonly errorFallback?: string;
  readonly onStart?: () => void;
  // Map a failure to a message, or leave it to the error's own message and
  // `errorFallback`. Returning true suppresses it entirely: a shell-owned
  // Connection failure must not be painted by this screen too.
  readonly suppressError?: (error: unknown) => boolean;
  // A failed request that leaves nothing to show, such as the Compare tray,
  // Drops back to `initial` instead of keeping the previous list.
  readonly clearOnError?: boolean;
}

interface AsyncResource<T> {
  readonly data: T;
  readonly error: string;
  readonly loading: boolean;
  readonly reload: () => void;
  // Bumped on every reload, for callers that reset local state alongside it.
  readonly reloadToken: number;
}

// The fetch/loading/error/cancel shape the screens repeat: start clean, cancel
// The in-flight request when the dependencies change, and let the last reply
// Win. A loader that returns undefined says there is nothing to fetch at all, so
// The resource clears instead of asking an empty collection list for notes.
interface ResourceRuntime<T> extends UseAsyncResourceOptions<T> {
  readonly load: () => Promise<T | undefined> | undefined;
}

interface ResourceStateController<T> {
  readonly data: T;
  readonly error: string;
  readonly loading: boolean;
  readonly reloadToken: number;
  readonly setData: Dispatch<SetStateAction<T>>;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setReloadToken: Dispatch<SetStateAction<number>>;
}

interface ResourceRequestEffectOptions {
  readonly dependencyVersion: number;
  readonly ready: boolean;
  readonly reloadToken: number;
}

interface ResourceWatchOptions<T> {
  readonly activeReference: LockedReferenceObject<boolean>;
  readonly request: Readonly<Promise<T | undefined>>;
  readonly runtime: ResourceRuntime<T>;
  readonly state: ResourceState<T>;
}

interface ResourceState<T> {
  readonly setData: Dispatch<SetStateAction<T>>;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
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
  handleResourceFailure = function handleResourceFailure<T>(
    error_: unknown,
    runtime: ResourceRuntime<T>,
    state: ResourceState<T>,
  ): void {
    if (runtime.clearOnError === true) {
      state.setData(runtime.initial);
    }

    state.setError(resourceFailureMessage(error_, runtime));
  },
  applyResourceData = function applyResourceData<T>(
    next: T | undefined,
    options: ResourceWatchOptions<T>,
  ): void {
    if (!options.activeReference.current) {
      return;
    }
    if (next === undefined) {
      options.state.setData(options.runtime.initial);
    } else {
      options.state.setData(next);
    }
  },
  watchResourceRequestAsync = async function watchResourceRequestAsync<T>(
    options: ResourceWatchOptions<T>,
  ): Promise<void> {
    try {
      applyResourceData(await options.request, options);
    } catch (error_) {
      if (!options.activeReference.current) {
        return;
      }
      handleResourceFailure(error_, options.runtime, options.state);
    } finally {
      if (options.activeReference.current) {
        options.state.setLoading(false);
      }
    }
  },
  watchResourceRequest = function watchResourceRequest<T>(
    request: Readonly<Promise<T | undefined>>,
    runtime: ResourceRuntime<T>,
    state: ResourceState<T>,
  ): () => void {
    const activeReference: LockedReferenceObject<boolean> = { current: true },
      options: ResourceWatchOptions<T> = {
        activeReference,
        request,
        runtime,
        state,
      };

    void watchResourceRequestAsync(options);
    return (): void => {
      Reflect.set(activeReference, "current", false);
    };
  },
  startResourceRequest = function startResourceRequest<T>(
    runtime: ResourceRuntime<T>,
    state: ResourceState<T>,
  ): (() => void) | undefined {
    const request = runtime.load();

    if (request === undefined) {
      state.setData(runtime.initial);
      state.setError("");
      state.setLoading(false);
      return undefined;
    }

    runtime.onStart?.();
    state.setLoading(true);
    state.setError("");
    return watchResourceRequest(request, runtime, state);
  },
  useResourceState = function useResourceState<T>(
    initial: T,
  ): ResourceStateController<T> {
    const [data, setData] = useState<T>(initial),
      [error, setError] = useState(""),
      [loading, setLoading] = useState(true),
      [reloadToken, setReloadToken] = useState(0);

    return {
      data,
      error,
      loading,
      reloadToken,
      setData,
      setError,
      setLoading,
      setReloadToken,
    };
  },
  useLatestResourceRuntime = function useLatestResourceRuntime<T>(
    load: () => Promise<T | undefined> | undefined,
    options: UseAsyncResourceOptions<T>,
  ): LockedReferenceObject<ResourceRuntime<T>> {
    const latest = useRef({ ...options, load });

    useEffect(() => {
      latest.current = { ...options, load };
    });
    return latest;
  },
  useResourceRequestEffect = function useResourceRequestEffect<T>(
    state: ResourceStateController<T>,
    latest: LockedReferenceObject<ResourceRuntime<T>>,
    options: ResourceRequestEffectOptions,
  ): void {
    const { dependencyVersion, ready, reloadToken } = options,
      startRequest = useEffectEvent((): (() => void) | undefined => {
        if (!ready) {
          return undefined;
        }
        return startResourceRequest(latest.current, {
          setData: state.setData,
          setError: state.setError,
          setLoading: state.setLoading,
        });
      });

    useEffect(() => startRequest(), [dependencyVersion, ready, reloadToken]);
  },
  resourceResult = function resourceResult<T>(
    state: ResourceStateController<T>,
  ): AsyncResource<T> {
    return {
      data: state.data,
      error: state.error,
      loading: state.loading,
      reload: (): void => {
        state.setReloadToken((current): number => current + 1);
      },
      reloadToken: state.reloadToken,
    };
  },
  useAsyncResource = function useAsyncResource<T>(
    load: () => Promise<T | undefined> | undefined,
    dependencies: DependencyList,
    options: UseAsyncResourceOptions<T>,
  ): AsyncResource<T> {
    const { initial, ready = true } = options,
      state = useResourceState(initial),
      dependencyVersion = useDependencyVersion(dependencies),
      latest = useLatestResourceRuntime(load, options);

    useResourceRequestEffect(state, latest, {
      dependencyVersion,
      ready,
      reloadToken: state.reloadToken,
    });
    return resourceResult(state);
  };

export default useAsyncResource;
