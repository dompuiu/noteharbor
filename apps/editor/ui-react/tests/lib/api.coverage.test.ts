import { type Mock, describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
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
    exportArchive,
    getCategories,
    getNote,
    getNoteSiblings,
    getNotes,
    getOperationStatus,
    getShowcaseTree,
    getTags,
    importArchive,
    moveNote,
    renameCategory,
    renameCollection,
    reorderCollections,
    reorderNodes,
    reorderNotes,
    replaceCatalogEntryWithNote,
    scrapePreview,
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

interface FakeXhrMock {
  readonly mock: {
    readonly calls: readonly (readonly unknown[])[];
  };
}

type FakeXhrView = Readonly<{
  readonly dispatchUploadLoad: () => void;
  readonly dispatchUploadProgress: (
    loaded: number,
    total: number,
    isLengthComputable: boolean,
  ) => void;
  readonly emit: (type: string) => void;
  readonly open: FakeXhrMock;
  readonly send: FakeXhrMock;
}>;

const HTTP_CREATED = 201,
  HTTP_OK = 200,
  HTTP_MULTIPLE_CHOICES = 300,
  HTTP_INTERNAL_SERVER_ERROR = 500,
  COLLECTION_ID = 7,
  TARGET_COLLECTION_ID = 9,
  NOTE_ID = 3,
  UPLOAD_LOADED = 50,
  UPLOAD_PARTIAL = 10,
  UPLOAD_TOTAL = 100,
  FILTERED_COLLECTION_ID = 4,
  GLOBAL_NOTE_ID = 5,
  SCOPED_NOTE_ID = 6,
  SCOPED_COLLECTION_ID = 8,
  THIRD_COLLECTION_ID = 3,
  REORDERED_COLLECTION_IDS = [2, 1, THIRD_COLLECTION_ID],
  DELETE_COLLECTION_CALL_INDEX = 3,
  REORDER_COLLECTIONS_CALL_INDEX = 4,
  REORDERED_NOTE_IDS = [NOTE_ID, 2],
  DELETED_NOTE_ID = 4,
  MOVED_NOTE_ID = 5,
  UPDATE_TAGS_CALL_INDEX = 3,
  UPDATE_OWNERSHIP_CALL_INDEX = 4,
  CLEAR_APP_DATA_CALL_INDEX = 5,
  SCOPED_TAGS_COLLECTION_ID = 5,
  CATEGORY_ID = 4,
  SHOWCASE_ID = 6,
  DELETE_CATEGORY_CALL_INDEX = 3,
  RENAME_CATEGORY_CALL_INDEX = 4,
  UPDATED_NODE_ID = 3,
  CATALOG_ENTRY_NODE_ID = 4,
  REPLACED_ENTRY_NODE_ID = 5,
  REPLACEMENT_NOTE_ID = 9,
  DELETED_NODE_ID = 6,
  NESTED_PARENT_NODE_ID = 8,
  TOP_LEVEL_NODE_IDS = [UPDATED_NODE_ID, CATALOG_ENTRY_NODE_ID],
  NESTED_NODE_IDS = [REPLACED_ENTRY_NODE_ID],
  REPLACE_ENTRY_CALL_INDEX = 3,
  DELETE_NODE_CALL_INDEX = 4,
  TOP_LEVEL_REORDER_CALL_INDEX = 5,
  NESTED_REORDER_CALL_INDEX = 6,
  originalCreateObjectURL = URL.createObjectURL.bind(URL),
  originalRevokeObjectURL = URL.revokeObjectURL.bind(URL),
  FakeXMLHttpRequest = class FakeXMLHttpRequest extends EventTarget {
    public static instances: FakeXMLHttpRequest[] = [];
    public static nextStatus = HTTP_OK;
    public static nextResponse = "{}";
    public readonly upload = new EventTarget();
    public readonly status = 0;
    public readonly responseText = "";
    public readonly open = vi.fn();
    public readonly send = vi.fn();
    public readonly aborted = false;
    public readonly emit = (type: string): void => {
      this.dispatchEvent(new Event(type));
    };
    public readonly dispatchUploadLoad = (): void => {
      this.upload.dispatchEvent(new Event("load"));
    };
    public readonly dispatchUploadProgress = (
      loaded: number,
      total: number,
      isLengthComputable: boolean,
    ): void => {
      this.upload.dispatchEvent(
        new ProgressEvent("progress", {
          lengthComputable: isLengthComputable,
          loaded,
          total,
        }),
      );
    };

    public constructor() {
      super();
      FakeXMLHttpRequest.instances.push(this);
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
      ok: status >= HTTP_OK && status < HTTP_MULTIPLE_CHOICES,
      status,
    };
  },
  stubJson = function stubJson(
    body?: unknown,
  ): Mock<
    (
      url: string,
      options: FetchCallOptions,
    ) => Promise<{ json: () => Promise<unknown>; ok: boolean; status: number }>
  > {
    const responseBody = body ?? { ok: true },
      fetchMock = vi.fn<
        (
          url: string,
          options: FetchCallOptions,
        ) => Promise<{
          json: () => Promise<unknown>;
          ok: boolean;
          status: number;
        }>
      >(async () => {
        await Promise.resolve();
        return jsonResponse(HTTP_OK, responseBody);
      });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
  requireFormData = function requireFormData(value: unknown): FormData {
    if (!(value instanceof FormData)) {
      throw new TypeError("expected FormData");
    }
    return value;
  },
  requireFile = function requireFile(value: unknown): File {
    if (!(value instanceof File)) {
      throw new TypeError("expected File");
    }
    return value;
  },
  requestUrls = function requestUrls(
    fetchMock: FetchMockView,
  ): readonly string[] {
    const urls: string[] = [];
    for (const call of fetchMock.mock.calls) {
      const [url] = call;
      urls[urls.length] = url;
    }
    return urls;
  },
  requireFetchOptions = function requireFetchOptions(
    fetchMock: FetchMockView,
    index: number,
  ): FetchCallOptions {
    const call = fetchMock.mock.calls.at(index);
    if (!call) {
      throw new TypeError(`missing fetch call ${index}`);
    }
    return call[1];
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    });
  },
  submitMultipartNote =
    async function submitMultipartNote(): Promise<FetchMockView> {
      const fetchMock = stubJson({ note: { id: 1 } }),
        file = new File(["front"], "front.png", { type: "image/png" }),
        back = new Blob(["back"], { type: "image/png" }),
        payload = {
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

      await createNote(payload, COLLECTION_ID);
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
  exerciseNoteMutations =
    async function exerciseNoteMutations(): Promise<FetchMockView> {
      const fetchMock = stubJson({ note: { id: 1 }, notes: [] });
      await reorderNotes(REORDERED_NOTE_IDS, COLLECTION_ID);
      await deleteNote(DELETED_NOTE_ID, COLLECTION_ID);
      await moveNote({
        collectionId: COLLECTION_ID,
        id: MOVED_NOTE_ID,
        position: {
          mode: "before",
          referenceId: 6,
        },
        targetCollectionId: TARGET_COLLECTION_ID,
      });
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
    expect(fetchMock.mock.calls[2][1]).toMatchObject({
      body: JSON.stringify({ entry: { catalog_number: "Fr. 1" } }),
    });
    expect(fetchMock.mock.calls[REPLACE_ENTRY_CALL_INDEX][1]).toMatchObject({
      body: JSON.stringify({
        node_type: "note",
        note_id: REPLACEMENT_NOTE_ID,
      }),
    });
    expect(fetchMock.mock.calls[DELETE_NODE_CALL_INDEX][1]).toStrictEqual({
      method: "DELETE",
    });
  },
  expectShowcaseNodeBodies = function expectShowcaseNodeBodies(
    fetchMock: FetchMockView,
  ): void {
    {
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
    }

    expect(fetchMock.mock.calls[NESTED_REORDER_CALL_INDEX][1]).toMatchObject({
      body: JSON.stringify({
        node_ids: NESTED_NODE_IDS,
        parent_node_id: NESTED_PARENT_NODE_ID,
        showcase_id: 2,
      }),
    });
  },
  uploadArchiveWithProgress = function uploadArchiveWithProgress(): {
    progressEvents: unknown[];
    promise: Promise<unknown>;
  } {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const progressEvents: unknown[] = [],
      onProgress = vi.fn((event: unknown) => {
        progressEvents.push(event);
      }),
      promise = importArchive(new File(["zip"], "backup.zip"), onProgress);
    return { progressEvents, promise };
  },
  expectArchiveRequestOpen = function expectArchiveRequestOpen(
    xhr: FakeXhrView,
  ): void {
    expect(xhr.open.mock.calls[0]).toStrictEqual([
      "POST",
      "/api/archive/import?mode=replace",
    ]);
    expect(xhr.send.mock.calls.length).toBeGreaterThan(0);
  },
  reportArchiveUploadProgress = function reportArchiveUploadProgress(
    xhr: FakeXhrView,
    progressEvents: readonly unknown[],
  ): void {
    xhr.dispatchUploadProgress(UPLOAD_LOADED, UPLOAD_TOTAL, true);
    xhr.dispatchUploadProgress(UPLOAD_PARTIAL, 0, false);
    xhr.dispatchUploadLoad();

    expect(progressEvents).toStrictEqual([
      { loaded: 50, percent: 50, phase: "uploading", total: 100 },
      {
        loaded: 10,
        percent: undefined,
        phase: "uploading",
        total: undefined,
      },
      {
        loaded: undefined,
        percent: 100,
        phase: "processing",
        total: undefined,
      },
    ]);
  },
  completeArchiveUpload = function completeArchiveUpload(
    xhr: FakeXhrView,
    progressEvents: readonly unknown[],
  ): void {
    expectArchiveRequestOpen(xhr);
    reportArchiveUploadProgress(xhr, progressEvents);
    Reflect.set(xhr, "status", HTTP_CREATED);
    Reflect.set(xhr, "responseText", JSON.stringify({ success: true }));
    xhr.emit("load");
  },
  beginArchiveImport = function beginArchiveImport(mode: string): {
    promise: Promise<unknown>;
    xhr: FakeXhrView;
  } {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const promise = importArchive(new Blob(["zip"]), undefined, mode),
      [xhr] = FakeXMLHttpRequest.instances;
    return { promise, xhr };
  },
  expectImportRejected = async function expectImportRejected(
    promise: Readonly<Promise<unknown>>,
    xhr: FakeXhrView,
    outcome: {
      readonly reason: string;
      readonly responseText: string;
      readonly status: number;
    },
  ): Promise<void> {
    Reflect.set(xhr, "status", outcome.status);
    Reflect.set(xhr, "responseText", outcome.responseText);
    xhr.emit("load");

    await expect(promise).rejects.toMatchObject({ reason: outcome.reason });
  },
  stubFailedScrapeFetch = function stubFailedScrapeFetch(): void {
    vi.unstubAllGlobals();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: () => ({ error: "network down" }),
        ok: false,
        status: 500,
      }),
    );
  };

describe("note form payloads", () => {
  test("builds multipart note route with text fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await submitMultipartNote(),
        [[url, options]] = fetchMock.mock.calls,
        form = requireFormData(options.body);

      expect(url).toBe("/api/collections/7/notes");
      expect(options.method).toBe("POST");
      expect(options.headers).toBeUndefined();
      expect(form.get("scraped_data")).toBe(
        JSON.stringify({ catalog: "Fr. 1" }),
      );
      expect(form.get("image_extra_url")).toBe(
        "https://example.invalid/extra.jpg",
      );
    });
  });

  test("builds multipart image fields and omits the thumbnail", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await submitMultipartNote(),
        [[, options]] = fetchMock.mock.calls,
        form = requireFormData(options.body);

      // Jsdom returns a cross-realm array from FormData.getAll.
      // Copying it locally keeps the prototype check of toStrictEqual valid.
      expect([...form.getAll("tags")]).toStrictEqual(["silver", "rare"]);
      expect(form.get("image_front_full")).toBeInstanceOf(File);
      expect(requireFile(form.get("image_front_full")).name).toBe("front.png");
      expect(requireFile(form.get("image_back_full")).name).toBe(
        "image_back_full.png",
      );
      expect(form.has("image_front_thumbnail")).toBe(false);
    });
  });

  test("builds multipart image flag fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await submitMultipartNote(),
        [[, options]] = fetchMock.mock.calls,
        form = requireFormData(options.body);

      expect(form.get("delete_image_front_full")).toBe("true");
      expect(form.get("delete_image_back_full")).toBe("false");
      expect(form.get("generate_image_front_thumbnail_from_full")).toBe("true");
      expect(form.get("generate_image_back_thumbnail_from_full")).toBe("false");
    });
  });

  test("ignores non-file image fields and uses JSON without file fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = stubJson({ note: { id: 1 } }),
        payload = {
          ...makeNoteInput({ denomination: "20 lei" }),
          image_front_full: "stale-url",
          image_front_url: "https://example.invalid/front.jpg",
        };

      await updateNote(NOTE_ID, payload);

      expectIgnoredNonFileImageFields(fetchMock);
      await submitJsonNoteUpdate();
    });
  });
});

describe("collection API calls", () => {
  test("create, rename, delete, and reorder collections", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await exerciseCollectionMutations();

      expect(fetchMock.mock.calls[0]).toStrictEqual([
        "/api/collections",
        {
          body: JSON.stringify({}),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
      expect(fetchMock.mock.calls[1]).toStrictEqual([
        "/api/collections",
        {
          body: JSON.stringify({ name: "Vault" }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
      expect(fetchMock.mock.calls[2]).toStrictEqual([
        "/api/collections/2",
        {
          body: JSON.stringify({ name: "Renamed" }),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      ]);
      expect(fetchMock.mock.calls[DELETE_COLLECTION_CALL_INDEX]).toStrictEqual([
        "/api/collections/3",
        { method: "DELETE" },
      ]);
      expect(
        fetchMock.mock.calls[REORDER_COLLECTIONS_CALL_INDEX],
      ).toStrictEqual([
        "/api/collections/reorder",
        {
          body: JSON.stringify({ ids: REORDERED_COLLECTION_IDS }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
    });
  });

  test("getNotes and getNote hit the scoped or global route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = stubJson({ note: { id: 1 }, notes: [] });

      await getNotes();
      await getNotes(FILTERED_COLLECTION_ID, ["id", ""]);
      await getNote(GLOBAL_NOTE_ID);
      await getNote(SCOPED_NOTE_ID, SCOPED_COLLECTION_ID);

      expect(requestUrls(fetchMock)).toStrictEqual([
        "/api/notes",
        "/api/collections/4/notes?fields=id",
        "/api/notes/5",
        "/api/collections/8/notes/6",
      ]);
    });
  });

  test("notes mutations send reorder, delete, and move requests", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await exerciseNoteMutations();

      expect(fetchMock.mock.calls[0]).toStrictEqual([
        "/api/collections/7/notes/reorder",
        {
          body: JSON.stringify({ ids: REORDERED_NOTE_IDS }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
      expect(fetchMock.mock.calls[1]).toStrictEqual([
        "/api/collections/7/notes/4",
        { method: "DELETE" },
      ]);
      expect(fetchMock.mock.calls[2]).toStrictEqual([
        "/api/collections/7/notes/5/move",
        {
          body: JSON.stringify({
            position_mode: "before",
            position_reference_id: 6,
            target_collection_id: 9,
          }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
    });
  });

  test("notes mutations send tag, ownership, and clear requests", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await exerciseNoteMutations();

      expect(fetchMock.mock.calls[UPDATE_TAGS_CALL_INDEX]).toStrictEqual([
        "/api/collections/7/notes/tags",
        {
          body: JSON.stringify({
            add: ["a"],
            note_ids: [1, 2],
            remove: ["b"],
          }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
      expect(fetchMock.mock.calls[UPDATE_OWNERSHIP_CALL_INDEX]).toStrictEqual([
        "/api/collections/7/notes/ownership",
        {
          body: JSON.stringify({ note_ids: [1, 2], owned: true }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
      expect(fetchMock.mock.calls[CLEAR_APP_DATA_CALL_INDEX]).toStrictEqual([
        "/api/archive/data",
        { method: "DELETE" },
      ]);
    });
  });
});

describe("misc API calls", () => {
  test("siblings and tags default missing arrays to empty", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = stubJson({});

      await expect(getNoteSiblings(NOTE_ID)).resolves.toStrictEqual([]);
      await expect(getTags()).resolves.toStrictEqual({});
      await expect(getTags(SCOPED_TAGS_COLLECTION_ID)).resolves.toStrictEqual(
        {},
      );

      expect(requestUrls(fetchMock)).toStrictEqual([
        "/api/notes/3/siblings",
        "/api/tags/suggestions",
        "/api/collections/5/tags/suggestions",
      ]);
    });
  });

  test("operation status, categories, and showcase tree routes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await exerciseCategoryAndTreeCalls();

      expect(requestUrls(fetchMock)).toStrictEqual([
        "/api/operations/status",
        "/api/categories",
        "/api/categories",
        "/api/categories/4",
        "/api/categories/4",
        "/api/showcases/6/tree",
      ]);
      expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: "POST" });
      expect(fetchMock.mock.calls[DELETE_CATEGORY_CALL_INDEX][1]).toStrictEqual(
        {
          method: "DELETE",
        },
      );
      expect(fetchMock.mock.calls[RENAME_CATEGORY_CALL_INDEX][1]).toMatchObject(
        {
          method: "PUT",
        },
      );
    });
  });

  test("showcase nodes create, update, replace, delete, and reorder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await exerciseShowcaseNodeMutations();

      expectShowcaseNodeRoutes(fetchMock);
      expectShowcaseNodeBodies(fetchMock);
    });
  });
});

describe("archive import", () => {
  test("rejects a non-file value", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

      await expect(
        Reflect.apply(importArchive, undefined, ["not-a-file"]),
      ).rejects.toThrow("Choose a .zip archive before importing.");
    });
  });

  test("uploads with progress, success, and error callbacks", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { progressEvents, promise } = uploadArchiveWithProgress();

      expect(FakeXMLHttpRequest.instances).toHaveLength(1);

      {
        const [xhr] = FakeXMLHttpRequest.instances;
        completeArchiveUpload(xhr, progressEvents);
      }

      await expect(promise).resolves.toStrictEqual({ success: true });
    });
  });

  test("handles an error status and a transport error", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const first = beginArchiveImport("");

      expect(first.xhr.open.mock.calls[0]).toStrictEqual([
        "POST",
        "/api/archive/import",
      ]);

      await expectImportRejected(first.promise, first.xhr, {
        reason: "database",
        responseText: JSON.stringify({ error: "Database unavailable." }),
        status: 503,
      });

      {
        const second = beginArchiveImport("merge");

        await expectImportRejected(second.promise, second.xhr, {
          reason: "generic",
          responseText: "not json",
          status: 500,
        });
      }
    });
  });

  test("rejects when the upload transport fails", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      FakeXMLHttpRequest.instances = [];
      vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

      const promise = importArchive(new Blob(["zip"])),
        [xhr] = FakeXMLHttpRequest.instances;
      xhr.emit("error");

      await expect(promise).rejects.toMatchObject({ reason: "server" });
    });
  });
});

describe("export archive edge cases", () => {
  test("passes a failed response through handleResponse", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() =>
          jsonResponse(HTTP_INTERNAL_SERVER_ERROR, { error: "boom" }),
        ),
      );

      await expect(exportArchive()).rejects.toMatchObject({
        message: "boom",
        reason: "generic",
      });
    });
  });

  test("ignores an invalid omitted header and falls back to the default filename", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      URL.createObjectURL = vi.fn(() => "blob:mock");
      URL.revokeObjectURL = vi.fn<(url: string) => void>();
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        () => {},
      );
      vi.stubGlobal("setTimeout", vi.fn());
      const headerValues = new Map([
        ["x-noteharbor-omitted-showcases", "not-json"],
      ]);
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async (): Promise<{
            blob: () => Promise<Blob>;
            headers: { get: (name: string) => string | undefined };
            ok: boolean;
            status: number;
          }> => {
            await Promise.resolve();
            const returnValue = {
              blob: async (): Promise<Blob> => {
                await Promise.resolve();
                return new Blob(["zip"]);
              },
              headers: {
                get: (name: string): string | undefined =>
                  headerValues.get(name),
              },
              ok: true,
              status: 200,
            };
            return returnValue;
          },
        ),
      );

      await expect(exportArchive()).resolves.toStrictEqual({
        filename: "noteharbor-archive.zip",
        omittedShowcases: [],
      });
    });
  });
});

describe("scrapePreview", () => {
  test("clamps oversized timeouts and rethrows non-timeout failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.useFakeTimers();
      const fetchMock = vi.fn<
        (
          url: string,
          options: FetchCallOptions,
        ) => Promise<{
          json: () => Promise<{
            images: never[];
            scraped_data: Record<string, never>;
          }>;
          ok: boolean;
        }>
      >(async () => {
        await Promise.resolve();
        const returnValue = {
          json: async (): Promise<{
            images: never[];
            scraped_data: Record<string, never>;
          }> => {
            await Promise.resolve();
            return { images: [], scraped_data: {} };
          },
          ok: true,
        };
        return returnValue;
      });
      vi.stubGlobal("fetch", fetchMock);

      await scrapePreview("https://example.invalid", { timeoutMs: 999_999 });
      {
        const options = requireFetchOptions(fetchMock, 0);

        expect(JSON.parse(textValue(options.body))).toStrictEqual({
          timeoutMs: 120_000,
          url: "https://example.invalid",
        });
      }

      stubFailedScrapeFetch();

      await expect(scrapePreview("https://example.invalid")).rejects.toThrow(
        "network down",
      );
    });
  });
});
