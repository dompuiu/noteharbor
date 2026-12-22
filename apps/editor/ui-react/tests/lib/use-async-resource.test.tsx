import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import useAsyncResource from "../../src/lib/use-async-resource";

const deferred = function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resource, rej) => {
    resolve = resource;
    reject = rej;
  });
  return { promise, reject, resolve };
};

describe("useAsyncResource", () => {
  test("loads, reports done, and holds the data", async () => {
    expect.hasAssertions();

    const request = deferred<string[]>(),
      { result } = renderHook(() =>
        useAsyncResource(() => request.promise, [], { initial: [] }),
      );

    expect(result.current.loading).toBe(true);

    await act(async () => {
      request.resolve(["a"]);
    });

    expect(result.current.data).toStrictEqual(["a"]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe("");
  });

  test("shows the error's own message and falls back when it has none", async () => {
    expect.hasAssertions();

    const withMessage = deferred<string[]>(),
      plain = renderHook(() =>
        useAsyncResource(() => withMessage.promise, [], { initial: [] }),
      );

    await act(async () => {
      // A store throws a plain object, not an Error.
      withMessage.reject({ message: "plain failure" });
    });

    expect(plain.result.current.error).toBe("plain failure");

    {
      const withoutMessage = deferred<string[]>(),
        unnamed = renderHook(() => {
          const returnValue = useAsyncResource(
            () => withoutMessage.promise,
            [],
            {
              errorFallback: "Could not load.",
              initial: [],
            },
          );
          return returnValue;
        });

      await act(async () => {
        // eslint-disable-next-line unicorn/error-message -- empty message exercises fallback
        withoutMessage.reject(new Error(""));
      });

      expect(unnamed.result.current.error).toBe("Could not load.");
      expect(unnamed.result.current.data).toStrictEqual([]);
      expect(unnamed.result.current.loading).toBe(false);
    }
  });

  test("can suppress a failure the shell owns", async () => {
    expect.hasAssertions();

    const request = deferred<string[]>(),
      { result } = renderHook(() => {
        const returnValue = useAsyncResource(() => request.promise, [], {
          initial: [],
          suppressError: () => true,
        });
        return returnValue;
      });

    await act(async () => {
      request.reject(new Error("connection down"));
    });

    expect(result.current.error).toBe("");
    expect(result.current.loading).toBe(false);
  });

  test("runs onStart before the request and only for a real request", async () => {
    expect.hasAssertions();

    const onStart = vi.fn(),
      { rerender } = renderHook(
        ({ ready }) => {
          const returnValue = useAsyncResource(
            () => Promise.resolve(["loaded"]),
            [],
            {
              initial: [],
              onStart,
              ready,
            },
          );
          return returnValue;
        },
        { initialProps: { ready: false } },
      );

    expect(onStart).not.toHaveBeenCalled();

    rerender({ ready: true });

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  test("keeps the old data on failure unless clearOnError is set", async () => {
    expect.hasAssertions();

    const load = vi
        .fn()
        .mockResolvedValueOnce(["kept"])
        .mockRejectedValueOnce(new Error("boom")),
      { result } = renderHook(() =>
        useAsyncResource(load, [], { initial: [] }),
      );

    await waitFor(() => expect(result.current.data).toStrictEqual(["kept"]));

    act(() => {
      result.current.reload();
    });

    await waitFor(() => expect(result.current.error).toBe("boom"));

    expect(result.current.data).toStrictEqual(["kept"]);
  });

  test("clears the old data on failure when clearOnError is set", async () => {
    expect.hasAssertions();

    const load = vi
        .fn()
        .mockResolvedValueOnce(["kept"])
        .mockRejectedValueOnce(new Error("boom")),
      { result } = renderHook(() =>
        useAsyncResource(load, [], { clearOnError: true, initial: [] }),
      );

    await waitFor(() => expect(result.current.data).toStrictEqual(["kept"]));

    act(() => {
      result.current.reload();
    });

    await waitFor(() => expect(result.current.data).toStrictEqual([]));
  });

  test("reload runs the request again and bumps the token", async () => {
    expect.hasAssertions();

    const load = vi.fn(() => Promise.resolve("done")),
      { result } = renderHook(() =>
        useAsyncResource(load, [], { initial: "" }),
      );

    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.reload();
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(load).toHaveBeenCalledTimes(2);
    expect(result.current.reloadToken).toBeGreaterThan(0);
  });

  test("an undefined request clears the resource and stops loading", async () => {
    expect.hasAssertions();

    const load = vi.fn((): undefined => {}),
      { result } = renderHook(() =>
        useAsyncResource<string[]>(load, [], { initial: [] }),
      );

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(load).toHaveBeenCalledTimes(1);
    expect(result.current.data).toStrictEqual([]);
  });

  test("a resource that is not ready keeps its state and asks for nothing", () => {
    expect.hasAssertions();

    const load = vi.fn(() => Promise.resolve(["ignored"])),
      { result } = renderHook(() =>
        useAsyncResource(load, [], { initial: [], ready: false }),
      );

    expect(load).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toStrictEqual([]);
  });

  test("a dependency change cancels the reply that is still in flight", async () => {
    expect.hasAssertions();

    const first = deferred<string[]>(),
      second = deferred<string[]>(),
      loads = [first, second],
      { result, rerender } = renderHook(
        ({ id }) =>
          useAsyncResource(() => loads[id - 1].promise, [id], { initial: [] }),
        { initialProps: { id: 1 } },
      );

    rerender({ id: 2 });

    await act(async () => {
      second.resolve(["new"]);
    });

    await act(async () => {
      first.resolve(["old"]);
    });

    expect(result.current.data).toStrictEqual(["new"]);
  });
});
