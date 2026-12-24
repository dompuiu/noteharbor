import apiCoverageSupport from "./api.coverage.support";
import apiModule from "../../src/lib/api";
import { expect } from "vitest";
import fixturesModule from "../support/fixtures";
import textValue from "../../src/lib/text";

var {
    clearAppData,
    createCategory,
    createCollection,
    createNote,
    createShowcaseNode,
    deleteCategory,
    deleteCollection,
    deleteNode,
    deleteNote,
    getCategories,
    getOperationStatus,
    getShowcaseTree,
    moveNote,
    renameCategory,
    renameCollection,
    reorderCollections,
    reorderNodes,
    reorderNotes,
    replaceCatalogEntryWithNote,
    updateCatalogEntry,
    updateNode,
    updateNote,
    updateNotesOwned,
    updateNotesTags,
  } = apiModule,
  { makeNoteInput } = fixturesModule;

interface FetchCallOptions {
  readonly body?: unknown;
  readonly headers?: unknown;
  readonly method?: string;
}

interface FetchMockView {
  readonly mock: {
    readonly calls: readonly (readonly [
      url: string,
      options: FetchCallOptions,
    ])[];
  };
}

const {
    CATALOG_ENTRY_NODE_ID,
    CATEGORY_ID,
    COLLECTION_ID,
    DELETED_NODE_ID,
    DELETED_NOTE_ID,
    DELETE_NODE_CALL_INDEX,
    MOVED_NOTE_ID,
    NESTED_NODE_IDS,
    NESTED_PARENT_NODE_ID,
    NESTED_REORDER_CALL_INDEX,
    NOTE_ID,
    REORDERED_COLLECTION_IDS,
    REORDERED_NOTE_IDS,
    REPLACED_ENTRY_NODE_ID,
    REPLACEMENT_NOTE_ID,
    REPLACE_ENTRY_CALL_INDEX,
    SHOWCASE_ID,
    TARGET_COLLECTION_ID,
    THIRD_COLLECTION_ID,
    TOP_LEVEL_NODE_IDS,
    TOP_LEVEL_REORDER_CALL_INDEX,
    UPDATED_NODE_ID,
    requestUrls,
    requireFetchOptions,
    requireFormData,
    stubJson,
  } = apiCoverageSupport,
  buildMultipartPayload = function buildMultipartPayload(): Parameters<
    typeof createNote
  >[0] {
    const file = new File(["front"], "front.png", { type: "image/png" }),
      back = new Blob(["back"], { type: "image/png" });
    return {
      ...makeNoteInput({
        scraped_data: { catalog: "Fr. 1" },
        tags: ["silver", "rare"],
      }),
      delete_image_back_full: false,
      delete_image_front_full: true,
      generate_image_back_thumbnail_from_full: false,
      generate_image_front_thumbnail_from_full: true,
      image_back_full: back,
      image_extra_url: "https://example.invalid/extra.jpg",
      image_front_full: file,
      image_front_thumbnail: undefined,
    };
  },
  submitMultipartNote =
    async function submitMultipartNote(): Promise<FetchMockView> {
      const fetchMock = stubJson({ note: { id: 1 } });
      await createNote(buildMultipartPayload(), COLLECTION_ID);
      return fetchMock;
    },
  expectIgnoredNonFileImageFields = function expectIgnoredNonFileImageFields(
    fetchMock: FetchMockView,
  ): void {
    const [[url, options]] = fetchMock.mock.calls;

    expect(url).toBe("/api/notes/3");
    expect(options.method).toBe("PUT");
    expect(options.body).toBeInstanceOf(FormData);
    expect(requireFormData(options.body).has("image_front_full")).toBe(false);
  },
  submitJsonNoteUpdate = async function submitJsonNoteUpdate(): Promise<void> {
    const jsonFetch = stubJson({ note: { id: 1 } });
    await updateNote(
      NOTE_ID,
      makeNoteInput({ denomination: "20 lei" }),
      TARGET_COLLECTION_ID,
    );
    {
      const [[jsonUrl, jsonOptions]] = jsonFetch.mock.calls;

      expect(jsonUrl).toBe("/api/collections/9/notes/3");
      expect(JSON.parse(textValue(jsonOptions.body))).toMatchObject({
        denomination: "20 lei",
      });
    }
  },
  exerciseCollectionMutations =
    async function exerciseCollectionMutations(): Promise<FetchMockView> {
      const fetchMock = stubJson({
        collection: { id: 1 },
        collections: [],
      });
      await createCollection();
      await createCollection("Vault");
      await renameCollection(2, "Renamed");
      await deleteCollection(THIRD_COLLECTION_ID);
      await reorderCollections(REORDERED_COLLECTION_IDS);
      return fetchMock;
    },
  moveNoteBefore = async function moveNoteBefore(): Promise<void> {
    await moveNote({
      collectionId: COLLECTION_ID,
      id: MOVED_NOTE_ID,
      position: {
        mode: "before",
        referenceId: 6,
      },
      targetCollectionId: TARGET_COLLECTION_ID,
    });
  },
  exerciseNoteMutations =
    async function exerciseNoteMutations(): Promise<FetchMockView> {
      const fetchMock = stubJson({ note: { id: 1 }, notes: [] });
      await reorderNotes(REORDERED_NOTE_IDS, COLLECTION_ID);
      await deleteNote(DELETED_NOTE_ID, COLLECTION_ID);
      await moveNoteBefore();
      await updateNotesTags({
        add: ["a"],
        collectionId: COLLECTION_ID,
        noteIds: [1, 2],
        remove: ["b"],
      });
      await updateNotesOwned(COLLECTION_ID, [1, 2], true);
      await clearAppData();
      return fetchMock;
    },
  exerciseCategoryAndTreeCalls =
    async function exerciseCategoryAndTreeCalls(): Promise<FetchMockView> {
      const fetchMock = stubJson({ ok: true });
      await getOperationStatus();
      await getCategories();
      await createCategory("Romania");
      await deleteCategory(CATEGORY_ID);
      await renameCategory(CATEGORY_ID, "Moldavia");
      await getShowcaseTree(SHOWCASE_ID);
      return fetchMock;
    },
  exerciseShowcaseNodeMutations =
    async function exerciseShowcaseNodeMutations(): Promise<FetchMockView> {
      const fetchMock = stubJson({ node: { id: 1 }, nodes: [] });
      await createShowcaseNode(2, { node_type: "note" });
      await updateNode(UPDATED_NODE_ID, { name: "Group" });
      await updateCatalogEntry(CATALOG_ENTRY_NODE_ID, {
        catalog_number: "Fr. 1",
      });
      await replaceCatalogEntryWithNote(
        REPLACED_ENTRY_NODE_ID,
        REPLACEMENT_NOTE_ID,
      );
      await deleteNode(DELETED_NODE_ID);
      await reorderNodes(2, undefined, TOP_LEVEL_NODE_IDS);
      await reorderNodes(2, NESTED_PARENT_NODE_ID, NESTED_NODE_IDS);
      return fetchMock;
    },
  expectNodeRouteBodies = function expectNodeRouteBodies(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock.mock.calls[2][1]).toMatchObject({
      body: JSON.stringify({ entry: { catalog_number: "Fr. 1" } }),
    });
    expect(fetchMock.mock.calls[REPLACE_ENTRY_CALL_INDEX][1]).toMatchObject({
      body: JSON.stringify({
        node_type: "note",
        note_id: REPLACEMENT_NOTE_ID,
      }),
    });
  },
  expectShowcaseNodeRoutes = function expectShowcaseNodeRoutes(
    fetchMock: FetchMockView,
  ): void {
    expect(requestUrls(fetchMock)).toStrictEqual([
      "/api/showcases/2/nodes",
      "/api/nodes/3",
      "/api/nodes/4",
      "/api/nodes/5",
      "/api/nodes/6",
      "/api/nodes/order",
      "/api/nodes/order",
    ]);

    expectNodeRouteBodies(fetchMock);

    expect(fetchMock.mock.calls[DELETE_NODE_CALL_INDEX][1]).toStrictEqual({
      method: "DELETE",
    });
  },
  expectTopLevelReorder = function expectTopLevelReorder(
    fetchMock: FetchMockView,
  ): void {
    const options = requireFetchOptions(
        fetchMock,
        TOP_LEVEL_REORDER_CALL_INDEX,
      ),
      body: unknown = JSON.parse(textValue(options.body));

    expect(options.method).toBe("PUT");
    expect(body).toMatchObject({
      node_ids: TOP_LEVEL_NODE_IDS,
      showcase_id: 2,
    });
    expect(JSON.stringify(body)).toContain('"parent_node_id":null');
  },
  expectShowcaseNodeBodies = function expectShowcaseNodeBodies(
    fetchMock: FetchMockView,
  ): void {
    expectTopLevelReorder(fetchMock);

    expect(fetchMock.mock.calls[NESTED_REORDER_CALL_INDEX][1]).toMatchObject({
      body: JSON.stringify({
        node_ids: NESTED_NODE_IDS,
        parent_node_id: NESTED_PARENT_NODE_ID,
        showcase_id: 2,
      }),
    });
  },
  apiCoverageMutationsSupport = {
    exerciseCategoryAndTreeCalls,
    exerciseCollectionMutations,
    exerciseNoteMutations,
    exerciseShowcaseNodeMutations,
    expectIgnoredNonFileImageFields,
    expectShowcaseNodeBodies,
    expectShowcaseNodeRoutes,
    submitJsonNoteUpdate,
    submitMultipartNote,
  };

export default apiCoverageMutationsSupport;
