import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import textValue from "../../src/lib/text";

const { updateNotesOwned } = apiModule,
  HTTP_OK = 200,
  HTTP_MULTIPLE_CHOICES = 300,
  COLLECTION_ID = 7,
  BULK_NOTE_ID = 3,
  jsonResponse = function jsonResponse(
    status: number,
    body: unknown,
  ): { json: () => Promise<unknown>; ok: boolean; status: number } {
    return {
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        return body;
      },
      ok: status >= HTTP_OK && status < HTTP_MULTIPLE_CHOICES,
      status,
    };
  },
  expectOwnedRequest = function expectOwnedRequest(
    url: string,
    options: Readonly<Record<string, unknown>>,
  ): void {
    expect(url).toBe(`/api/collections/${COLLECTION_ID}/notes/ownership`);
    expect(options.method).toBe("POST");
    expect(JSON.parse(textValue(options.body))).toStrictEqual({
      note_ids: [BULK_NOTE_ID, 1],
      owned: true,
    });
  },
  runOwnedMutation = async function runOwnedMutation(): Promise<void> {
    const fetchMock = vi.fn(
      (_url: string, _options: Readonly<Record<string, unknown>>) =>
        jsonResponse(HTTP_OK, { notes: [{ id: BULK_NOTE_ID }, { id: 1 }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      updateNotesOwned(COLLECTION_ID, [BULK_NOTE_ID, 1], true),
    ).resolves.toStrictEqual({
      notes: [{ id: BULK_NOTE_ID }, { id: 1 }],
    });

    {
      const [[url, options]] = fetchMock.mock.calls;

      expectOwnedRequest(url, options);
    }
  };

describe("updateNotesOwned", () => {
  test("posts the ids and the flag to the scoped bulk route", async () => {
    expect.hasAssertions();

    await runOwnedMutation();
  });
});
