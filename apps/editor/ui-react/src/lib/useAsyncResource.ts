import { useEffect, useRef, useState } from "react";
import type { DependencyList } from "react";
import { errorDetail } from "./errors";
import { useDependencyVersion } from "./useDependencyVersion";

interface UseAsyncResourceOptions<T> {
  // The value the resource holds before its first load and after a reset.
  initial: T;
  // False leaves the resource exactly as it was: no request runs while the
  // caller is not ready (its collection list is still loading).
  ready?: boolean;
  // The message when the error has none of its own.
  errorFallback?: string;
  onStart?: () => void;
  // Map a failure to a message, or leave it to the error's own message and
  // `errorFallback`. Returning true suppresses it entirely: a shell-owned
  // connection failure must not be painted by this screen too.
  suppressError?: (error: unknown) => boolean;
  // A failed request that leaves nothing to show, such as the Compare tray,
  // drops back to `initial` instead of keeping the previous list.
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
// the in-flight request when the dependencies change, and let the last reply
// win. A loader that returns null says there is nothing to fetch at all, so
// the resource clears instead of asking an empty collection list for notes.
export function useAsyncResource<T>(
  load: () => Promise<T> | null,
  deps: DependencyList,
  options: UseAsyncResourceOptions<T>,
): AsyncResource<T> {
  const { initial, ready = true } = options;
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const dependencyVersion = useDependencyVersion(deps);
  const latest = useRef({ ...options, load });
  useEffect(() => {
    latest.current = { ...options, load };
  });

  useEffect(() => {
    if (!ready) {
      return undefined;
    }

    const runtime = latest.current;
    const request = runtime.load();

    if (request == null) {
      setData(runtime.initial);
      setError("");
      setLoading(false);
      return undefined;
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
      .catch((failure) => {
        if (!active) {
          return;
        }

        if (runtime.clearOnError) {
          setData(runtime.initial);
        }

        setError(
          runtime.suppressError?.(failure)
            ? ""
            : errorDetail(failure) ||
                runtime.errorFallback ||
                "Request failed.",
        );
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
    // keeps the callbacks out of the re-run decision.
  }, [dependencyVersion, ready, reloadToken]);

  return {
    data,
    error,
    loading,
    reload: () => setReloadToken((current) => current + 1),
    reloadToken,
  };
}
