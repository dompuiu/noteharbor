/* oxlint-disable eslint/max-lines-per-function, eslint/sort-keys, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types -- API stub helpers stay beside their assertions. */
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";

const { getScrapeBrowserStatus, openScrapeBrowser } = apiModule,
  HTTP_OK = 200,
  availableStatus = {
    available: true,
    error: undefined,
    launching: false,
    supported: true,
  },
  stubFetch = function stubFetch(
    calls: { url: string; method: string | undefined }[],
  ): void {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, options?: RequestInit) => {
        calls.push({ url, method: options?.method });
        await Promise.resolve();
        return {
          json: async () => {
            await Promise.resolve();
            return availableStatus;
          },
          ok: true,
          status: HTTP_OK,
        };
      }),
    );
  };

describe("scrape browser API", () => {
  test("reads browser status from the server endpoint", async () => {
    expect.hasAssertions();

    const calls: { url: string; method: string | undefined }[] = [];
    stubFetch(calls);

    await expect(getScrapeBrowserStatus()).resolves.toStrictEqual(
      availableStatus,
    );
    expect(calls).toStrictEqual([
      { url: "/api/scrape/browser/status", method: undefined },
    ]);
  });

  test("opens the scrape browser with a POST request", async () => {
    expect.hasAssertions();

    const calls: { url: string; method: string | undefined }[] = [];
    stubFetch(calls);

    await expect(openScrapeBrowser()).resolves.toStrictEqual(availableStatus);
    expect(calls).toStrictEqual([
      { url: "/api/scrape/browser/open", method: "POST" },
    ]);
  });
});
