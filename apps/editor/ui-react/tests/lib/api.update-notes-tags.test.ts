import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import textValue from "../../src/lib/text";

interface FetchOptions {
  readonly body?: string;
  readonly method?: string;
}

const { updateNotesTags } = apiModule,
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
  };

describe("updateNotesTags", () => {
  test("posts the ids and both lists to the scoped bulk route", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn<
      (
        url: string,
        options: FetchOptions,
      ) => {
        json: () => Promise<unknown>;
        ok: boolean;
        status: number;
      }
    >(() =>
      jsonResponse(HTTP_OK, { notes: [{ id: BULK_NOTE_ID }, { id: 1 }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      updateNotesTags({
        add: ["Hoard"],
        collectionId: COLLECTION_ID,
        noteIds: [BULK_NOTE_ID, 1],
        remove: ["For sale"],
      }),
    ).resolves.toStrictEqual({ notes: [{ id: BULK_NOTE_ID }, { id: 1 }] });

    {
      const [url, options] = fetchMock.mock.calls[0];

      expect(url).toBe(`/api/collections/${COLLECTION_ID}/notes/tags`);
      expect(options.method).toBe("POST");
      expect(JSON.parse(textValue(options.body))).toStrictEqual({
        add: ["Hoard"],
        note_ids: [BULK_NOTE_ID, 1],
        remove: ["For sale"],
      });
    }
  });
});
