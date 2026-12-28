import { flush, resolve } from "solid-js";

// Solid 2 stages signal/store writes until the next flush. Tests call these
// Instead of waiting on React-style act loops.
const flushStagedWrites = function flushStagedWrites(): void {
    flush();
  },
  resolveStagedWrites = async function resolveStagedWrites(): Promise<void> {
    flush();
    await Promise.resolve();
    flush();
  },
  resolveReactiveValue = async function resolveReactiveValue<T>(
    read: () => T,
  ): Promise<T> {
    return resolve(read);
  },
  solidHarness = {
    flushStagedWrites,
    resolveReactiveValue,
    resolveStagedWrites,
  };

export default solidHarness;
