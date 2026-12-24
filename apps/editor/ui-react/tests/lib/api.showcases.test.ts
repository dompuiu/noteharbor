import { type Mock, describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";

interface FetchMockView {
  readonly mock: {
    readonly calls: readonly (readonly unknown[])[];
  };
}

const {
    createCatalogEntry,
    createShowcase,
    deleteShowcase,
    duplicateNode,
    getShowcases,
    moveNode,
    renameShowcase,
    reorderShowcases,
  } = apiModule,
  HTTP_OK = 200,
  HTTP_CREATED = 201,
  HTTP_MULTIPLE_CHOICES = 300,
  SHOWCASE_ID = 3,
  SHOWCASE_ORDER = [2, 1, SHOWCASE_ID],
  NODE_ID = 7,
  PARENT_NODE_ID = 3,
  SOURCE_NODE_ID = 3,
  DESTINATION_PARENT_ID = 7,
  stubFetch = function stubFetch(
    implementation: () => Promise<unknown>,
  ): Mock<() => Promise<unknown>> {
    const fetchMock = vi.fn(implementation);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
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
  catalogEntry = {
    catalog_number: "22a",
    denomination: "20 lei",
    issue_date: "1877",
    notes: "Watch the overprint",
    source: "Pick catalog",
  },
  expectCatalogEntryCall = function expectCatalogEntryCall(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3/nodes", {
      body: JSON.stringify({
        entry: catalogEntry,
        node_type: "catalog_entry",
        parent_id: 7,
      }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  },
  runCatalogEntry = async function runCatalogEntry(): Promise<void> {
    const fetchMock = stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_CREATED, {
        node: { id: 9, node_type: "catalog_entry" },
      });
    });

    await expect(
      createCatalogEntry(SHOWCASE_ID, { entry: catalogEntry, parentId: 7 }),
    ).resolves.toStrictEqual({ node: { id: 9, node_type: "catalog_entry" } });

    expectCatalogEntryCall(fetchMock);
  };

describe("showcase API calls", () => {
  test("getShowcases reads the list", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_OK, { showcases: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getShowcases()).resolves.toStrictEqual({ showcases: [] });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases");
  });
});

describe("showcase API calls part 2", () => {
  test("createShowcase posts without a name so the server picks the default", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_CREATED, { showcase: { id: 4, name: "Showcase" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(createShowcase()).resolves.toStrictEqual({
      showcase: { id: 4, name: "Showcase" },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases", {
      body: JSON.stringify({}),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});

describe("showcase API calls part 3", () => {
  test("createShowcase sends a name when one is given", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_CREATED, { showcase: { id: 5, name: "Summer" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createShowcase("Summer");

    expect(fetchMock).toHaveBeenCalledWith("/api/showcases", {
      body: JSON.stringify({ name: "Summer" }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});

describe("showcase API calls part 4", () => {
  test("renameShowcase PUTs the new name to the showcase", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_OK, { showcase: { id: 2, name: "Winter" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(renameShowcase(2, "Winter")).resolves.toStrictEqual({
      showcase: { id: 2, name: "Winter" },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/2", {
      body: JSON.stringify({ name: "Winter" }),
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });
  });
});

describe("showcase API calls part 5", () => {
  test("deleteShowcase DELETEs the showcase", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_OK, { success: true }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(deleteShowcase(SHOWCASE_ID)).resolves.toStrictEqual({
      success: true,
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3", {
      method: "DELETE",
    });
  });
});

describe("showcase API calls part 6", () => {
  test("reorderShowcases PUTs the full id order", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_OK, { showcases: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await reorderShowcases(SHOWCASE_ORDER);

    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/order", {
      body: JSON.stringify({ ids: SHOWCASE_ORDER }),
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });
  });
});

describe("showcase API calls part 7", () => {
  test("moveNode PUTs the new parent and final position", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_OK, { node: { id: 7, parent_node_id: 3 } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await moveNode(NODE_ID, PARENT_NODE_ID, 2);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/7/move", {
      body: JSON.stringify({ parent_node_id: 3, position: 2 }),
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });
  });
});

describe("showcase API calls part 8", () => {
  test("moveNode sends a null parent for the top level", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn((_url: string, _options?: unknown) =>
      jsonResponse(HTTP_OK, { node: { id: 7, parent_node_id: undefined } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await moveNode(NODE_ID, undefined, 0);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/7/move", {
      body: '{"parent_node_id":null,"position":0}',
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });
  });
});

describe("catalog entry API calls", () => {
  test("createCatalogEntry posts catalog metadata including notes", async () => {
    expect.hasAssertions();

    await runCatalogEntry();
  });
});

describe("duplicateNode", () => {
  test("a category copy sends only the target showcase", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_CREATED, { node: { id: 8 } });
    });

    await duplicateNode(SOURCE_NODE_ID, 2);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/3/duplicate", {
      body: JSON.stringify({ showcase_id: 2 }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});

describe("duplicateNode part 2", () => {
  test("a grouping copy sends the destination parent", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(HTTP_CREATED, { node: { id: 9 } });
    });

    await duplicateNode(SOURCE_NODE_ID, 2, DESTINATION_PARENT_ID);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/3/duplicate", {
      body: JSON.stringify({ parent_id: 7, showcase_id: 2 }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});
