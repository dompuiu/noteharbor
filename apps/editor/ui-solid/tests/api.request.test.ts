import { describe, expect, test, vi } from "vitest";
import apiModule from "../src/lib/api";
import connectionModule from "../src/lib/connection";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";

const { createCollection, getCollections } = apiModule,
  { makeCollection } = fixturesModule,
  { subscribeConnectionFailure } = connectionModule,
  testState: {
    reported: string[];
    unsubscribe: (() => void) | undefined;
  } = { reported: [], unsubscribe: undefined },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      testState.unsubscribe?.();
    });
    testState.reported = [];
    testState.unsubscribe = subscribeConnectionFailure((reason: string) => {
      testState.reported.push(reason);
    });
  },
  runConnectionReasons = async function runConnectionReasons(): Promise<void> {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await Promise.resolve();
        throw new TypeError("Failed to fetch");
      }),
    );

    await expect(getCollections()).rejects.toMatchObject({ reason: "server" });
    expect(testState.reported).toStrictEqual([]);
  },
  runMutationFailure = async function runMutationFailure(): Promise<void> {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await Promise.resolve();
        throw new TypeError("Failed to fetch");
      }),
    );

    await expect(createCollection("Archive")).rejects.toMatchObject({
      reason: "server",
    });
    expect(testState.reported).toStrictEqual([]);
  },
  // eslint-disable-next-line max-lines-per-function -- stubs fetch and asserts the response.
  runSuccess = async function runSuccess(): Promise<void> {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await Promise.resolve();
        return {
          json: async (): Promise<{
            readonly collection: ReturnType<typeof makeCollection>;
          }> => {
            await Promise.resolve();
            return { collection: makeCollection({ id: 2 }) };
          },
          ok: true,
          status: 200,
        };
      }),
    );

    await expect(createCollection("Archive")).resolves.toStrictEqual({
      collection: makeCollection({ id: 2 }),
    });
  };

describe("request failure reporting", () => {
  test("a failed load is left for the screen to promote", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runConnectionReasons);
  });

  test("a failed mutation never replaces the screen that made it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMutationFailure);
  });

  test("a successful mutation resolves the server payload", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSuccess);
  });
});
