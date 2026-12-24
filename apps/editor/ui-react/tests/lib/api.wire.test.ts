import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";

const { getNote, getOperationStatus } = apiModule,
  HTTP_OK = 200,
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
      status: HTTP_OK,
    };
  },
  wireNoteJson = `{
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
  }`,
  idleWireJson =
    '{"currentOperation":"idle","isBusy":false,"startedAt":null,"details":null}',
  importingWireJson =
    '{"currentOperation":"import","isBusy":true,"startedAt":"2026-01-01T00:00:00Z","details":{"total":2,"failed":null}}',
  expectWireFields = function expectWireFields(
    note: Awaited<ReturnType<typeof getNote>>["note"],
  ): void {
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
  },
  expectWireNested = function expectWireNested(
    note: Awaited<ReturnType<typeof getNote>>["note"],
  ): void {
    expect(note.images[0].sourceUrl).toBeUndefined();
    expect(note.scraped_data).toStrictEqual(
      JSON.parse('{"grade":null,"nested":[null,{"value":null}]}'),
    );
  },
  runWireNormalization = async function runWireNormalization(): Promise<void> {
    const wireNote: unknown = JSON.parse(wireNoteJson);

    vi.stubGlobal(
      "fetch",
      vi.fn(() => jsonResponse({ note: wireNote })),
    );

    {
      const { note } = await getNote(1);

      expectWireFields(note);
      expectWireNested(note);
    }
  },
  expectOperationWire = function expectOperationWire(
    idle: Awaited<ReturnType<typeof getOperationStatus>>,
    importing: Awaited<ReturnType<typeof getOperationStatus>>,
  ): void {
    expect(idle).toMatchObject({
      currentOperation: "idle",
      details: undefined,
      startedAt: undefined,
    });
    expect(importing.details).toStrictEqual(
      JSON.parse('{"total":2,"failed":null}'),
    );
  },
  runOperationNormalization =
    async function runOperationNormalization(): Promise<void> {
      const idleWire: unknown = JSON.parse(idleWireJson),
        importingWire: unknown = JSON.parse(importingWireJson),
        fetchMock = vi
          .fn()
          .mockResolvedValueOnce(jsonResponse(idleWire))
          .mockResolvedValueOnce(jsonResponse(importingWire));
      vi.stubGlobal("fetch", fetchMock);

      {
        const idle = await getOperationStatus(),
          importing = await getOperationStatus();

        expectOperationWire(idle, importing);
      }
    };

describe("wire normalization", () => {
  test("maps wire null fields to undefined and keeps nulls inside JSON values", async () => {
    expect.hasAssertions();

    await runWireNormalization();
  });
});

describe("wire normalization part 2", () => {
  test("normalizes operation details and keeps a present JSON payload", async () => {
    expect.hasAssertions();

    await runOperationNormalization();
  });
});
