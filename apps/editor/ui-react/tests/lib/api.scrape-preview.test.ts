import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import textValue from "../../src/lib/text";

// The client aborts after timeoutMs plus its buffer.
const { scrapePreview } = apiModule,
  CLIENT_TIMEOUT_BUFFER_MS = 6000;

interface FetchOptions {
  readonly body?: unknown;
  readonly signal?: {
    readonly addEventListener: (type: string, listener: () => void) => void;
  } | null;
}

describe("scrapePreview timeout", () => {
  test("aborts the request and reports a friendly error when it outlives the timeout", async () => {
    expect.hasAssertions();

    vi.useFakeTimers();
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

    const request = scrapePreview("https://www.pmgnotes.com/certlookup/123", {
      timeoutMs: 1000,
    });
    await Promise.all([
      expect(request).rejects.toThrow(/timed out/i),
      vi.advanceTimersByTimeAsync(CLIENT_TIMEOUT_BUFFER_MS),
    ]);
  });

  test("forwards the timeout to the server and does not abort a fast response", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(
      async (_url: string, _options: FetchOptions): Promise<unknown> => {
        await Promise.resolve();
        const payload = { images: [], scraped_data: {} },
          returnValue = {
            json: (): typeof payload => payload,
            ok: true,
          };
        return returnValue;
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    await scrapePreview("https://www.pmgnotes.com/certlookup/123", {
      timeoutMs: 45_000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    {
      const [, options] = fetchMock.mock.calls[0];

      expect(JSON.parse(textValue(options.body))).toStrictEqual({
        timeoutMs: 45_000,
        url: "https://www.pmgnotes.com/certlookup/123",
      });
      expect(options.signal).toBeInstanceOf(AbortSignal);
    }
  });

  test("turns a server navigation timeout into the friendly message", async () => {
    expect.hasAssertions();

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

    await expect(
      scrapePreview("https://www.pmgnotes.com/certlookup/123", {
        timeoutMs: 30_000,
      }),
    ).rejects.toThrow(/timed out before the page loaded/i);
  });
});
