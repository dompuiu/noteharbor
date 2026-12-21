import { afterEach, describe, expect, test, vi } from "vitest";
import apiModule from "./api";
import textValue from "./text";

let { updateNotesOwned } = apiModule;

const HTTP_OK = 200,
  HTTP_MULTIPLE_CHOICES = 300,
  COLLECTION_ID = 7,
  BULK_NOTE_ID = 3,
  jsonResponse = function jsonResponse(status: number, body: unknown) {
    return {
      json: async () => body,
      ok: status >= HTTP_OK && status < HTTP_MULTIPLE_CHOICES,
      status,
    };
  };

describe("updateNotesOwned", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("posts the ids and the flag to the scoped bulk route", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(HTTP_OK, { notes: [{ id: BULK_NOTE_ID }, { id: 1 }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      updateNotesOwned(COLLECTION_ID, [BULK_NOTE_ID, 1], true),
    ).resolves.toStrictEqual({
      notes: [{ id: BULK_NOTE_ID }, { id: 1 }],
    });

    {
      const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];

      expect(url).toBe(`/api/collections/${COLLECTION_ID}/notes/ownership`);
      expect(options.method).toBe("POST");
      expect(JSON.parse(textValue(options.body ?? "{}"))).toStrictEqual({
        note_ids: [BULK_NOTE_ID, 1],
        owned: true,
      });
    }
  });
});
