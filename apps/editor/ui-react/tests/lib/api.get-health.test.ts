import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";

const { getHealth } = apiModule,
  HTTP_OK = 200,
  HTTP_CREATED = 201,
  HTTP_INTERNAL_SERVER_ERROR = 500,
  HTTP_SERVICE_UNAVAILABLE = 503,
  stubFetch = function stubFetch(implementation: () => Promise<unknown>): void {
    vi.stubGlobal("fetch", vi.fn(implementation));
  },
  jsonResponse = function jsonResponse(
    status: number,
    body: unknown,
  ): { json: () => Promise<unknown>; status: number } {
    return {
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        return body;
      },
      status,
    };
  };

describe("getHealth", () => {
  test("reports the server as unreachable when fetch rejects", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      throw new Error("connection refused");
    });

    await expect(getHealth()).resolves.toStrictEqual({
      connected: false,
      reason: "server",
    });
  });
});

describe("getHealth part 2", () => {
  test("reports the database when the server answers 503", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_SERVICE_UNAVAILABLE, { ok: false });
    });

    await expect(getHealth()).resolves.toStrictEqual({
      connected: false,
      reason: "database",
    });
  });
});

describe("getHealth part 3", () => {
  test("reports a generic problem for other non-200 responses", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_INTERNAL_SERVER_ERROR, { ok: false });
    });

    await expect(getHealth()).resolves.toStrictEqual({
      connected: false,
      reason: "generic",
    });
  });
});

describe("getHealth part 4", () => {
  test("reports connected on a clean 200 with ok:true", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_OK, { ok: true });
    });

    await expect(getHealth()).resolves.toStrictEqual({ connected: true });
  });
});

describe("getHealth part 5", () => {
  test("reports a generic problem when a 200 lacks ok:true", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_OK, {});
    });

    await expect(getHealth()).resolves.toStrictEqual({
      connected: false,
      reason: "generic",
    });
  });
});

describe("getHealth part 6", () => {
  test("does not treat another 2xx as connected", async () => {
    expect.hasAssertions();

    stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_CREATED, { ok: true });
    });

    await expect(getHealth()).resolves.toStrictEqual({
      connected: false,
      reason: "generic",
    });
  });
});
