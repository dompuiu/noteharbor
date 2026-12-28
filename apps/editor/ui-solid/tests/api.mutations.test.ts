/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements -- API endpoint cases share request helpers and assertions. */
import { describe, expect, test, vi } from "vitest";
import apiModule from "../src/lib/api";

const {
    createCollection,
    deleteCollection,
    deleteNode,
    getShowcaseTree,
    getTags,
    renameCollection,
    reorderCollections,
    reorderNodes,
    replaceCatalogEntryWithNote,
    updateCatalogEntry,
    updateNode,
  } = apiModule,
  RESPONSE_OK = 200,
  COLLECTION_ID = 2,
  SHOWCASE_ID = 3,
  NODE_ID = 7,
  NOTE_ID = 9,
  PARENT_ID = 5,
  stubFetch = function stubFetch(body: unknown): {
    readonly fetchMock: ReturnType<typeof vi.fn>;
  } {
    const fetchMock = vi.fn(async (): Promise<unknown> => {
      await Promise.resolve();
      return {
        json: async (): Promise<unknown> => {
          await Promise.resolve();
          return body;
        },
        ok: true,
        status: RESPONSE_OK,
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    return { fetchMock };
  },
  expectCall = function expectCall(
    // eslint-disable-next-line typescript/prefer-readonly-parameter-types -- Vitest mock handle is only asserted, not mutated.
    fetchMock: ReturnType<typeof vi.fn>,
    url: string,
    options?: Readonly<Record<string, unknown>>,
  ): void {
    if (options === undefined) {
      expect(fetchMock).toHaveBeenCalledWith(url);

      return;
    }

    expect(fetchMock).toHaveBeenCalledWith(url, options);
  },
  runCollectionCalls = async function runCollectionCalls(): Promise<void> {
    {
      const { fetchMock } = stubFetch({ collection: { id: COLLECTION_ID } }),
        headers = { "Content-Type": "application/json" };
      await renameCollection(COLLECTION_ID, "Winter");
      expectCall(fetchMock, "/api/collections/2", {
        body: JSON.stringify({ name: "Winter" }),
        headers,
        method: "PUT",
      });
    }
    {
      const { fetchMock } = stubFetch({ collection: { id: COLLECTION_ID } });
      await deleteCollection(COLLECTION_ID);
      expectCall(fetchMock, "/api/collections/2", { method: "DELETE" });
    }
    {
      const { fetchMock } = stubFetch({ collections: [] });
      await reorderCollections([COLLECTION_ID, 1]);
      expectCall(fetchMock, "/api/collections/reorder", {
        body: JSON.stringify({ ids: [COLLECTION_ID, 1] }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
    }
    {
      const { fetchMock } = stubFetch({});
      await createCollection("");
      expectCall(fetchMock, "/api/collections", {
        body: "{}",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
    }
  },
  runTagCalls = async function runTagCalls(): Promise<void> {
    {
      const { fetchMock } = stubFetch({ tags: ["one"] });

      await expect(getTags()).resolves.toStrictEqual({ tags: ["one"] });

      expectCall(fetchMock, "/api/tags/suggestions");
    }
    {
      const { fetchMock } = stubFetch({ tags: [] });
      await getTags(COLLECTION_ID);
      expectCall(
        fetchMock,
        `/api/collections/${COLLECTION_ID}/tags/suggestions`,
      );
    }
  },
  runNodeCalls = async function runNodeCalls(): Promise<void> {
    {
      const { fetchMock } = stubFetch({ tree: { id: SHOWCASE_ID } });
      await getShowcaseTree(SHOWCASE_ID);
      expectCall(fetchMock, `/api/showcases/${SHOWCASE_ID}/tree`);
    }
    {
      const { fetchMock } = stubFetch({ node: { id: NODE_ID } });
      await deleteNode(NODE_ID);
      expectCall(fetchMock, `/api/nodes/${NODE_ID}`, { method: "DELETE" });
    }
  },
  runNodeUpdates = async function runNodeUpdates(): Promise<void> {
    {
      const { fetchMock } = stubFetch({ node: { id: NODE_ID } });
      await updateNode(NODE_ID, { cover_note_id: undefined });
      expectCall(fetchMock, `/api/nodes/${NODE_ID}`, {
        body: '{"cover_note_id":null}',
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
    }
    {
      const { fetchMock } = stubFetch({ node: { id: NODE_ID } });
      await updateCatalogEntry(NODE_ID, { notes: "Picked" });
      expectCall(fetchMock, `/api/nodes/${NODE_ID}`, {
        body: JSON.stringify({ entry: { notes: "Picked" } }),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
    }
    {
      const { fetchMock } = stubFetch({ node: { id: NODE_ID } });
      await replaceCatalogEntryWithNote(NODE_ID, NOTE_ID);
      expectCall(fetchMock, `/api/nodes/${NODE_ID}`, {
        body: JSON.stringify({ node_type: "note", note_id: NOTE_ID }),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
    }
  },
  runNodeReorders = async function runNodeReorders(): Promise<void> {
    const headers = { "Content-Type": "application/json" };
    {
      const { fetchMock } = stubFetch({ nodes: [] });
      await reorderNodes(SHOWCASE_ID, undefined, [2, 1]);
      expectCall(fetchMock, "/api/nodes/order", {
        body: `{"node_ids":[2,1],"parent_node_id":null,"showcase_id":${SHOWCASE_ID}}`,
        headers,
        method: "PUT",
      });
    }
    {
      const { fetchMock } = stubFetch({ nodes: [] });
      await reorderNodes(SHOWCASE_ID, PARENT_ID, [2]);
      expectCall(fetchMock, "/api/nodes/order", {
        body: JSON.stringify({
          node_ids: [2],
          parent_node_id: PARENT_ID,
          showcase_id: SHOWCASE_ID,
        }),
        headers,
        method: "PUT",
      });
    }
  };

describe("collection mutation API calls", () => {
  test("sends rename, delete, reorder, and blank-create requests", async () => {
    expect.hasAssertions();

    await runCollectionCalls();
  });
});

describe("tag API calls", () => {
  test("reads both tag suggestion bases", async () => {
    expect.hasAssertions();

    await runTagCalls();
  });
});

describe("node API calls", () => {
  test("reads trees and deletes nodes", async () => {
    expect.hasAssertions();

    await runNodeCalls();
  });

  test("updates nodes and catalog entries", async () => {
    expect.hasAssertions();

    await runNodeUpdates();
  });

  test("reorders nodes with an optional parent", async () => {
    expect.hasAssertions();

    await runNodeReorders();
  });
});
