/* oxlint-disable eslint/max-lines-per-function, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/sort-imports, import/no-named-export, typescript/no-unsafe-assignment, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/promise-function-async, unicorn-js/name-replacements, unicorn/prefer-export-from -- Test wrapper flushes Solid staged writes after every event, async query, and waitFor poll, and bridges React-shaped .current result accesses. */
import { flush } from "solid-js";
import solidHarness from "./solid-harness";
import {
  configure,
  fireEvent as baseFireEvent,
  render as baseRender,
  renderHook as baseRenderHook,
  screen as baseScreen,
  waitFor as baseWaitFor,
  within as baseWithin,
} from "@solidjs/testing-library";

type RenderHookOptions = Parameters<typeof baseRenderHook>[1];
type BaseRenderHookResult = ReturnType<typeof baseRenderHook>;
type BoundQueries = Omit<
  typeof baseScreen,
  "debug" | "logTestingPlaygroundURL"
>;

interface WrappedHookResult<Value> {
  readonly owner: BaseRenderHookResult["owner"];
  readonly result: { readonly current: Value };
  readonly cleanup: () => void;
  readonly unmount: () => void;
}

const { resolveStagedWrites } = solidHarness,
  settlePendingUi = async function settlePendingUi(): Promise<void> {
    for (let pass = 0; pass < 8; pass += 1) {
      await resolveStagedWrites();
    }
  },
  wrapQueries = function wrapQueries<Queries extends object>(
    queries: Queries,
  ): Queries {
    return new Proxy(queries, {
      get(target, property, receiver): unknown {
        const value = Reflect.get(target, property, receiver);
        if (typeof value !== "function") {
          return value;
        }
        if (
          typeof property === "string" &&
          (property.startsWith("findBy") || property.startsWith("findAllBy"))
        ) {
          return async (
            ...arguments_: readonly unknown[]
          ): Promise<unknown> => {
            await settlePendingUi();
            const result = await (
              value as (...args: readonly unknown[]) => Promise<unknown>
            )(...arguments_);
            flush();
            return result;
          };
        }
        return value.bind(target);
      },
    });
  },
  flushAfter = function flushAfter<Args extends readonly unknown[], Result>(
    action: (...arguments_: Args) => Result,
  ): (...arguments_: Args) => Result {
    return (...arguments_: Args): Result => {
      const result = action(...arguments_);
      flush();
      return result;
    };
  },
  fireEvent = new Proxy(baseFireEvent, {
    apply(target, thisArgument, argumentList): unknown {
      const result = Reflect.apply(target, thisArgument, argumentList);
      flush();
      return result;
    },
    get(target, property, receiver): unknown {
      const value = Reflect.get(target, property, receiver);
      if (typeof value === "function") {
        return flushAfter(
          value as (...arguments_: readonly unknown[]) => unknown,
        );
      }
      return value;
    },
  }),
  render = function render(
    ...arguments_: Parameters<typeof baseRender>
  ): ReturnType<typeof baseRender> {
    const result = baseRender(...arguments_);
    flush();
    return wrapQueries(result);
  },
  renderHook = function renderHook<Value>(
    hook: () => Value,
    options?: RenderHookOptions,
  ): WrappedHookResult<Value> {
    const rendered = (
        baseRenderHook as (
          hookFunction: () => Value,
          hookOptions?: RenderHookOptions,
        ) => BaseRenderHookResult
      )(hook, options),
      current = rendered.result as Value,
      unmount = function unmount(): void {
        rendered.cleanup();
      };
    return {
      cleanup: rendered.cleanup,
      owner: rendered.owner,
      result: {
        get current(): Value {
          return current;
        },
      },
      unmount,
    };
  },
  screen = wrapQueries(baseScreen),
  waitFor = function waitFor<Result>(
    callback: () => Result,
    options?: Parameters<typeof baseWaitFor>[1],
  ): Promise<Result> {
    return baseWaitFor(async (): Promise<Awaited<Result>> => {
      flush();
      const result = await callback();
      flush();
      return result;
    }, options);
  },
  within = function within(element: HTMLElement): BoundQueries {
    return wrapQueries(baseWithin(element));
  };

export { configure, fireEvent, render, renderHook, screen, waitFor, within };
export type { WrappedHookResult as RenderHookResult };
