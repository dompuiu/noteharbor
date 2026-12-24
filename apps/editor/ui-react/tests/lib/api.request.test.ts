import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import connectionModule from "../../src/lib/connection";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { createNote, getNotes } = apiModule,
  { makeNoteInput } = fixturesModule,
  { subscribeConnectionFailure } = connectionModule;

const HTTP_OK = 200,
  HTTP_REDIRECT = 300,
  HTTP_INTERNAL_SERVER_ERROR = 500,
  HTTP_SERVICE_UNAVAILABLE = 503,
  COLLECTION_ID = 7,
  stubFetch = function stubFetch(implementation: () => Promise<unknown>): void {
    vi.stubGlobal("fetch", vi.fn(implementation));
  },
  jsonResponse = function jsonResponse(
    status: number,
    body: unknown,
  ): { json: () => Promise<unknown>; ok: boolean; status: number } {
    return {
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        return body;
      },
      ok: status >= HTTP_OK && status < HTTP_REDIRECT,
      status,
    };
  },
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
  };

// Every request carries the reason it failed for, not just the collections
// Load: a notes request is how a dead server is usually discovered after boot.
describe("request connection reason", () => {
  test("an unreachable server flags a load as the server", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubFetch(async () => {
        await Promise.resolve();
        throw new TypeError("Failed to fetch");
      });

      await expect(getNotes(COLLECTION_ID)).rejects.toMatchObject({
        reason: "server",
      });
    });
  });
});

describe("request connection reason part 2", () => {
  test("a database outage flags the database", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubFetch(async () => {
        await Promise.resolve();
        const returnValue = jsonResponse(HTTP_SERVICE_UNAVAILABLE, {
          error: "Database unavailable.",
        });
        return returnValue;
      });

      await expect(getNotes(COLLECTION_ID)).rejects.toMatchObject({
        reason: "database",
      });
    });
  });
});

describe("request connection reason part 3", () => {
  test("any other server answer stays a screen-local generic failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubFetch(async () => {
        await Promise.resolve();
        return jsonResponse(HTTP_INTERNAL_SERVER_ERROR, { error: "boom" });
      });

      await expect(getNotes(COLLECTION_ID)).rejects.toMatchObject({
        message: "boom",
        reason: "generic",
      });
    });
  });
});

describe("request connection reason part 4", () => {
  test("the caller's own abort stays an abort", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const abort = new Error("aborted");
      abort.name = "AbortError";
      stubFetch(async () => {
        await Promise.resolve();
        throw abort;
      });

      await expect(getNotes(COLLECTION_ID)).rejects.toBe(abort);
    });
  });
});

// Attaching a reason is the API's job; promoting it is the load's. A failed
// Save must keep its form and inline error instead of being replaced by the
// Shell card mid-edit.
describe("connection failure promotion", () => {
  test("a failed load is left for the screen to promote", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubFetch(async () => {
        await Promise.resolve();
        throw new TypeError("Failed to fetch");
      });

      await expect(getNotes(COLLECTION_ID)).rejects.toMatchObject({
        reason: "server",
      });

      expect(testState.reported).toStrictEqual([]);
    });
  });
});

describe("connection failure promotion part 2", () => {
  test("a failed mutation never replaces the screen that made it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubFetch(async () => {
        await Promise.resolve();
        throw new TypeError("Failed to fetch");
      });

      await expect(
        createNote(makeNoteInput(), COLLECTION_ID),
      ).rejects.toMatchObject({
        reason: "server",
      });

      expect(testState.reported).toStrictEqual([]);
    });
  });
});
