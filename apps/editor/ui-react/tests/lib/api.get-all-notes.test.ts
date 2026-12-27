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
  collections = [
    makeCollection({ id: 1, name: "Serban's Notes" }),
    makeCollection({ id: 2, name: "Vault" }),
  ],
  serverNotes = [
    { catalog_number: "Fr. 2300", collection_id: 1, id: 1 },
    { catalog_number: "P-22a", collection_id: 2, id: 3 },
  ],
  expectedNotes = [
    {
      catalog_number: "Fr. 2300",
      collection: "Serban's Notes",
      collection_id: 1,
      collection_name: "Serban's Notes",
      collection_order: 1,
      id: 1,
    },
    {
      catalog_number: "P-22a",
      collection: "Vault",
      collection_id: 2,
      collection_name: "Vault",
      collection_order: 2,
      id: 3,
    },
  ];

describe("getAllNotes", () => {
  test("fetches all notes once and adds collection context", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(() => {
      const body = { notes: serverNotes };
      return jsonResponse(HTTP_OK_STATUS, body);
    });

    vi.stubGlobal("fetch", fetchMock);

    // oxlint-disable-next-line one-var -- separated by side effect
    const payload = await getAllNotes(collections);

    expect(payload.notes).toStrictEqual(expectedNotes);
    expect(fetchMock).toHaveBeenCalledWith("/api/notes?scope=all");
  });
});

describe("getAllNotes part 2", () => {
  test("rejects when the request fails", async () => {
    expect.hasAssertions();

    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        const body = { error: "boom" };
        return jsonResponse(HTTP_INTERNAL_SERVER_ERROR_STATUS, body);
      }),
    );

    await expect(getAllNotes(collections)).rejects.toThrow("boom");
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
  test("a field projection narrows the request", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(() => {
      const body = { notes: [] as unknown[] };
      return jsonResponse(HTTP_OK_STATUS, body);
    });
    vi.stubGlobal("fetch", fetchMock);

    await getAllNotes(collections, ["id", "catalog_number"]);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/notes?scope=all&fields=id,catalog_number",
    );
  });
});
