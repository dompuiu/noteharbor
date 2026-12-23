import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import textValue from "../../src/lib/text";

const { moveNotes } = apiModule,
  HTTP_OK_STATUS = 200,
  SOURCE_COLLECTION_ID = 7,
  TARGET_COLLECTION_ID = 9,
  jsonResponse = function jsonResponse(body: unknown): {
    json: () => Promise<unknown>;
    ok: boolean;
    status: number;
  } {
    return {
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        return body;
      },
      ok: true,
      status: HTTP_OK_STATUS,
    };
  },
  isRecord = function isRecord(
    value: unknown,
  ): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  },
  parseJsonRecord = function parseJsonRecord(
    raw: unknown,
  ): Record<string, unknown> {
    const parsed: unknown = JSON.parse(textValue(raw));

    if (!isRecord(parsed)) {
      throw new TypeError("Expected a JSON object");
    }
    return parsed;
  };

describe("moveNotes", () => {
  test("posts the group to the scoped bulk route in the caller's order", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(
      (_url: string, _options: Readonly<Record<string, unknown>>) =>
        jsonResponse({ notes: [{ id: 2 }, { id: 1 }] }),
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
      const [url, options] = fetchMock.mock.calls[0];

      expect(url).toBe(`/api/collections/${SOURCE_COLLECTION_ID}/notes/move`);
      expect(options.method).toBe("POST");
      expect(JSON.parse(textValue(options.body))).toStrictEqual({
        note_ids: [2, 1],
        position_mode: "before",
        position_reference_id: 42,
        target_collection_id: TARGET_COLLECTION_ID,
      });
    }
  });

  test("sends no reference for a start/end position", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(
      (_url: string, _options: Readonly<Record<string, unknown>>) =>
        jsonResponse({ notes: [] }),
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
      const body = parseJsonRecord(fetchMock.mock.calls[0][1].body);

      expect(body).toMatchObject({
        note_ids: [1],
        position_mode: "end",
        target_collection_id: TARGET_COLLECTION_ID,
      });
      expect(body.position_reference_id).toBeNull();
    }
  });
});
