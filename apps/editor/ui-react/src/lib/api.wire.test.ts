import { afterEach, describe, expect, test, vi } from "vitest";
import apiModule from "./api";

let { getNote, getOperationStatus } = apiModule;

const HTTP_OK = 200,
  HTTP_MULTIPLE_CHOICES = 300,
  jsonResponse = function jsonResponse(status: number, body: unknown) {
    return {
      json: async () => body,
      ok: status >= HTTP_OK && status < HTTP_MULTIPLE_CHOICES,
      status,
    };
  };

describe("wire normalization", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("maps wire null fields to undefined and keeps nulls inside JSON values", async () => {
    expect.hasAssertions();

    const wireNote: unknown = JSON.parse(`{
      "id": 1,
      "collection_id": 2,
      "display_order": null,
      "denomination": null,
      "issue_date": "1917",
      "catalog_number": null,
      "grading_company": null,
      "grade": null,
      "watermark": null,
      "serial": null,
      "url": null,
      "notes": null,
      "owned": true,
      "scraped_data": {
        "grade": null,
        "nested": [null, { "value": null }]
      },
      "images": [{
        "type": "front",
        "variant": "full",
        "localPath": "/api/images/notes/1/front-full.jpg",
        "sourceUrl": null,
        "origin": "scraped"
      }],
      "created_at": null,
      "updated_at": null,
      "tags": []
    }`);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(HTTP_OK, { note: wireNote })),
    );

    {
      const { note } = await getNote(1);

      expect(note).toMatchObject({
        catalog_number: undefined,
        created_at: undefined,
        denomination: undefined,
        display_order: undefined,
        grade: undefined,
        grading_company: undefined,
        issue_date: "1917",
        notes: undefined,
        owned: true,
        serial: undefined,
        updated_at: undefined,
        url: undefined,
        watermark: undefined,
      });
      expect(note.images[0].sourceUrl).toBeUndefined();
      expect(note.scraped_data).toStrictEqual(
        JSON.parse('{"grade":null,"nested":[null,{"value":null}]}'),
      );
    }
  });

  test("normalizes operation details and keeps a present JSON payload", async () => {
    expect.hasAssertions();

    const idleWire: unknown = JSON.parse(
        '{"currentOperation":"idle","isBusy":false,"startedAt":null,"details":null}',
      ),
      importingWire: unknown = JSON.parse(
        '{"currentOperation":"import","isBusy":true,"startedAt":"2026-01-01T00:00:00Z","details":{"total":2,"failed":null}}',
      ),
      fetchMock = vi
        .fn()
        .mockResolvedValueOnce(jsonResponse(HTTP_OK, idleWire))
        .mockResolvedValueOnce(jsonResponse(HTTP_OK, importingWire));
    vi.stubGlobal("fetch", fetchMock);

    {
      const idle = await getOperationStatus(),
        importing = await getOperationStatus();

      expect(idle).toMatchObject({
        currentOperation: "idle",
        details: undefined,
        startedAt: undefined,
      });
      expect(importing.details).toStrictEqual(
        JSON.parse('{"total":2,"failed":null}'),
      );
    }
  });
});
