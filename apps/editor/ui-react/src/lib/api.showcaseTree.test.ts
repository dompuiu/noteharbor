import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createCategory,
  createShowcaseNode,
  deleteNode,
  getCategories,
  getShowcaseTree,
  renameCategory,
  reorderNodes,
  updateNode,
} from "./api";

const HTTP_OK_STATUS = 200,
  HTTP_CREATED_STATUS = 201,
  HTTP_REDIRECT_STATUS = 300,
  SHOWCASE_ID = 3,
  NODE_ID = 5,
  PARENT_NODE_ID = 7,
  SECOND_NODE_ID = 9,
  THIRD_NODE_ID = 4,
  stubFetch = function stubFetch(implementation: () => Promise<unknown>) {
    const fetchMock = vi.fn(implementation);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
  jsonResponse = function jsonResponse(status: number, body: unknown) {
    return {
      ok: status >= HTTP_OK_STATUS && status < HTTP_REDIRECT_STATUS,
      status,
      json: async () => body,
    };
  };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("category API calls", () => {
  test("getCategories reads the label pool", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_OK_STATUS, { categories: [] }),
    );

    await expect(getCategories()).resolves.toEqual({ categories: [] });
    expect(fetchMock).toHaveBeenCalledWith("/api/categories");
  });

  test("createCategory posts the name", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_CREATED_STATUS, {
        category: { id: 1, name: "Themes" },
      }),
    );

    await createCategory("Themes");

    expect(fetchMock).toHaveBeenCalledWith("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Themes" }),
    });
  });

  test("renameCategory puts the new name", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_OK_STATUS, { category: { id: 2, name: "Renamed" } }),
    );

    await renameCategory(2, "Renamed");

    expect(fetchMock).toHaveBeenCalledWith("/api/categories/2", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Renamed" }),
    });
  });
});

describe("showcase tree API calls", () => {
  test("getShowcaseTree reads one showcase's tree", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_OK_STATUS, { showcase_id: 3, nodes: [] }),
    );

    await expect(getShowcaseTree(SHOWCASE_ID)).resolves.toEqual({
      showcase_id: 3,
      nodes: [],
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3/tree");
  });

  test("createShowcaseNode posts the node descriptor", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_CREATED_STATUS, { node: { id: 5 } }),
    );

    await createShowcaseNode(SHOWCASE_ID, {
      type: "category",
      category_id: 1,
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3/nodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "category", category_id: 1 }),
    });
  });

  test("updateNode puts the rename", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_OK_STATUS, { node: { id: 5 } }),
    );

    await updateNode(NODE_ID, { name: "New" });

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/5", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "New" }),
    });
  });

  test("deleteNode deletes the placement", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_OK_STATUS, { success: true }),
    );

    await expect(deleteNode(NODE_ID)).resolves.toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/5", {
      method: "DELETE",
    });
  });

  test("reorderNodes PUTs the parent and the full child order", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_OK_STATUS, { nodes: [] }),
    );

    await reorderNodes(SHOWCASE_ID, PARENT_NODE_ID, [
      NODE_ID,
      SECOND_NODE_ID,
      THIRD_NODE_ID,
    ]);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        showcase_id: 3,
        parent_node_id: 7,
        node_ids: [NODE_ID, SECOND_NODE_ID, THIRD_NODE_ID],
      }),
    });
  });

  test("reorderNodes sends a null parent for the top level", async () => {
    expect.hasAssertions();

    const fetchMock = stubFetch(async () =>
      jsonResponse(HTTP_OK_STATUS, { nodes: [] }),
    );

    await reorderNodes(SHOWCASE_ID, null, [NODE_ID, THIRD_NODE_ID]);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        showcase_id: 3,
        parent_node_id: null,
        node_ids: [NODE_ID, THIRD_NODE_ID],
      }),
    });
  });
});
