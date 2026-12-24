import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

const { getAllNotes } = apiModule,
  { makeCollection } = fixturesModule,
  HTTP_OK_STATUS = 200,
  HTTP_REDIRECT_STATUS = 300,
  HTTP_INTERNAL_SERVER_ERROR_STATUS = 500,
  jsonResponse = function jsonResponse(
    status: number,
    body: unknown,
  ): { json: () => Promise<unknown>; ok: boolean; status: number } {
    return {
      json: async (): Promise<unknown> => {
        await Promise.resolve();
        return body;
      },
      ok: status >= HTTP_OK_STATUS && status < HTTP_REDIRECT_STATUS,
      status,
    };
  },
  makeResponses = function makeResponses(): Record<string, unknown> {
    return {
      "/api/collections/1/notes": jsonResponse(HTTP_OK_STATUS, {
        notes: [
          { catalog_number: "Fr. 2300", id: 1 },
          { catalog_number: "Fr. 500", id: 2 },
        ],
      }),
      "/api/collections/2/notes": jsonResponse(HTTP_OK_STATUS, {
        notes: [{ catalog_number: "P-22a", id: 3 }],
      }),
    };
  },
  flattenedNotes = [
    {
      catalog_number: "Fr. 2300",
      collection: "Serban's Notes",
      collection_id: 1,
      collection_name: "Serban's Notes",
      collection_order: 1,
      id: 1,
    },
    {
      catalog_number: "Fr. 500",
      collection: "Serban's Notes",
      collection_id: 1,
      collection_name: "Serban's Notes",
      collection_order: 1,
      id: 2,
    },
    {
      catalog_number: "P-22a",
      collection: "Vault",
      collection_id: 2,
      collection_name: "Vault",
      collection_order: 2,
      id: 3,
    },
  ],
  projectedUrls = [
    "/api/collections/1/notes?fields=id,catalog_number",
    "/api/collections/2/notes?fields=id,catalog_number",
  ],
  expectFlattenedNotes = function expectFlattenedNotes(
    payload: Awaited<ReturnType<typeof getAllNotes>>,
  ): void {
    expect(payload.notes).toStrictEqual(flattenedNotes);
  },
  runFansOut = async function runFansOut(): Promise<void> {
    const responsesByUrl = makeResponses(),
      fetchMock = vi.fn((url: string) => responsesByUrl[url]);
    vi.stubGlobal("fetch", fetchMock);

    {
      const payload = await getAllNotes([
        makeCollection(makeCollection({ id: 1, name: "Serban's Notes" })),
        makeCollection(makeCollection({ id: 2, name: "Vault" })),
      ]);

      expectFlattenedNotes(payload);
    }

    expect(
      fetchMock.mock.calls.map(([url]: readonly [string, unknown?]) => url),
    ).toStrictEqual(["/api/collections/1/notes", "/api/collections/2/notes"]);
  },
  makeFailedResponses = function makeFailedResponses(): Record<
    string,
    unknown
  > {
    return {
      "/api/collections/1/notes": jsonResponse(HTTP_OK_STATUS, {
        notes: [{ id: 1 }],
      }),
      "/api/collections/2/notes": jsonResponse(
        HTTP_INTERNAL_SERVER_ERROR_STATUS,
        { error: "boom" },
      ),
    };
  },
  runFailingCollection = async function runFailingCollection(): Promise<void> {
    const responsesByUrl = makeFailedResponses();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => responsesByUrl[url]),
    );

    await expect(
      getAllNotes([
        makeCollection({ id: 1, name: "One" }),
        makeCollection({ id: 2, name: "Two" }),
      ]),
    ).rejects.toThrow("boom");
  },
  runProjection = async function runProjection(): Promise<void> {
    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_OK_STATUS, { notes: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await getAllNotes(
      [
        makeCollection({ id: 1, name: "One" }),
        makeCollection({ id: 2, name: "Two" }),
      ],
      ["id", "catalog_number"],
    );

    expect(
      fetchMock.mock.calls.map(([url]: readonly [string, unknown?]) => url),
    ).toStrictEqual(projectedUrls);
  };

describe("getAllNotes", () => {
  test("fans out per collection and flattens in sidebar order with collection context", async () => {
    expect.hasAssertions();

    await runFansOut();
  });
});

describe("getAllNotes part 2", () => {
  test("rejects the whole list when one collection fails", async () => {
    expect.hasAssertions();

    await runFailingCollection();
  });
});

describe("getAllNotes part 3", () => {
  test("an empty collection list makes no requests", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllNotes([])).resolves.toStrictEqual({ notes: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("getAllNotes part 4", () => {
  test("a field projection narrows every per-collection request", async () => {
    expect.hasAssertions();

    await runProjection();
  });
});
