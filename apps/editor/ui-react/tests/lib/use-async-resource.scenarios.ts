import { expect, vi } from "vitest";
import asyncResourceHelpersModule from "./use-async-resource.helpers";

const {
    deferred,
    renderInFlightHook,
    renderOnStartHook,
    renderPromiseHook,
    renderResourceHook,
    reloadResource,
    settleRejected,
    settleResolved,
    waitForLoadingFinished,
    waitForResourceData,
    waitForResourceError,
  } = asyncResourceHelpersModule,
  expectUnnamedErrorFallback =
    async function expectUnnamedErrorFallback(): Promise<void> {
      const withoutMessage = deferred<string[]>(),
        unnamed = renderPromiseHook(withoutMessage, {
          errorFallback: "Could not load.",
          initial: [],
        }),
        unnamedError = new Error("empty");
      unnamedError.message = "";
      await settleRejected(withoutMessage, unnamedError);

      expect(unnamed.result.current.error).toBe("Could not load.");
      expect(unnamed.result.current.data).toStrictEqual([]);
      expect(unnamed.result.current.loading).toBe(false);
    },
  runLoadScenario = async function runLoadScenario(): Promise<void> {
    const request = deferred<string[]>(),
      { result } = renderPromiseHook(request, { initial: [] });

    expect(result.current.loading).toBe(true);

    await settleResolved(request, ["a"]);

    expect(result.current.data).toStrictEqual(["a"]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe("");
  },
  runErrorMessageScenario =
    async function runErrorMessageScenario(): Promise<void> {
      const withMessage = deferred<string[]>(),
        plain = renderPromiseHook(withMessage, { initial: [] });

      // A store throws a plain object, not an Error.
      await settleRejected(withMessage, { message: "plain failure" });

      expect(plain.result.current.error).toBe("plain failure");

      await expectUnnamedErrorFallback();
    },
  runSuppressedErrorScenario =
    async function runSuppressedErrorScenario(): Promise<void> {
      const request = deferred<string[]>(),
        { result } = renderPromiseHook(request, {
          initial: [],
          suppressError: () => true,
        });

      await settleRejected(request, new Error("connection down"));

      expect(result.current.error).toBe("");
      expect(result.current.loading).toBe(false);
    },
  runOnStartScenario = async function runOnStartScenario(): Promise<void> {
    const onStart = vi.fn<() => void>(),
      { rerender } = renderOnStartHook(onStart);

    expect(onStart).not.toHaveBeenCalled();

    rerender({ ready: true });

    expect(onStart).toHaveBeenCalledTimes(1);

    await Promise.resolve();
  },
  runKeepDataOnErrorScenario =
    async function runKeepDataOnErrorScenario(): Promise<void> {
      const load = vi
          .fn()
          .mockResolvedValueOnce(["kept"])
          .mockRejectedValueOnce(new Error("boom")),
        { result } = renderResourceHook(load, { initial: [] });

      await waitForResourceData(result, ["kept"]);

      reloadResource(result);
      await waitForResourceError(result, "boom");

      expect(result.current.data).toStrictEqual(["kept"]);
    },
  runClearDataOnErrorScenario =
    async function runClearDataOnErrorScenario(): Promise<void> {
      const load = vi
          .fn()
          .mockResolvedValueOnce(["kept"])
          .mockRejectedValueOnce(new Error("boom")),
        { result } = renderResourceHook(load, {
          clearOnError: true,
          initial: [],
        });

      await waitForResourceData(result, ["kept"]);

      reloadResource(result);
      await waitForResourceData(result, []);
    },
  runReloadScenario = async function runReloadScenario(): Promise<void> {
    const load = vi.fn(async () => {
        await Promise.resolve();
        return "done";
      }),
      { result } = renderResourceHook(load, { initial: "" });

    await waitForLoadingFinished(result);

    reloadResource(result);
    await waitForLoadingFinished(result);

    expect(load).toHaveBeenCalledTimes(2);
    expect(result.current.reloadToken).toBeGreaterThan(0);
  },
  runUndefinedRequestScenario =
    async function runUndefinedRequestScenario(): Promise<void> {
      const load = vi.fn((): undefined => {}),
        { result } = renderResourceHook(load, { initial: [] });

      await waitForLoadingFinished(result);

      expect(load).toHaveBeenCalledTimes(1);
      expect(result.current.data).toStrictEqual([]);
    },
  runNotReadyScenario = async function runNotReadyScenario(): Promise<void> {
    const load = vi.fn(async () => {
        await Promise.resolve();
        return ["ignored"];
      }),
      { result } = renderResourceHook(load, {
        initial: [],
        ready: false,
      });

    expect(load).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toStrictEqual([]);

    await Promise.resolve();
  },
  runInFlightCancelScenario =
    async function runInFlightCancelScenario(): Promise<void> {
      const first = deferred<string[]>(),
        second = deferred<string[]>(),
        { result, rerender } = renderInFlightHook([first, second]);

      rerender({ id: 2 });

      await settleResolved(second, ["new"]);

      await settleResolved(first, ["old"]);

      expect(result.current.data).toStrictEqual(["new"]);
    },
  asyncResourceCases: readonly (readonly [string, () => Promise<void>])[] = [
    ["loads, reports done, and holds the data", runLoadScenario],
    [
      "shows the error's own message and falls back when it has none",
      runErrorMessageScenario,
    ],
    ["can suppress a failure the shell owns", runSuppressedErrorScenario],
    [
      "runs onStart before the request and only for a real request",
      runOnStartScenario,
    ],
    [
      "keeps the old data on failure unless clearOnError is set",
      runKeepDataOnErrorScenario,
    ],
    [
      "clears the old data on failure when clearOnError is set",
      runClearDataOnErrorScenario,
    ],
    ["reload runs the request again and bumps the token", runReloadScenario],
    [
      "an undefined request clears the resource and stops loading",
      runUndefinedRequestScenario,
    ],
    [
      "a resource that is not ready keeps its state and asks for nothing",
      runNotReadyScenario,
    ],
    [
      "a dependency change cancels the reply that is still in flight",
      runInFlightCancelScenario,
    ],
  ],
  asyncResourceScenariosModule = {
    asyncResourceCases,
  };

export default asyncResourceScenariosModule;
