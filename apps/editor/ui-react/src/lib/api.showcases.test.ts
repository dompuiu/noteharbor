import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createCatalogEntry,
  createShowcase,
  deleteShowcase,
  duplicateNode,
  getShowcases,
  moveNode,
  renameShowcase,
  reorderShowcases,
  updateCatalogEntry,
} from "./api";

function stubFetch(implementation: () => Promise<unknown>) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("showcase API calls", () => {
  test("getShowcases reads the list", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(200, { showcases: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getShowcases()).resolves.toEqual({ showcases: [] });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases");
  });

  test("createShowcase posts without a name so the server picks the default", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(201, { showcase: { id: 4, name: "Showcase" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(createShowcase()).resolves.toEqual({
      showcase: { id: 4, name: "Showcase" },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  });

  test("createShowcase sends a name when one is given", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(201, { showcase: { id: 5, name: "Summer" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createShowcase("Summer");

    expect(fetchMock).toHaveBeenCalledWith("/api/showcases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Summer" }),
    });
  });

  test("renameShowcase PUTs the new name to the showcase", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(200, { showcase: { id: 2, name: "Winter" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(renameShowcase(2, "Winter")).resolves.toEqual({
      showcase: { id: 2, name: "Winter" },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/2", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Winter" }),
    });
  });

  test("deleteShowcase DELETEs the showcase", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(200, { success: true }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(deleteShowcase(3)).resolves.toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3", {
      method: "DELETE",
    });
  });

  test("reorderShowcases PUTs the full id order", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(200, { showcases: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await reorderShowcases([2, 1, 3]);

    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [2, 1, 3] }),
    });
  });

  test("moveNode PUTs the new parent and final position", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(200, { node: { id: 7, parent_node_id: 3 } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await moveNode(7, 3, 2);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/7/move", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parent_node_id: 3, position: 2 }),
    });
  });

  test("moveNode sends a null parent for the top level", async () => {
    const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
      jsonResponse(200, { node: { id: 7, parent_node_id: null } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await moveNode(7, null, 0);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/7/move", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parent_node_id: null, position: 0 }),
    });
  });
});

describe("catalog entry API calls", () => {
  test("createCatalogEntry posts catalog metadata including notes", async () => {
    const fetchMock = stubFetch(async () =>
      jsonResponse(201, { node: { id: 9, node_type: "catalog_entry" } }),
    );

    const entry = {
      catalog_number: "22a",
      denomination: "20 lei",
      issue_date: "1877",
      source: "Pick catalog",
      notes: "Watch the overprint",
    };

    await expect(
      createCatalogEntry(3, { parentId: 7, entry }),
    ).resolves.toEqual({ node: { id: 9, node_type: "catalog_entry" } });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3/nodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        node_type: "catalog_entry",
        parent_id: 7,
        entry,
      }),
    });
  });
});

describe("duplicateNode", () => {
  test("a category copy sends only the target showcase", async () => {
    const fetchMock = stubFetch(async () =>
      jsonResponse(201, { node: { id: 8 } }),
    );

    await duplicateNode(3, 2);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/3/duplicate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showcase_id: 2 }),
    });
  });

  test("a grouping copy sends the destination parent", async () => {
    const fetchMock = stubFetch(async () =>
      jsonResponse(201, { node: { id: 9 } }),
    );

    await duplicateNode(3, 2, 7);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/3/duplicate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showcase_id: 2, parent_id: 7 }),
    });
  });
});
