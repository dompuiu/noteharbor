import { type Mock, describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import textValue from "../../src/lib/text";

interface FetchInit {
  readonly body?: unknown;
  readonly headers?: unknown;
  readonly method?: string;
}

const {
    createCategory,
    createShowcaseNode,
    deleteNode,
    getCategories,
    getShowcaseTree,
    renameCategory,
    reorderNodes,
    updateNode,
  } = apiModule,
  HTTP_OK_STATUS = 200,
  HTTP_CREATED_STATUS = 201,
  HTTP_REDIRECT_STATUS = 300,
  SHOWCASE_ID = 3,
  NODE_ID = 5,
  PARENT_NODE_ID = 7,
  SECOND_NODE_ID = 9,
  THIRD_NODE_ID = 4,
  stubFetch = function stubFetch(
    implementation: (url: string, options?: FetchInit) => Promise<unknown>,
  ): Mock<(url: string, options?: FetchInit) => Promise<unknown>> {
    const fetchMock = vi.fn(implementation);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
  parseJsonBody = function parseJsonBody(body: unknown): unknown {
    const parsed: unknown = JSON.parse(textValue(body));
    return parsed;
  },
  expectNullProperty = function expectNullProperty(
    value: unknown,
    property: string,
  ): void {
    expect(value).toHaveProperty(property);

    if (value !== null && value !== undefined && typeof value === "object") {
      expect(Reflect.get(value, property)).toBeNull();
    }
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
      ok: status >= HTTP_OK_STATUS && status < HTTP_REDIRECT_STATUS,
      status,
    };
  },
  stubConstantFetch = function stubConstantFetch(
    status: number,
    body: unknown,
  ): ReturnType<typeof stubFetch> {
    return stubFetch(async () => {
      await Promise.resolve();
      return jsonResponse(status, body);
    });
  },
  expectTopLevelReorder = function expectTopLevelReorder(
    url: string,
    options: FetchInit | undefined,
    body: unknown,
  ): void {
    expect(url).toBe("/api/nodes/order");
    expect(options?.headers).toStrictEqual({
      "Content-Type": "application/json",
    });
    expect(options?.method).toBe("PUT");
    expect(body).toMatchObject({
      node_ids: [NODE_ID, THIRD_NODE_ID],
      showcase_id: 3,
    });

    expectNullProperty(body, "parent_node_id");
  },
  runClearsCover = async function runClearsCover(): Promise<void> {
    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, {
      node: { id: NODE_ID },
    });

    await updateNode(NODE_ID, { cover_note_id: undefined });
    await updateNode(NODE_ID, { name: "New" });

    {
      const { calls } = fetchMock.mock,
        clearBody = parseJsonBody(calls[0]?.[1]?.body);

      expectNullProperty(clearBody, "cover_note_id");

      expect(parseJsonBody(calls[1]?.[1]?.body)).toStrictEqual({
        name: "New",
      });
    }
  },
  runReorderParent = async function runReorderParent(): Promise<void> {
    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, { nodes: [] });

    await reorderNodes(SHOWCASE_ID, PARENT_NODE_ID, [
      NODE_ID,
      SECOND_NODE_ID,
      THIRD_NODE_ID,
    ]);

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/order", {
      body: JSON.stringify({
        node_ids: [NODE_ID, SECOND_NODE_ID, THIRD_NODE_ID],
        parent_node_id: 7,
        showcase_id: 3,
      }),
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });
  },
  runTopLevelReorder = async function runTopLevelReorder(): Promise<void> {
    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, { nodes: [] });

    await reorderNodes(SHOWCASE_ID, undefined, [NODE_ID, THIRD_NODE_ID]);

    {
      const [[url, options]] = fetchMock.mock.calls,
        body = parseJsonBody(options?.body);

      expectTopLevelReorder(url, options, body);
    }
  };

describe("category API calls", () => {
  test("getCategories reads the label pool", async () => {
    expect.hasAssertions();

    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, { categories: [] });

    await expect(getCategories()).resolves.toStrictEqual({ categories: [] });
    expect(fetchMock).toHaveBeenCalledWith("/api/categories");
  });
});

describe("category API calls part 2", () => {
  test("createCategory posts the name", async () => {
    expect.hasAssertions();

    const fetchMock = stubConstantFetch(HTTP_CREATED_STATUS, {
      category: { id: 1, name: "Themes" },
    });

    await createCategory("Themes");

    expect(fetchMock).toHaveBeenCalledWith("/api/categories", {
      body: JSON.stringify({ name: "Themes" }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});

describe("category API calls part 3", () => {
  test("renameCategory puts the new name", async () => {
    expect.hasAssertions();

    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, {
      category: { id: 2, name: "Renamed" },
    });

    await renameCategory(2, "Renamed");

    expect(fetchMock).toHaveBeenCalledWith("/api/categories/2", {
      body: JSON.stringify({ name: "Renamed" }),
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });
  });
});

describe("showcase tree API calls", () => {
  test("getShowcaseTree reads one showcase's tree", async () => {
    expect.hasAssertions();

    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, {
      nodes: [],
      showcase_id: 3,
    });

    await expect(getShowcaseTree(SHOWCASE_ID)).resolves.toStrictEqual({
      nodes: [],
      showcase_id: 3,
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3/tree");
  });
});

describe("showcase tree API calls part 2", () => {
  test("createShowcaseNode posts the node descriptor", async () => {
    expect.hasAssertions();

    const fetchMock = stubConstantFetch(HTTP_CREATED_STATUS, {
      node: { id: 5 },
    });

    await createShowcaseNode(SHOWCASE_ID, {
      category_id: 1,
      type: "category",
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/showcases/3/nodes", {
      body: JSON.stringify({ category_id: 1, type: "category" }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });
});

describe("showcase tree API calls part 3", () => {
  test("updateNode puts the rename", async () => {
    expect.hasAssertions();

    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, { node: { id: 5 } });

    await updateNode(NODE_ID, { name: "New" });

    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/5", {
      body: JSON.stringify({ name: "New" }),
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });
  });
});

describe("showcase tree API calls part 4", () => {
  test("updateNode clears a cover with an explicit null and leaves other updates alone", async () => {
    expect.hasAssertions();

    await runClearsCover();
  });
});

describe("showcase tree API calls part 5", () => {
  test("deleteNode deletes the placement", async () => {
    expect.hasAssertions();

    const fetchMock = stubConstantFetch(HTTP_OK_STATUS, { success: true });

    await expect(deleteNode(NODE_ID)).resolves.toStrictEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/5", {
      method: "DELETE",
    });
  });
});

describe("showcase tree API calls part 6", () => {
  test("reorderNodes PUTs the parent and the full child order", async () => {
    expect.hasAssertions();

    await runReorderParent();
  });
});

describe("showcase tree API calls part 7", () => {
  test("reorderNodes sends a null parent for the top level", async () => {
    expect.hasAssertions();

    await runTopLevelReorder();
  });
});
