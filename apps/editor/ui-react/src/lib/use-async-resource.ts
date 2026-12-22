import {
  type DependencyList,
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import errorsModule from "./errors";
import useDependencyVersion from "./use-dependency-version";

interface UseAsyncResourceOptions<T> {
  // The value the resource holds before its first load and after a reset.
  initial: T;
  // False leaves the resource exactly as it was: no request runs while the
  // Caller is not ready (its collection list is still loading).
  ready?: boolean;
  // The message when the error has none of its own.
  errorFallback?: string;
  onStart?: () => void;
  // Map a failure to a message, or leave it to the error's own message and
  // `errorFallback`. Returning true suppresses it entirely: a shell-owned
  // Connection failure must not be painted by this screen too.
  suppressError?: (error: unknown) => boolean;
  // A failed request that leaves nothing to show, such as the Compare tray,
  // Drops back to `initial` instead of keeping the previous list.
  clearOnError?: boolean;
}

interface AsyncResource<T> {
  data: T;
  error: string;
  loading: boolean;
  reload: () => void;
  // Bumped on every reload, for callers that reset local state alongside it.
  reloadToken: number;
}

// The fetch/loading/error/cancel shape the screens repeat: start clean, cancel
// The in-flight request when the dependencies change, and let the last reply
// Win. A loader that returns undefined says there is nothing to fetch at all, so
// The resource clears instead of asking an empty collection list for notes.
interface ResourceRuntime<T> extends UseAsyncResourceOptions<T> {
  load: () => Promise<T> | undefined;
}

interface ResourceState<T> {
  setData: Dispatch<SetStateAction<T>>;
  setError: Dispatch<SetStateAction<string>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
}

const { errorDetail } = errorsModule,
  resourceFailureMessage = function resourceFailureMessage<T>(
    error_: unknown,
    runtime: ResourceRuntime<T>,
  ): string {
    if (runtime.suppressError?.(error_)) {
      return "";
    }

    return errorDetail(error_) || runtime.errorFallback || "Request failed.";
  },
  handleResourceFailure = function handleResourceFailure<T>(
    error_: unknown,
    runtime: ResourceRuntime<T>,
    state: ResourceState<T>,
  ): void {
    if (runtime.clearOnError) {
      state.setData(runtime.initial);
    }

    state.setError(resourceFailureMessage(error_, runtime));
  },
  watchResourceRequest = function watchResourceRequest<T>(
    request: Promise<T>,
    runtime: ResourceRuntime<T>,
    state: ResourceState<T>,
  ): () => void {
    let isActive = true;

    const applyData = function applyData(next: T): void {
        if (isActive) {
          state.setData(next);
        }
      },
      watchRequest = async function watchRequest(): Promise<void> {
        try {
          applyData(await request);
        } catch (error_) {
          if (!isActive) {
            return;
          }

          handleResourceFailure(error_, runtime, state);
        } finally {
          if (isActive) {
            state.setLoading(false);
          }
        }
      };

    void watchRequest();

    return () => {
      isActive = false;
    };
  },
  startResourceRequest = function startResourceRequest<T>(
    runtime: ResourceRuntime<T>,
    state: ResourceState<T>,
  ): (() => void) | undefined {
    const request = runtime.load();

    if (request == undefined) {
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
  useAsyncResource = function useAsyncResource<T>(
    load: () => Promise<T> | undefined,
    dependencies: DependencyList,
    options: UseAsyncResourceOptions<T>,
  ): AsyncResource<T> {
    const { initial, ready = true } = options,
      [data, setData] = useState<T>(initial),
      [error, setError] = useState(""),
      [loading, setLoading] = useState(true),
      [reloadToken, setReloadToken] = useState(0),
      dependencyVersion = useDependencyVersion(dependencies),
      latest = useRef({ ...options, load });
    useEffect(() => {
      latest.current = { ...options, load };
    });

    useEffect(() => {
      if (!ready) {
        return;
      }

      return startResourceRequest(latest.current, {
        setData,
        setError,
        setLoading,
      });
      // The caller names the values its request depends on; the options ref
      // Keeps the callbacks out of the re-run decision.
    }, [dependencyVersion, ready, reloadToken]);

    return {
      data,
      error,
      loading,
      reload: () => setReloadToken((current) => current + 1),
      reloadToken,
    };
  };

export default useAsyncResource;
