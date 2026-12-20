import { useEffect, useRef, useState } from "react";
import type { DependencyList } from "react";
import { errorDetail } from "./errors";
import { useDependencyVersion } from "./useDependencyVersion";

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

export interface AsyncResource<T> {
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
export const useAsyncResource = function useAsyncResource<T>(
  load: () => Promise<T> | undefined,
  deps: DependencyList,
  options: UseAsyncResourceOptions<T>,
): AsyncResource<T> {
  const { initial, ready = true } = options,
    [data, setData] = useState<T>(initial),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [reloadToken, setReloadToken] = useState(0),
    dependencyVersion = useDependencyVersion(deps),
    latest = useRef({ ...options, load });
  useEffect(() => {
    latest.current = { ...options, load };
  });

  useEffect(() => {
    if (!ready) {
      return;
    }

    const runtime = latest.current,
      request = runtime.load();

    if (request == undefined) {
      setData(runtime.initial);
      setError("");
      setLoading(false);
      return;
    }

    let active = true;
    runtime.onStart?.();
    setLoading(true);
    setError("");

    request
      .then((next) => {
        if (active) {
          setData(next);
        }
      })
      .catch((error_) => {
        if (!active) {
          return;
        }

        if (runtime.clearOnError) {
          setData(runtime.initial);
        }

        let value;
        if (runtime.suppressError?.(error_)) {
          value = "";
        } else {
          value =
            errorDetail(error_) || runtime.errorFallback || "Request failed.";
        }
        setError(value);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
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
