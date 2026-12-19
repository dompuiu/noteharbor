import { afterEach, describe, expect, test, vi } from "vitest";
import { makeNoteInput } from "../test/fixtures";
import { textValue } from "./text";
import {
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
  updateNote,
  updateNotesOwned,
  updateNotesTags,
  updateNode,
} from "./api";

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function stubJson(body?: unknown) {
  const responseBody = body ?? { ok: true };
  const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
    jsonResponse(200, responseBody),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const originalCreateObjectURL = window.URL.createObjectURL.bind(window.URL);
const originalRevokeObjectURL = window.URL.revokeObjectURL.bind(window.URL);

afterEach(() => {
  window.URL.createObjectURL = originalCreateObjectURL;
  window.URL.revokeObjectURL = originalRevokeObjectURL;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

class FakeXMLHttpRequest {
  static instances: FakeXMLHttpRequest[] = [];
  static nextStatus = 200;
  static nextResponse = "{}";
  upload: {
    onprogress?: (event: ProgressEvent) => void;
    onload?: () => void;
  } = {};
  onload?: () => void;
  onerror?: () => void;
  status = 0;
  responseText = "";
  open = vi.fn();
  send = vi.fn();
  aborted = false;

  constructor() {
    FakeXMLHttpRequest.instances.push(this);
  }
}

describe("note form payloads", () => {
  test("builds multipart form data for file and url payloads", async () => {
    const fetchMock = stubJson({ note: { id: 1 } });
    const file = new File(["front"], "front.png", { type: "image/png" });
    const back = new Blob(["back"], { type: "image/png" });
    const payload = {
      ...makeNoteInput({
        tags: ["silver", "rare"],
        scraped_data: { catalog: "Fr. 1" },
      }),
      image_front_full: file,
      image_back_full: back,
      image_front_thumbnail: null,
      delete_image_front_full: true,
      delete_image_back_full: false,
      generate_image_front_thumbnail_from_full: true,
      generate_image_back_thumbnail_from_full: false,
      image_extra_url: "https://example.invalid/extra.jpg",
    };

    await createNote(payload as never, 7);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/collections/7/notes");
    expect(options.method).toBe("POST");
    expect(options.headers).toBeUndefined();
    const form = options.body as FormData;
    expect(form.getAll("tags")).toEqual(["silver", "rare"]);
    expect(form.get("image_front_full")).toBeInstanceOf(File);
    expect((form.get("image_front_full") as File).name).toBe("front.png");
    expect((form.get("image_back_full") as File).name).toBe(
      "image_back_full.png",
    );
    expect(form.has("image_front_thumbnail")).toBe(false);
    expect(form.get("delete_image_front_full")).toBe("true");
    expect(form.get("delete_image_back_full")).toBe("false");
    expect(form.get("generate_image_front_thumbnail_from_full")).toBe("true");
    expect(form.get("generate_image_back_thumbnail_from_full")).toBe("false");
    expect(form.get("scraped_data")).toBe(JSON.stringify({ catalog: "Fr. 1" }));
    expect(form.get("image_extra_url")).toBe(
      "https://example.invalid/extra.jpg",
    );
  });

  test("ignores non-file image fields and uses JSON without file fields", async () => {
    const fetchMock = stubJson({ note: { id: 1 } });
    const payload = {
      ...makeNoteInput({ denomination: "20 lei" }),
      image_front_full: "stale-url",
      image_front_url: "https://example.invalid/front.jpg",
    };

    await updateNote(3, payload as never);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/notes/3");
    expect(options.method).toBe("PUT");
    expect(options.body).toBeInstanceOf(FormData);
    expect((options.body as FormData).has("image_front_full")).toBe(false);

    const jsonFetch = stubJson({ note: { id: 1 } });
    await updateNote(3, makeNoteInput({ denomination: "20 lei" }), 9);
    const [jsonUrl, jsonOptions] = jsonFetch.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(jsonUrl).toBe("/api/collections/9/notes/3");
    expect(JSON.parse(textValue(jsonOptions.body))).toMatchObject({
      denomination: "20 lei",
    });
  });
});

describe("collection API calls", () => {
  test("create, rename, delete, and reorder collections", async () => {
    const fetchMock = stubJson({ collection: { id: 1 }, collections: [] });

    await createCollection();
    await createCollection("Vault");
    await renameCollection(2, "Renamed");
    await deleteCollection(3);
    await reorderCollections([2, 1, 3]);

    expect(fetchMock.mock.calls[0]).toEqual([
      "/api/collections",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      },
    ]);
    expect(fetchMock.mock.calls[1]).toEqual([
      "/api/collections",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Vault" }),
      },
    ]);
    expect(fetchMock.mock.calls[2]).toEqual([
      "/api/collections/2",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Renamed" }),
      },
    ]);
    expect(fetchMock.mock.calls[3]).toEqual([
      "/api/collections/3",
      { method: "DELETE" },
    ]);
    expect(fetchMock.mock.calls[4]).toEqual([
      "/api/collections/reorder",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [2, 1, 3] }),
      },
    ]);
  });

  test("getNotes and getNote hit the scoped or global route", async () => {
    const fetchMock = stubJson({ notes: [], note: { id: 1 } });

    await getNotes();
    await getNotes(4, ["id", ""]);
    await getNote(5);
    await getNote(6, 8);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/notes",
      "/api/collections/4/notes?fields=id",
      "/api/notes/5",
      "/api/collections/8/notes/6",
    ]);
  });

  test("notes mutations send the expected route and body", async () => {
    const fetchMock = stubJson({ notes: [], note: { id: 1 } });

    await reorderNotes([3, 2], 7);
    await deleteNote(4, 7);
    await moveNote(5, 7, 9, { mode: "before", referenceId: 6 });
    await updateNotesTags(7, [1, 2], ["a"], ["b"]);
    await updateNotesOwned(7, [1, 2], true);
    await clearAppData();

    expect(fetchMock.mock.calls[0]).toEqual([
      "/api/collections/7/notes/reorder",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [3, 2] }),
      },
    ]);
    expect(fetchMock.mock.calls[1]).toEqual([
      "/api/collections/7/notes/4",
      { method: "DELETE" },
    ]);
    expect(fetchMock.mock.calls[2]).toEqual([
      "/api/collections/7/notes/5/move",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_collection_id: 9,
          position_mode: "before",
          position_reference_id: 6,
        }),
      },
    ]);
    expect(fetchMock.mock.calls[3]).toEqual([
      "/api/collections/7/notes/tags",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note_ids: [1, 2],
          add: ["a"],
          remove: ["b"],
        }),
      },
    ]);
    expect(fetchMock.mock.calls[4]).toEqual([
      "/api/collections/7/notes/ownership",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note_ids: [1, 2], owned: true }),
      },
    ]);
    expect(fetchMock.mock.calls[5]).toEqual([
      "/api/archive/data",
      { method: "DELETE" },
    ]);
  });
});

describe("misc API calls", () => {
  test("siblings and tags default missing arrays to empty", async () => {
    const fetchMock = stubJson({});

    await expect(getNoteSiblings(3)).resolves.toEqual([]);
    await expect(getTags()).resolves.toEqual({});
    await expect(getTags(5)).resolves.toEqual({});

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/notes/3/siblings",
      "/api/tags/suggestions",
      "/api/collections/5/tags/suggestions",
    ]);
  });

  test("operation status, categories, and showcase tree routes", async () => {
    const fetchMock = stubJson({ ok: true });

    await getOperationStatus();
    await getCategories();
    await createCategory("Romania");
    await deleteCategory(4);
    await renameCategory(4, "Moldavia");
    await getShowcaseTree(6);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/operations/status",
      "/api/categories",
      "/api/categories",
      "/api/categories/4",
      "/api/categories/4",
      "/api/showcases/6/tree",
    ]);
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: "POST" });
    expect(fetchMock.mock.calls[3][1]).toEqual({ method: "DELETE" });
    expect(fetchMock.mock.calls[4][1]).toMatchObject({ method: "PUT" });
  });

  test("showcase nodes create, update, replace, delete, and reorder", async () => {
    const fetchMock = stubJson({ node: { id: 1 }, nodes: [] });

    await createShowcaseNode(2, { node_type: "note" });
    await updateNode(3, { name: "Group" });
    await updateCatalogEntry(4, { catalog_number: "Fr. 1" });
    await replaceCatalogEntryWithNote(5, 9);
    await deleteNode(6);
    await reorderNodes(2, null, [3, 4]);
    await reorderNodes(2, 8, [5]);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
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
    expect(fetchMock.mock.calls[3][1]).toMatchObject({
      body: JSON.stringify({ node_type: "note", note_id: 9 }),
    });
    expect(fetchMock.mock.calls[4][1]).toEqual({ method: "DELETE" });
    expect(fetchMock.mock.calls[5][1]).toMatchObject({
      body: JSON.stringify({
        showcase_id: 2,
        parent_node_id: null,
        node_ids: [3, 4],
      }),
    });
    expect(fetchMock.mock.calls[6][1]).toMatchObject({
      body: JSON.stringify({
        showcase_id: 2,
        parent_node_id: 8,
        node_ids: [5],
      }),
    });
  });
});

describe("archive import", () => {
  test("rejects a non-file value", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

    await expect(importArchive("not-a-file" as never)).rejects.toThrow(
      "Choose a .zip archive before importing.",
    );
  });

  test("uploads with progress, success, and error callbacks", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const progressEvents: unknown[] = [];
    const onProgress = vi.fn((event: unknown) => {
      progressEvents.push(event);
    });

    const promise = importArchive(new File(["zip"], "backup.zip"), onProgress);

    expect(FakeXMLHttpRequest.instances).toHaveLength(1);
    const xhr = FakeXMLHttpRequest.instances[0];
    expect(xhr.open).toHaveBeenCalledWith(
      "POST",
      "/api/archive/import?mode=replace",
    );
    expect(xhr.send).toHaveBeenCalled();

    xhr.upload.onprogress?.({
      lengthComputable: true,
      loaded: 50,
      total: 100,
    } as ProgressEvent);
    xhr.upload.onprogress?.({
      lengthComputable: false,
      loaded: 10,
      total: 0,
    } as ProgressEvent);
    xhr.upload.onload?.();
    expect(progressEvents).toEqual([
      { loaded: 50, total: 100, percent: 50, phase: "uploading" },
      { loaded: 10, total: null, percent: null, phase: "uploading" },
      { loaded: null, total: null, percent: 100, phase: "processing" },
    ]);

    xhr.status = 201;
    xhr.responseText = JSON.stringify({ success: true });
    xhr.onload?.();
    await expect(promise).resolves.toEqual({ success: true });
  });

  test("handles an error status and a transport error", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

    const first = importArchive(new Blob(["zip"]), undefined, "");
    const xhr = FakeXMLHttpRequest.instances[0];
    expect(xhr.open).toHaveBeenCalledWith("POST", "/api/archive/import");
    xhr.status = 503;
    xhr.responseText = JSON.stringify({ error: "Database unavailable." });
    xhr.onload?.();
    await expect(first).rejects.toMatchObject({ reason: "database" });

    const second = importArchive(new Blob(["zip"]), undefined, "merge");
    const secondXhr = FakeXMLHttpRequest.instances[1];
    secondXhr.status = 500;
    secondXhr.responseText = "not json";
    secondXhr.onload?.();
    await expect(second).rejects.toMatchObject({ reason: "generic" });
  });

  test("rejects when the upload transport fails", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

    const promise = importArchive(new Blob(["zip"]));
    const xhr = FakeXMLHttpRequest.instances[0];
    xhr.onerror?.();

    await expect(promise).rejects.toMatchObject({ reason: "server" });
  });
});

describe("export archive edge cases", () => {
  test("passes a failed response through handleResponse", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(500, { error: "boom" })),
    );

    await expect(exportArchive()).rejects.toMatchObject({
      reason: "generic",
      message: "boom",
    });
  });

  test("ignores an invalid omitted header and falls back to the default filename", async () => {
    window.URL.createObjectURL = vi.fn(() => "blob:mock");
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("setTimeout", vi.fn());
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        blob: async () => new Blob(["zip"]),
        headers: {
          get(name: string) {
            if (name === "x-noteharbor-omitted-showcases") {
              return "not-json";
            }
            return null;
          },
        },
      })),
    );

    await expect(exportArchive()).resolves.toEqual({
      filename: "noteharbor-archive.zip",
      omittedShowcases: [],
    });
  });
});

describe("scrapePreview", () => {
  test("clamps oversized timeouts and rethrows non-timeout failures", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async (_url: string, _options: RequestInit) => ({
      ok: true,
      json: async () => ({ scraped_data: {}, images: [] }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    await scrapePreview("https://example.invalid", { timeoutMs: 999_999 });
    const options = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(textValue(options.body))).toEqual({
      url: "https://example.invalid",
      timeoutMs: 120_000,
    });

    vi.unstubAllGlobals();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: "network down" }),
      }),
    );
    await expect(scrapePreview("https://example.invalid")).rejects.toThrow(
      "network down",
    );
  });
});
