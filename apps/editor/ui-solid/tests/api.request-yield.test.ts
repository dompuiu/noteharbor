import { describe, expect, test, vi } from "vitest";
import requestModule from "../src/lib/api-request";

const { handleResponse } = requestModule,
  HTTP_OK = 200,
  makeResponse = function makeResponse(body: unknown): LockedResponse {
    return {
      blob: async (): Promise<Blob> => {
        await Promise.resolve();
        return new Blob();
      },
      // eslint-disable-next-line unicorn/no-null -- Stubbed response has no headers.
      headers: { get: (): string | null => null },
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        return body;
      },
      ok: true,
      status: HTTP_OK,
    };
  },
  makeNote = function makeNote(index: number): { readonly id: number } {
    return { id: index + 1 };
  },
  runLargeNotesYield = async function runLargeNotesYield(): Promise<void> {
    vi.useFakeTimers();
    try {
      const notes = Array.from({ length: 5001 }, (_, index) => makeNote(index)),
        pending = handleResponse(makeResponse({ notes }));

      await vi.advanceTimersByTimeAsync(0);

      await expect(pending).resolves.toStrictEqual({ notes });
    } finally {
      vi.useRealTimers();
    }
  };

describe("large payload scheduling", () => {
  test("yields before normalizing large notes payloads", async () => {
    expect.hasAssertions();

    await runLargeNotesYield();
  });
});
