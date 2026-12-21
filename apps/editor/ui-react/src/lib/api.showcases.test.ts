import { afterEach, describe, expect, test, vi } from "vitest";
import apiModule from "./api";
import textValue from "./text";

let {
  createCatalogEntry,
  createShowcase,
  deleteShowcase,
  duplicateNode,
  getShowcases,
  moveNode,
  renameShowcase,
  reorderShowcases,
} = apiModule;

const HTTP_OK = 200,
  HTTP_CREATED = 201,
  HTTP_MULTIPLE_CHOICES = 300,
  SHOWCASE_ID = 3,
  SHOWCASE_ORDER = [2, 1, SHOWCASE_ID],
  NODE_ID = 7,
  PARENT_NODE_ID = 3,
  SOURCE_NODE_ID = 3,
  DESTINATION_PARENT_ID = 7,
  stubFetch = function stubFetch(implementation: () => Promise<unknown>) {
    const fetchMock = vi.fn(implementation);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
  jsonResponse = function jsonResponse(status: number, body: unknown) {
    return {
      json: async () => body,
      ok: status >= HTTP_OK && status < HTTP_MULTIPLE_CHOICES,
      status,
    };
  },
  registerTestHooks = function registerTestHooks(): void {
    afterEach(() => {
      vi.unstubAllGlobals();
    });
  };

describe("showcase API calls", () => {
  registerTestHooks();

  test("getShowcases reads the list", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(HTTP_OK, { showcases: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getShowcases()).resolves.toStrictEqual({ showcases: [] });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases");
  });

  test("createShowcase posts without a name so the server picks the default", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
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

  test("createShowcase sends a name when one is given", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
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

  test("renameShowcase PUTs the new name to the showcase", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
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

  test("deleteShowcase DELETEs the showcase", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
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

  test("reorderShowcases PUTs the full id order", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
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

  test("moveNode PUTs the new parent and final position", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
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

  test("moveNode sends a null parent for the top level", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(HTTP_OK, { node: { id: 7, parent_node_id: undefined } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await moveNode(NODE_ID, undefined, 0);

    let [url, options] = fetchMock.mock.calls[0] as [string, RequestInit],
      body = JSON.parse(textValue(options.body)) as Record<string, unknown>;

    expect(url).toBe("/api/nodes/7/move");
    expect(options.headers).toStrictEqual({
      "Content-Type": "application/json",
    });
    expect(options.method).toBe("PUT");
    expect(body).toMatchObject({ position: 0 });
    expect(body.parent_node_id).toBeNull();
  });
});

describe("catalog entry API calls", () => {
  registerTestHooks();

  test("createCatalogEntry posts catalog metadata including notes", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
        jsonResponse(HTTP_CREATED, {
          node: { id: 9, node_type: "catalog_entry" },
        }),
      ),
      entry = {
        catalog_number: "22a",
        denomination: "20 lei",
        issue_date: "1877",
        notes: "Watch the overprint",
        source: "Pick catalog",
      };

    await expect(
      createCatalogEntry(SHOWCASE_ID, { entry, parentId: 7 }),
    ).resolves.toStrictEqual({ node: { id: 9, node_type: "catalog_entry" } });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3/nodes", {
      body: JSON.stringify({
        entry,
        node_type: "catalog_entry",
        parent_id: 7,
      }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});

describe("duplicateNode", () => {
  registerTestHooks();

  test("a category copy sends only the target showcase", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_CREATED, { node: { id: 8 } }),
    );

    await duplicateNode(SOURCE_NODE_ID, 2);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/3/duplicate", {
      body: JSON.stringify({ showcase_id: 2 }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });

  test("a grouping copy sends the destination parent", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_CREATED, { node: { id: 9 } }),
    );

    await duplicateNode(SOURCE_NODE_ID, 2, DESTINATION_PARENT_ID);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/3/duplicate", {
      body: JSON.stringify({ parent_id: 7, showcase_id: 2 }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});
