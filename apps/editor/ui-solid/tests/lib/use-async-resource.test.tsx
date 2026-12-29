/* oxlint-disable eslint/func-name-matching, eslint/init-declarations, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/promise-function-async, typescript/require-await, unicorn/consistent-function-scoping, unicorn/error-message, vitest/padding-around-all -- Async resource scenarios share the deferred fixture and assertions. */
import { describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import useAsyncResource from "../../src/lib/use-async-resource";
import deferred from "../support/deferred";
import solidHarness from "../support/solid-harness";

const { resolveStagedWrites } = solidHarness,
  settle = async function settle(): Promise<void> {
    for (let index = 0; index < 5; index += 1) {
      await resolveStagedWrites();
    }
  },
  runLoad = async function runLoad(): Promise<void> {
    const request = deferred<string[]>();
    let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Harness = function Harness(): JSX.Element {
      model = useAsyncResource(
        async () => request.promise,
        () => [],
        { initial: [] },
      );
      return <div />;
    };
    render(() => <Harness />);
    await settle();
    expect(model?.loading).toBe(true);
    request.resolve(["a"]);
    await settle();
    expect(model?.data).toStrictEqual(["a"]);
    expect(model?.loading).toBe(false);
    expect(model?.error).toBe("");
  },
  runErrors = async function runErrors(): Promise<void> {
    const request = deferred<string[]>();
    let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Harness = function Harness(): JSX.Element {
      model = useAsyncResource(
        async () => request.promise,
        () => [],
        { errorFallback: "Could not load.", initial: [] },
      );
      return <div />;
    };
    render(() => <Harness />);
    await settle();
    request.reject(new Error("empty"));
    await settle();
    expect(model?.error).toBe("empty");
    expect(model?.data).toStrictEqual([]);
    expect(model?.loading).toBe(false);
    const noMessage = new Error("");
    const other = deferred<string[]>();
    let second: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Other = function Other(): JSX.Element {
      second = useAsyncResource(
        async () => other.promise,
        () => [],
        {
          errorFallback: "Could not load.",
          initial: [],
        },
      );
      return <div />;
    };
    render(() => <Other />);
    await settle();
    other.reject(noMessage);
    await settle();
    expect(second?.error).toBe("Could not load.");
  },
  runSuppressed = async function runSuppressed(): Promise<void> {
    const request = deferred<string[]>();
    let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Harness = function Harness(): JSX.Element {
      model = useAsyncResource(
        async () => request.promise,
        () => [],
        {
          initial: [],
          suppressError: () => true,
        },
      );
      return <div />;
    };
    render(() => <Harness />);
    await settle();
    request.reject(new Error("down"));
    await settle();
    expect(model?.error).toBe("");
    expect(model?.loading).toBe(false);
  },
  runOnStart = async function runOnStart(): Promise<void> {
    const onStart = vi.fn<() => void>(),
      [ready, setReady] = createSignal(false);
    render(() => {
      const Harness = function HarnessInner(): JSX.Element {
        useAsyncResource(
          () => Promise.resolve(["loaded"]),
          () => [ready()],
          {
            initial: [],
            onStart,
            ready,
          },
        );
        return <div />;
      };
      return <Harness />;
    });
    await settle();
    expect(onStart).not.toHaveBeenCalled();
    setReady(true);
    await settle();
    expect(onStart).toHaveBeenCalledTimes(1);
  },
  runKeepAndClear = async function runKeepAndClear(): Promise<void> {
    const load = vi
      .fn<() => Promise<string[]>>()
      .mockResolvedValueOnce(["kept"])
      .mockRejectedValueOnce(new Error("boom"));
    let keep: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Keep = function Keep(): JSX.Element {
      keep = useAsyncResource(load, () => [], { initial: [] });
      return <div />;
    };
    render(() => <Keep />);
    await settle();
    expect(keep?.data).toStrictEqual(["kept"]);
    keep?.reload();
    await settle();
    expect(keep?.error).toBe("boom");
    expect(keep?.data).toStrictEqual(["kept"]);
    const loadTwo = vi
      .fn<() => Promise<string[]>>()
      .mockResolvedValueOnce(["kept"])
      .mockRejectedValueOnce(new Error("boom"));
    let clear: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Clear = function Clear(): JSX.Element {
      clear = useAsyncResource(loadTwo, () => [], {
        clearOnError: true,
        initial: [],
      });
      return <div />;
    };
    render(() => <Clear />);
    await settle();
    expect(clear?.data).toStrictEqual(["kept"]);
    clear?.reload();
    await settle();
    expect(clear?.data).toStrictEqual([]);
  },
  runReload = async function runReload(): Promise<void> {
    const load = vi.fn(async () => {
      await Promise.resolve();
      return "done";
    });
    let model: ReturnType<typeof useAsyncResource<string>> | undefined;
    const Harness = function Harness(): JSX.Element {
      model = useAsyncResource(load, () => [], { initial: "" });
      return <div />;
    };
    render(() => <Harness />);
    await settle();
    await settle();
    expect(model?.loading).toBe(false);
    model?.reload();
    await settle();
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(model?.reloadToken).toBeGreaterThan(0);
  },
  runUndefined = async function runUndefined(): Promise<void> {
    const load = vi.fn<() => undefined>();
    let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Harness = function Harness(): JSX.Element {
      model = useAsyncResource(load, () => [], { initial: [] });
      return <div />;
    };
    render(() => <Harness />);
    await settle();
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
    expect(model?.data).toStrictEqual([]);
    expect(model?.loading).toBe(false);
  },
  runNotReady = async function runNotReady(): Promise<void> {
    const load = vi.fn(async () => ["ignored"]);
    let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    const Harness = function Harness(): JSX.Element {
      model = useAsyncResource(load, () => [], { initial: [], ready: false });
      return <div />;
    };
    render(() => <Harness />);
    await settle();
    expect(load).not.toHaveBeenCalled();
    expect(model?.loading).toBe(true);
    expect(model?.data).toStrictEqual([]);
  },
  runCancel = async function runCancel(): Promise<void> {
    const first = deferred<string[]>(),
      second = deferred<string[]>(),
      loads = [first, second],
      [id, setId] = createSignal(1);
    let model: ReturnType<typeof useAsyncResource<string[]>> | undefined;
    render(() => {
      const Harness = function HarnessInner(): JSX.Element {
        model = useAsyncResource(
          () => loads[id() - 1].promise,
          () => [id()],
          { initial: [] },
        );
        return <div />;
      };
      return <Harness />;
    });
    await settle();
    setId(2);
    await settle();
    second.resolve(["new"]);
    await settle();
    first.resolve(["old"]);
    await settle();
    expect(model?.data).toStrictEqual(["new"]);
  };

describe("useAsyncResource", () => {
  test("loads, reports done, and holds the data", async () => {
    expect.hasAssertions();
    await runLoad();
  });
  test("shows the error's own message and falls back when it has none", async () => {
    expect.hasAssertions();
    await runErrors();
  });
  test("can suppress a failure the shell owns", async () => {
    expect.hasAssertions();
    await runSuppressed();
  });
  test("runs onStart before the request and only for a real request", async () => {
    expect.hasAssertions();
    await runOnStart();
  });
  test("keeps the old data on failure unless clearOnError is set", async () => {
    expect.hasAssertions();
    await runKeepAndClear();
  });
  test("reload runs the request again and bumps the token", async () => {
    expect.hasAssertions();
    await runReload();
  });
  test("an undefined request clears the resource and stops loading", async () => {
    expect.hasAssertions();
    await runUndefined();
  });
  test("a resource that is not ready keeps its state and asks for nothing", async () => {
    expect.hasAssertions();
    await runNotReady();
  });
  test("a dependency change cancels the reply that is still in flight", async () => {
    expect.hasAssertions();
    await runCancel();
  });
});
