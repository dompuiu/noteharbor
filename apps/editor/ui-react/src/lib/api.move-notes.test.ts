import { afterEach, describe, expect, test, vi } from "vitest";
import apiModule from "./api";
import textValue from "./text";

let { moveNotes } = apiModule;

const HTTP_OK_STATUS = 200,
  HTTP_MULTIPLE_CHOICES_STATUS = 300,
  SOURCE_COLLECTION_ID = 7,
  TARGET_COLLECTION_ID = 9,
  jsonResponse = function jsonResponse(status: number, body: unknown) {
    return {
      json: async () => body,
      ok: status >= HTTP_OK_STATUS && status < HTTP_MULTIPLE_CHOICES_STATUS,
      status,
    };
  };

describe("moveNotes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("posts the group to the scoped bulk route in the caller's order", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(HTTP_OK_STATUS, { notes: [{ id: 2 }, { id: 1 }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      moveNotes({
        ids: [2, 1],
        position: {
          mode: "before",
          referenceId: 42,
        },
        sourceCollectionId: SOURCE_COLLECTION_ID,
        targetCollectionId: TARGET_COLLECTION_ID,
      }),
    ).resolves.toStrictEqual({ notes: [{ id: 2 }, { id: 1 }] });

    {
      const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];

      expect(url).toBe(`/api/collections/${SOURCE_COLLECTION_ID}/notes/move`);
      expect(options.method).toBe("POST");
      expect(JSON.parse(textValue(options.body ?? "{}"))).toStrictEqual({
        note_ids: [2, 1],
        position_mode: "before",
        position_reference_id: 42,
        target_collection_id: TARGET_COLLECTION_ID,
      });
    }
  });

  test("sends no reference for a start/end position", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(HTTP_OK_STATUS, { notes: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await moveNotes({
      ids: [1],
      position: {
        mode: "end",
      },
      sourceCollectionId: SOURCE_COLLECTION_ID,
      targetCollectionId: TARGET_COLLECTION_ID,
    });

    {
      const body = JSON.parse(
        textValue(fetchMock.mock.calls[0][1]?.body),
      ) as Record<string, unknown>;

      expect(body).toMatchObject({
        note_ids: [1],
        position_mode: "end",
        target_collection_id: TARGET_COLLECTION_ID,
      });
      expect(body.position_reference_id).toBeNull();
    }
  });
});
