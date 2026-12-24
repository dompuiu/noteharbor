import { type Mock, describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import textValue from "../../src/lib/text";

// The client aborts after timeoutMs plus its buffer.
const { scrapePreview } = apiModule,
  CLIENT_TIMEOUT_BUFFER_MS = 6000,
  expectForwardedTimeout = function expectForwardedTimeout(
    options: FetchOptions,
  ): void {
    expect(JSON.parse(textValue(options.body))).toStrictEqual({
      timeoutMs: 45_000,
      url: "https://www.pmgnotes.com/certlookup/123",
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  },
  stubHangingFetch = function stubHangingFetch(): void {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, options: FetchOptions) => {
        const returnValue = new Promise((_resolve, reject) => {
          options.signal?.addEventListener("abort", () => {
            const abortError = new Error("aborted");
            abortError.name = "AbortError";
            reject(abortError);
          });
        });
        return returnValue;
      }),
    );
  },
  stubFastScrapeFetch = function stubFastScrapeFetch(): Mock<ScrapeFetch> {
    const fetchMock = vi.fn<ScrapeFetch>(async () => {
      await Promise.resolve();
      const payload = { images: [], scraped_data: {} },
        returnValue = {
          json: (): typeof payload => payload,
          ok: true,
        };
      return returnValue;
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
  stubNavigationTimeoutFetch = function stubNavigationTimeoutFetch(): void {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: () => {
          const returnValue = {
            error: "page.goto: Timeout 30000ms exceeded.",
          };
          return returnValue;
        },
        ok: false,
      }),
    );
  },
  runTimeoutAbort = async function runTimeoutAbort(): Promise<void> {
    vi.useFakeTimers();
    stubHangingFetch();

    const request = scrapePreview("https://www.pmgnotes.com/certlookup/123", {
      timeoutMs: 1000,
    });
    await Promise.all([
      expect(request).rejects.toThrow(/timed out/i),
      vi.advanceTimersByTimeAsync(CLIENT_TIMEOUT_BUFFER_MS),
    ]);
  },
  runForwardsTimeout = async function runForwardsTimeout(): Promise<void> {
    const fetchMock = stubFastScrapeFetch();

    await scrapePreview("https://www.pmgnotes.com/certlookup/123", {
      timeoutMs: 45_000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    {
      const [[, options]] = fetchMock.mock.calls;

      expectForwardedTimeout(options);
    }
  },
  runNavigationTimeout = async function runNavigationTimeout(): Promise<void> {
    stubNavigationTimeoutFetch();

    await expect(
      scrapePreview("https://www.pmgnotes.com/certlookup/123", {
        timeoutMs: 30_000,
      }),
    ).rejects.toThrow(/timed out before the page loaded/i);
  };

interface FetchOptions {
  readonly body?: unknown;
  readonly signal?: {
    readonly addEventListener: (type: string, listener: () => void) => void;
  } | null;
}

type ScrapeFetch = (url: string, options: FetchOptions) => Promise<unknown>;

describe("scrapePreview timeout", () => {
  test("aborts the request and reports a friendly error when it outlives the timeout", async () => {
    expect.hasAssertions();

    await runTimeoutAbort();
  });
});

describe("scrapePreview timeout part 2", () => {
  test("forwards the timeout to the server and does not abort a fast response", async () => {
    expect.hasAssertions();

    await runForwardsTimeout();
  });
});

describe("scrapePreview timeout part 3", () => {
  test("turns a server navigation timeout into the friendly message", async () => {
    expect.hasAssertions();

    await runNavigationTimeout();
  });
});
