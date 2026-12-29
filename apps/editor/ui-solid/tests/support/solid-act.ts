/* oxlint-disable eslint/one-var, typescript/prefer-readonly-parameter-types -- The solid-act suite mirrors the React scenarios and shares their fixtures and assertions. */
import { flush } from "solid-js";
import solidHarness from "./solid-harness";

const { resolveStagedWrites: settle } = solidHarness;

const settlePromise = async function settlePromise<T>(
  promise: Promise<T>,
): Promise<T> {
  const value = await promise;
  await settle();
  return value;
};

function act<T>(callback: () => Promise<T>): Promise<T>;
function act(callback: () => void): void;
function act<T>(callback: () => T | Promise<T>): T | Promise<T> {
  const result = callback();
  if (result instanceof Promise) {
    return settlePromise(result);
  }
  flush();
  return result;
}

export default act;
