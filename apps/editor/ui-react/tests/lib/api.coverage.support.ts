import { type Mock, vi } from "vitest";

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
  },
  apiCoverageSupport = {
    CATALOG_ENTRY_NODE_ID,
    CATEGORY_ID,
    CLEAR_APP_DATA_CALL_INDEX,
    COLLECTION_ID,
    DELETED_NODE_ID,
    DELETED_NOTE_ID,
    DELETE_CATEGORY_CALL_INDEX,
    DELETE_COLLECTION_CALL_INDEX,
    DELETE_NODE_CALL_INDEX,
    FILTERED_COLLECTION_ID,
    FakeXMLHttpRequest,
    GLOBAL_NOTE_ID,
    HTTP_CREATED,
    HTTP_INTERNAL_SERVER_ERROR,
    HTTP_MULTIPLE_CHOICES,
    HTTP_OK,
    MOVED_NOTE_ID,
    NESTED_NODE_IDS,
    NESTED_PARENT_NODE_ID,
    NESTED_REORDER_CALL_INDEX,
    NOTE_ID,
    RENAME_CATEGORY_CALL_INDEX,
    REORDERED_COLLECTION_IDS,
    REORDERED_NOTE_IDS,
    REORDER_COLLECTIONS_CALL_INDEX,
    REPLACED_ENTRY_NODE_ID,
    REPLACEMENT_NOTE_ID,
    REPLACE_ENTRY_CALL_INDEX,
    SCOPED_COLLECTION_ID,
    SCOPED_NOTE_ID,
    SCOPED_TAGS_COLLECTION_ID,
    SHOWCASE_ID,
    TARGET_COLLECTION_ID,
    THIRD_COLLECTION_ID,
    TOP_LEVEL_NODE_IDS,
    TOP_LEVEL_REORDER_CALL_INDEX,
    UPDATED_NODE_ID,
    UPDATE_OWNERSHIP_CALL_INDEX,
    UPDATE_TAGS_CALL_INDEX,
    UPLOAD_LOADED,
    UPLOAD_PARTIAL,
    UPLOAD_TOTAL,
    jsonResponse,
    originalCreateObjectURL,
    originalRevokeObjectURL,
    requestUrls,
    requireFetchOptions,
    requireFile,
    requireFormData,
    setupTest,
    stubFailedScrapeFetch,
    stubJson,
  };

export default apiCoverageSupport;
