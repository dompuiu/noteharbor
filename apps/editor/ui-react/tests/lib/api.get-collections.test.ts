import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";

const { getCollections } = apiModule,
  HTTP_OK = 200,
  HTTP_REDIRECT = 300,
  HTTP_INTERNAL_SERVER_ERROR = 500,
  HTTP_SERVICE_UNAVAILABLE = 503,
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
  };

// The shell reads its connection state from this load, so the reason it carries
// On failure is what decides which connection error the user sees.
describe("getCollections connection reason", () => {
  test("flags an unreachable server when fetch rejects", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      throw new Error("connection refused");
    });

    await expect(getCollections()).rejects.toMatchObject({ reason: "server" });
  });
});

describe("getCollections connection reason part 2", () => {
  test("flags a database outage from a 503", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      const returnValue = jsonResponse(HTTP_SERVICE_UNAVAILABLE, {
        error: "Database unavailable.",
      });
      return returnValue;
    });

    await expect(getCollections()).rejects.toMatchObject({
      reason: "database",
    });
  });
});

describe("getCollections connection reason part 3", () => {
  test("flags any other failure as generic", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_INTERNAL_SERVER_ERROR, { error: "boom" });
    });

    await expect(getCollections()).rejects.toMatchObject({ reason: "generic" });
  });
});

describe("getCollections connection reason part 4", () => {
  test("resolves the payload on success", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_OK, { collections: [] });
    });

    await expect(getCollections()).resolves.toStrictEqual({ collections: [] });
  });
});
