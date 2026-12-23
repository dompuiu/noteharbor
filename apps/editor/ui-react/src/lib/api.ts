import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import PERCENT_SCALE from "./percent";
import textValue from "./text";

interface MoveNoteOptions {
  readonly collectionId: number;
  readonly id: number;
  readonly position?: ApiTypes.PositionInput;
  readonly targetCollectionId: number;
}

interface MoveNotesOptions {
  readonly ids: readonly number[];
  readonly position?: ApiTypes.PositionInput;
  readonly sourceCollectionId: number;
  readonly targetCollectionId: number;
}

interface UpdateNotesTagsOptions {
  readonly add: readonly string[];
  readonly collectionId: number;
  readonly noteIds: readonly number[];
  readonly remove: readonly string[];
}

interface RequestOptions {
  readonly body?: string | Readonly<FormData>;
  readonly cache?: RequestCache;
  readonly headers?: { readonly "Content-Type": string };
  readonly method?: string;
  readonly signal?: Readonly<AbortSignal>;
}

interface AbortControllerLike {
  readonly abort: () => void;
}

interface ProgressEventSource {
  readonly lengthComputable: boolean;
  readonly loaded: number;
  readonly total: number;
}

const HTTP_OK = 200,
  HTTP_MULTIPLE_CHOICES = 300,
  HTTP_SERVICE_UNAVAILABLE = 503,
  OBJECT_URL_REVOKE_DELAY_MS = 1000,
  EMPTY_FLAG_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  headers = {
    "Content-Type": "application/json",
  },
  imageFieldNames = new Set([
    "image_front_full",
    "image_front_thumbnail",
    "image_back_full",
    "image_back_thumbnail",
  ]),
  imageDeleteFieldNames = new Set([
    "delete_image_front_full",
    "delete_image_front_thumbnail",
    "delete_image_back_full",
    "delete_image_back_thumbnail",
  ]),
  generatedThumbnailFieldNames = new Set([
    "generate_image_front_thumbnail_from_full",
    "generate_image_back_thumbnail_from_full",
  ]),
  SCRAPE_PREVIEW_TIMEOUT_BUFFER_MS = 5000,
  SCRAPE_NAVIGATION_TIMEOUT_MAX_MS = 120_000,
  scrapeTimeoutMessage =
    "Autopopulate timed out before the page loaded. Check the Chrome window for a " +
    "new-profile setup screen or a bot check, then try again.",
  isFileValue = function isFileValue(value: unknown): value is File | Blob {
    return (
      (typeof File !== "undefined" && value instanceof File) ||
      (typeof Blob !== "undefined" && value instanceof Blob)
    );
  },
  appendImageFormValue = function appendImageFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: LockedFile | Readonly<Blob>,
  ): void {
    const fallbackName = `${key}.png`;
    let name = "";
    if ("name" in value && typeof value.name === "string") {
      ({ name } = value);
    }

    if (name === "") {
      formData.append(key, value, fallbackName);
      return;
    }
    formData.append(key, value, name);
  },
  appendFlagFormValue = function appendFlagFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    let flag = "false";
    if (value !== null && !EMPTY_FLAG_VALUES.has(value)) {
      flag = "true";
    }

    formData.append(key, flag);
  },
  appendRemainingNoteFormValue = function appendRemainingNoteFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    if (
      imageDeleteFieldNames.has(key) ||
      generatedThumbnailFieldNames.has(key)
    ) {
      appendFlagFormValue(formData, key, value);
      return;
    }

    if (key === "scraped_data") {
      formData.append(key, JSON.stringify(value));
      return;
    }

    formData.append(key, textValue(value));
  },
  appendTagFormValues = function appendTagFormValues(
    formData: Readonly<FormData>,
    tags: readonly unknown[],
  ): void {
    for (const tag of tags) {
      formData.append("tags", textValue(tag));
    }
  },
  appendNoteFormValue = function appendNoteFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    if (value === null || value === undefined) {
      return;
    }

    if (key === "tags" && Array.isArray(value)) {
      appendTagFormValues(formData, value);
      return;
    }

    if (!imageFieldNames.has(key)) {
      appendRemainingNoteFormValue(formData, key, value);
      return;
    }

    if (isFileValue(value)) {
      appendImageFormValue(formData, key, value);
    }
  },
  buildNoteRequestOptions = function buildNoteRequestOptions(
    method: string,
    payload: Readonly<ApiTypes.NoteInput>,
  ): RequestOptions {
    const shouldUseFormData =
      Object.values(payload).some((value) => isFileValue(value)) ||
      Object.keys(payload).some((key) => key.endsWith("_url"));

    if (!shouldUseFormData) {
      return {
        body: JSON.stringify(payload),
        headers,
        method,
      };
    }

    {
      const formData = new FormData();

      for (const [key, value] of Object.entries(payload)) {
        appendNoteFormValue(formData, key, value);
      }

      return {
        body: formData,
        method,
      };
    }
  },
  // The one translation from an HTTP status to the shell's connection vocabulary.
  // A 503 is the database-aware health signal (/api/health and the DB error
  // Handler); anything else the server answered is reported generically.
  reasonForStatus = function reasonForStatus(
    status: number,
  ): ApiTypes.ConnectionReason {
    if (status === HTTP_SERVICE_UNAVAILABLE) {
      return "database";
    }
    return "generic";
  },
  // A failed request carries why it failed so the shell can show the right
  // Connection message; the message itself falls back to the generic copy.
  isAbortError = function isAbortError(error: unknown): boolean {
    return (
      error !== null &&
      error !== undefined &&
      typeof error === "object" &&
      "name" in error &&
      (error as { name?: unknown }).name === "AbortError"
    );
  },
  connectionError = function connectionError(
    reason: ApiTypes.ConnectionReason,
    message?: string,
  ): ApiTypes.ApiError {
    let errorText = "Request failed.";
    if (message !== undefined && message !== "") {
      errorText = message;
    }
    const error = new Error(errorText) as ApiTypes.ApiError;
    Reflect.set(error, "reason", reason);
    return error;
  },
  // Every fetch goes through here, so a dead server reads the same whether it is
  // Found at boot, on a route change, or inside a screen's own load. An abort is
  // The caller's own timeout and stays a plain abort.
  isRecordValue = function isRecordValue(
    value: unknown,
  ): value is Record<string, unknown> {
    return value !== null && value !== undefined && typeof value === "object";
  },
  request = async function request(
    url: string,
    options?: RequestOptions,
  ): Promise<Response> {
    const fetchResponse = async function fetchResponse(): Promise<Response> {
      // Keep a plain GET a one-argument fetch call, the shape the API tests read.
      if (options === undefined) {
        return fetch(url);
      }
      return fetch(url, options);
    };

    try {
      return await fetchResponse();
    } catch (error) {
      if (isAbortError(error)) {
        throw error;
      }

      throw connectionError("server");
    }
  },
  // The server serializes Rust Option<T> as JSON null. UI shapes carry
  // Undefined instead, so every JSON response crosses this boundary once. The
  // JSON fields keep their own nulls because they are arbitrary JSON.
  preserveJsonValueKeys = new Set(["details", "scraped_data"]),
  // The wire still uses JSON null for cleared nullable fields. A never-matching
  // Pattern yields the typed null without a literal or an assertion.
  wireNull: null = (function resolveWireNull(): null {
    const missingMatch = /(?!)/.exec("");
    if (missingMatch) {
      throw new Error("Expected no match.");
    }
    return missingMatch;
  })(),
  wireNullable = function wireNullable<T>(value: T | undefined): T | null {
    return value ?? wireNull;
  },
  nodeWirePayload = function nodeWirePayload(
    payload: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> {
    const wirePayload = { ...payload };

    // Clearing a grouping cover crosses the wire as an explicit JSON null;
    // Metadata updates that omit the key leave the cover untouched.
    if (
      Object.hasOwn(wirePayload, "cover_note_id") &&
      (wirePayload.cover_note_id === null ||
        wirePayload.cover_note_id === undefined)
    ) {
      wirePayload.cover_note_id = wireNull;
    }

    return wirePayload;
  },
  normalizeWireObject = function normalizeWireObject(
    value: object,
    normalizeEntry: (entry: unknown) => unknown,
  ): Record<string, unknown> {
    const normalized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (preserveJsonValueKeys.has(key)) {
        normalized[key] = entry ?? undefined;
      } else {
        normalized[key] = normalizeEntry(entry);
      }
    }
    return normalized;
  },
  normalizeWireValue = function normalizeWireValue(value: unknown): unknown {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (Array.isArray(value)) {
      return value.map((entry) => normalizeWireValue(entry));
    }

    if (typeof value === "object") {
      return normalizeWireObject(value, normalizeWireValue);
    }

    return value;
  },
  readJsonObject = async function readJsonObject(
    response: LockedResponse,
  ): Promise<Record<string, unknown>> {
    const payload = await (async function readPayload(): Promise<unknown> {
      try {
        return await response.json();
      } catch {
        return undefined;
      }
    })();
    if (isRecordValue(payload)) {
      return payload;
    }

    return {};
  },
  parseJsonText = function parseJsonText(
    responseText: string,
  ): Record<string, unknown> {
    const payload = (function parsePayload(): unknown {
      try {
        return JSON.parse(responseText);
      } catch {
        return undefined;
      }
    })();
    if (isRecordValue(payload)) {
      return payload;
    }

    return {};
  },
  readErrorMessage = function readErrorMessage(
    payload: Readonly<Record<string, unknown>>,
  ): string | undefined {
    const errorValue = payload.error;
    if (typeof errorValue === "string") {
      return errorValue;
    }
    return undefined;
  },
  toUploadProgressEvent = function toUploadProgressEvent(
    event: ProgressEventSource,
  ): ApiTypes.UploadProgressEvent {
    if (event.lengthComputable && event.total > 0) {
      const percent = Math.min(
        PERCENT_SCALE,
        Math.max(0, Math.round((event.loaded / event.total) * PERCENT_SCALE)),
      );

      return {
        loaded: event.loaded,
        percent,
        phase: "uploading",
        total: event.total,
      };
    }

    return {
      loaded: event.loaded,
      percent: undefined,
      phase: "uploading",
      total: undefined,
    };
  },
  ApiResponseBoundary = class ApiResponseBoundary {
    public async handle<T>(response: LockedResponse): Promise<T>;
    public async handle(response: LockedResponse): Promise<unknown> {
      const payload = await readJsonObject(response);

      if (!response.ok) {
        throw connectionError(
          reasonForStatus(response.status),
          readErrorMessage(payload),
        );
      }

      return normalizeWireValue(payload);
    }

    public async postFormData<T>(
      url: string,
      formData: Readonly<FormData>,
      onProgress?: ApiTypes.UploadProgressHandler,
    ): Promise<T>;
    public async postFormData(
      url: string,
      formData: Readonly<FormData>,
      onProgress?: ApiTypes.UploadProgressHandler,
    ): Promise<unknown> {
      return new Promise<unknown>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url);

        if (typeof onProgress === "function") {
          xhr.upload.addEventListener(
            "progress",
            (event: ProgressEventSource) => {
              onProgress(toUploadProgressEvent(event));
            },
          );
          xhr.upload.addEventListener("load", () => {
            onProgress({
              loaded: undefined,
              percent: PERCENT_SCALE,
              phase: "processing",
              total: undefined,
            });
          });
        }

        xhr.addEventListener("load", () => {
          const payload = parseJsonText(xhr.responseText);

          if (xhr.status >= HTTP_OK && xhr.status < HTTP_MULTIPLE_CHOICES) {
            resolve(normalizeWireValue(payload));
            return;
          }

          reject(
            connectionError(
              reasonForStatus(xhr.status),
              textValue(payload.error ?? ""),
            ),
          );
        });
        xhr.addEventListener("error", () => {
          reject(connectionError("server"));
        });
        xhr.send(formData);
      });
    }
  },
  responseBoundary = new ApiResponseBoundary(),
  handleResponse = async function handleResponse<T>(
    response: LockedResponse,
  ): Promise<T> {
    return responseBoundary.handle<T>(response);
  },
  postFormDataWithUploadProgress =
    async function postFormDataWithUploadProgress<T>(
      url: string,
      formData: Readonly<FormData>,
      onProgress?: ApiTypes.UploadProgressHandler,
    ): Promise<T> {
      return responseBoundary.postFormData<T>(url, formData, onProgress);
    },
  notesBasePath = function notesBasePath(collectionId?: number): string {
    if (Number.isInteger(collectionId)) {
      return `/api/collections/${collectionId}/notes`;
    }
    return "/api/notes";
  },
  // A projected list asks for just the fields a screen paints. The server builds
  // Its SELECT from this list, so an omitted field is never read or transferred.
  fieldsQuery = function fieldsQuery(fields?: readonly string[]): string {
    const names = (fields ?? []).filter(Boolean);

    // Field names are a fixed `[a-z_]` set, so a plain comma list needs no
    // Encoding and matches the server's `fields=a,b` parsing exactly.
    if (names.length > 0) {
      return `?fields=${names.join(",")}`;
    }
    return "";
  },
  tagsBasePath = function tagsBasePath(collectionId?: number): string {
    if (Number.isInteger(collectionId)) {
      return `/api/collections/${collectionId}/tags`;
    }
    return "/api/tags";
  },
  getCollections =
    async function getCollections(): Promise<ApiTypes.CollectionsPayload> {
      const response = await request("/api/collections");
      return handleResponse<ApiTypes.CollectionsPayload>(response);
    },
  // Distils `/api/health` into the shell's connection state. A thrown fetch means
  // The editor server itself is unreachable; a 503 means the server answered but
  // Its database did not; anything else unexpected is reported generically.
  loadHealthResponse = async function loadHealthResponse(): Promise<
    Response | undefined
  > {
    try {
      return await request("/api/health");
    } catch {
      return undefined;
    }
  },
  getHealth = async function getHealth(): Promise<ApiTypes.HealthResult> {
    const response = await loadHealthResponse();
    if (response === undefined) {
      return { connected: false, reason: "server" };
    }

    if (response.status !== HTTP_OK) {
      return { connected: false, reason: reasonForStatus(response.status) };
    }

    {
      const payload = await readJsonObject(response);
      if (payload.ok === true) {
        return { connected: true };
      }
    }
    return { connected: false, reason: "generic" };
  },
  createCollection = async function createCollection(
    name?: string,
  ): Promise<ApiTypes.CollectionPayload> {
    let bodyValue: { name?: string } = {};

    if (name !== undefined && name !== "") {
      bodyValue = { name };
    }
    const response = await request("/api/collections", {
      body: JSON.stringify(bodyValue),
      headers,
      method: "POST",
    });

    return handleResponse<ApiTypes.CollectionPayload>(response);
  },
  renameCollection = async function renameCollection(
    collectionId: number,
    name: string,
  ): Promise<ApiTypes.CollectionPayload> {
    const response = await request(`/api/collections/${collectionId}`, {
      body: JSON.stringify({ name }),
      headers,
      method: "PUT",
    });

    return handleResponse<ApiTypes.CollectionPayload>(response);
  },
  deleteCollection = async function deleteCollection(
    collectionId: number,
  ): Promise<ApiTypes.CollectionPayload> {
    const response = await request(`/api/collections/${collectionId}`, {
      method: "DELETE",
    });

    return handleResponse<ApiTypes.CollectionPayload>(response);
  },
  reorderCollections = async function reorderCollections(
    ids: readonly number[],
  ): Promise<ApiTypes.CollectionsPayload> {
    const response = await request("/api/collections/reorder", {
      body: JSON.stringify({ ids }),
      headers,
      method: "POST",
    });

    return handleResponse<ApiTypes.CollectionsPayload>(response);
  },
  getNotes = async function getNotes(
    collectionId?: number,
    fields?: readonly string[],
  ): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `${notesBasePath(collectionId)}${fieldsQuery(fields)}`,
    );
    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  readNotesValue = function readNotesValue(
    notes: readonly DomainTypes.Note[] | undefined,
  ): readonly DomainTypes.Note[] {
    return notes ?? [];
  },
  resolveNoteCollectionId = function resolveNoteCollectionId(
    collectionId: number | undefined,
    fallback: number,
  ): number {
    return collectionId ?? fallback;
  },
  // The All notes screen's single data seam. There is no cross-collection server
  // Endpoint yet, so this fans out one request per collection and flattens the
  // Results in sidebar order. Each note carries the collection it came from, so
  // The screen never has to join the two lists itself. `fields` narrows every
  // Per-collection request (see `allNotesListFields`). A future
  // `GET /api/notes?scope=all` replaces only this function.
  getAllNotes = async function getAllNotes(
    collections: readonly DomainTypes.Collection[],
    fields?: readonly string[],
  ): Promise<ApiTypes.NotesPayload> {
    const perCollection = await Promise.all(
      collections.map(async (collection, index) => {
        const payload = await getNotes(collection.id, fields);

        return readNotesValue(payload.notes).map((note) => {
          const returnValue = {
            ...note,
            collection: collection.name,
            collection_id: resolveNoteCollectionId(
              note.collection_id,
              collection.id,
            ),
            collection_name: collection.name,
            collection_order: index + 1,
          };
          return returnValue;
        });
      }),
    );

    return { notes: perCollection.flat() };
  },
  reorderNotes = async function reorderNotes(
    ids: readonly number[],
    collectionId?: number,
  ): Promise<ApiTypes.NotesPayload> {
    const response = await request(`${notesBasePath(collectionId)}/reorder`, {
      body: JSON.stringify({ ids }),
      headers,
      method: "POST",
    });

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  getNote = async function getNote(
    id: number,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(`${notesBasePath(collectionId)}/${id}`);
    return handleResponse<ApiTypes.NotePayload>(response);
  },
  // The Compare tray's fresh sibling list. The server owns the key; the client
  // Never re-derives sibling identity.
  getNoteSiblings = async function getNoteSiblings(
    id: number,
  ): Promise<readonly DomainTypes.Note[]> {
    const response = await request(`/api/notes/${id}/siblings`),
      data = await handleResponse<ApiTypes.SiblingPayload>(response);
    return data.siblings ?? [];
  },
  createNote = async function createNote(
    payload: ApiTypes.NoteInput,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(
      notesBasePath(collectionId),
      buildNoteRequestOptions("POST", payload),
    );

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  updateNote = async function updateNote(
    id: number,
    payload: ApiTypes.NoteInput,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(
      `${notesBasePath(collectionId)}/${id}`,
      buildNoteRequestOptions("PUT", payload),
    );

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  deleteNote = async function deleteNote(
    id: number,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(`${notesBasePath(collectionId)}/${id}`, {
      method: "DELETE",
    });

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  moveNote = async function moveNote({
    collectionId,
    id,
    position,
    targetCollectionId,
  }: MoveNoteOptions): Promise<ApiTypes.NotePayload> {
    const response = await request(
      `${notesBasePath(collectionId)}/${id}/move`,
      {
        body: JSON.stringify({
          position_mode: position?.mode,
          position_reference_id: wireNullable(position?.referenceId),
          target_collection_id: targetCollectionId,
        }),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  moveNotes = async function moveNotes({
    ids,
    position,
    sourceCollectionId,
    targetCollectionId,
  }: MoveNotesOptions): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `${notesBasePath(sourceCollectionId)}/move`,
      {
        body: JSON.stringify({
          note_ids: ids,
          position_mode: position?.mode,
          position_reference_id: wireNullable(position?.referenceId),
          target_collection_id: targetCollectionId,
        }),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  updateNotesTags = async function updateNotesTags({
    add,
    collectionId,
    noteIds,
    remove,
  }: UpdateNotesTagsOptions): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `/api/collections/${collectionId}/notes/tags`,
      {
        body: JSON.stringify({
          add,
          note_ids: noteIds,
          remove,
        }),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  updateNotesOwned = async function updateNotesOwned(
    collectionId: number,
    noteIds: readonly number[],
    isOwned: boolean,
  ): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `/api/collections/${collectionId}/notes/ownership`,
      {
        body: JSON.stringify({
          note_ids: noteIds,
          owned: isOwned,
        }),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  archiveImportUrl = function archiveImportUrl(mode: string): string {
    if (!mode) {
      return "/api/archive/import";
    }
    const searchParameters = new URLSearchParams({ mode });
    return `/api/archive/import?${searchParameters.toString()}`;
  },
  importArchive = async function importArchive(
    file: LockedFile | Readonly<Blob>,
    onProgress?: ApiTypes.UploadProgressHandler,
    mode = "replace",
  ): Promise<unknown> {
    if (!isFileValue(file)) {
      throw new Error("Choose a .zip archive before importing.");
    }

    const formData = new FormData();
    formData.append("file", file);

    return postFormDataWithUploadProgress(
      archiveImportUrl(mode),
      formData,
      onProgress,
    );
  },
  // The desktop shell owns a real file system: it asks for a destination with
  // The OS save dialog and writes the archive there, so no browser download
  // Happens. An undefined result means the save dialog was cancelled and
  // Nothing was written; the browser build keeps the blob download and always
  // Returns a result.
  exportArchiveSearchParameters = function exportArchiveSearchParameters(
    collectionIds?: readonly number[],
    showcaseIds?: readonly number[],
  ): string {
    const searchParameters = new URLSearchParams();

    if (Array.isArray(collectionIds) && collectionIds.length > 0) {
      searchParameters.set("collectionIds", collectionIds.join(","));
    }

    // An explicit showcase selection always travels (even when empty, as an
    // Empty `showcaseIds` value meaning "no showcases") so the server can tell
    // "export no showcases" apart from the legacy "no showcase filter".
    if (Array.isArray(showcaseIds)) {
      searchParameters.set("showcaseIds", showcaseIds.join(","));
    }

    searchParameters.set("_ts", String(Date.now()));
    return searchParameters.toString();
  },
  archiveDownloadFilename = function archiveDownloadFilename(
    response: LockedResponse,
  ): string {
    const contentDisposition =
        response.headers.get("content-disposition") ?? "",
      filenameMatch = /filename="?(?<filename>[^"]+)"?/i.exec(
        contentDisposition,
      );
    let filename = filenameMatch?.[1] ?? "";
    if (filename === "") {
      filename = "noteharbor-archive.zip";
    }
    return filename;
  },
  triggerArchiveDownload = function triggerArchiveDownload(
    blob: Readonly<Blob>,
    response: LockedResponse,
  ): string {
    const filename = archiveDownloadFilename(response),
      objectUrl = URL.createObjectURL(blob),
      link = document.createElement("a");

    link.href = objectUrl;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, OBJECT_URL_REVOKE_DELAY_MS);
    return filename;
  },
  omittedShowcasesFromHeader = function omittedShowcasesFromHeader(
    response: LockedResponse,
  ): readonly string[] {
    const omittedHeader =
      response.headers.get("x-noteharbor-omitted-showcases") ?? "";

    // A filtered export reports the showcases it could not include because they
    // Reached notes outside the selection. The header is JSON, percent-encoded
    // By the server so a name stays header-safe.
    if (omittedHeader === "") {
      return [];
    }

    {
      const parsed = (function parseOmittedHeader(): unknown {
        try {
          return JSON.parse(decodeURIComponent(omittedHeader));
        } catch {
          return undefined;
        }
      })();

      if (Array.isArray(parsed)) {
        return parsed.map((entry) => textValue(entry));
      }
    }

    return [];
  },
  exportArchiveBrowser = async function exportArchiveBrowser(
    collectionIds?: readonly number[],
    showcaseIds?: readonly number[],
  ): Promise<ApiTypes.ExportArchiveResult> {
    const query = exportArchiveSearchParameters(collectionIds, showcaseIds),
      response = await request(`/api/archive/export?${query}`, {
        cache: "no-store",
      });

    if (!response.ok) {
      return handleResponse<ApiTypes.ExportArchiveResult>(response);
    }

    {
      const blob = await response.blob(),
        filename = triggerArchiveDownload(blob, response),
        omittedShowcases = omittedShowcasesFromHeader(response);

      return { filename, omittedShowcases };
    }
  },
  // The desktop shell owns a real file system: it asks for a destination with
  // The OS save dialog and writes the archive there, so no browser download
  // Happens. An undefined result means the save dialog was cancelled and
  // Nothing was written; the browser build keeps the blob download and always
  // Returns a result.
  exportArchive = async function exportArchive(
    collectionIds?: readonly number[],
    showcaseIds?: readonly number[],
  ): Promise<ApiTypes.ExportArchiveResult | undefined> {
    const bridge = globalThis.noteHarborDesktop;

    if (bridge && typeof bridge.exportArchive === "function") {
      return (
        (await bridge.exportArchive(
          wireNullable(collectionIds),
          showcaseIds,
        )) ?? undefined
      );
    }

    return exportArchiveBrowser(collectionIds, showcaseIds);
  },
  getOperationStatus =
    async function getOperationStatus(): Promise<ApiTypes.OperationStatus> {
      const response = await request("/api/operations/status");
      return handleResponse<ApiTypes.OperationStatus>(response);
    },
  clearAppData = async function clearAppData(): Promise<unknown> {
    const response = await request("/api/archive/data", {
      method: "DELETE",
    });

    return handleResponse<unknown>(response);
  },
  getTags = async function getTags(
    collectionId?: number,
  ): Promise<ApiTypes.TagsPayload> {
    const response = await request(`${tagsBasePath(collectionId)}/suggestions`);
    return handleResponse<ApiTypes.TagsPayload>(response);
  },
  getShowcases =
    async function getShowcases(): Promise<ApiTypes.ShowcasesPayload> {
      const response = await request("/api/showcases");
      return handleResponse<ApiTypes.ShowcasesPayload>(response);
    },
  createShowcase = async function createShowcase(
    name?: string,
  ): Promise<ApiTypes.ShowcasePayload> {
    let bodyValue: { name?: string } = {};

    if (name !== undefined && name !== "") {
      bodyValue = { name };
    }
    const response = await request("/api/showcases", {
      body: JSON.stringify(bodyValue),
      headers,
      method: "POST",
    });

    return handleResponse<ApiTypes.ShowcasePayload>(response);
  },
  getCategories =
    async function getCategories(): Promise<ApiTypes.CategoriesPayload> {
      const response = await request("/api/categories");
      return handleResponse<ApiTypes.CategoriesPayload>(response);
    },
  createCategory = async function createCategory(
    name: string,
  ): Promise<{ category: DomainTypes.Category }> {
    const response = await request("/api/categories", {
      body: JSON.stringify({ name }),
      headers,
      method: "POST",
    });

    return handleResponse<{ category: DomainTypes.Category }>(response);
  },
  deleteCategory = async function deleteCategory(
    id: number,
  ): Promise<{ category: DomainTypes.Category }> {
    const response = await request(`/api/categories/${id}`, {
      method: "DELETE",
    });

    return handleResponse<{ category: DomainTypes.Category }>(response);
  },
  renameCategory = async function renameCategory(
    id: number,
    name: string,
  ): Promise<{ category: DomainTypes.Category }> {
    const response = await request(`/api/categories/${id}`, {
      body: JSON.stringify({ name }),
      headers,
      method: "PUT",
    });

    return handleResponse<{ category: DomainTypes.Category }>(response);
  },
  getShowcaseTree = async function getShowcaseTree(
    showcaseId: number,
  ): Promise<ApiTypes.ShowcaseTreePayload> {
    const response = await request(`/api/showcases/${showcaseId}/tree`);
    return handleResponse<ApiTypes.ShowcaseTreePayload>(response);
  },
  createShowcaseNode = async function createShowcaseNode(
    showcaseId: number,
    payload: Readonly<Record<string, unknown>>,
  ): Promise<ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload> {
    const response = await request(`/api/showcases/${showcaseId}/nodes`, {
      body: JSON.stringify(payload),
      headers,
      method: "POST",
    });

    return handleResponse<
      ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload
    >(response);
  },
  // Copy a category placement or grouping subtree into another showcase. A
  // Category stays top-level; a grouping appends under `parentId`. The server
  // Returns the new root node.
  duplicateNode = async function duplicateNode(
    id: number,
    showcaseId: number,
    parentId?: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    let payload: { parent_id?: number; showcase_id: number } = {
      showcase_id: showcaseId,
    };
    if (parentId !== undefined) {
      payload = { parent_id: parentId, showcase_id: showcaseId };
    }
    {
      const response = await request(`/api/nodes/${id}/duplicate`, {
        body: JSON.stringify(payload),
        headers,
        method: "POST",
      });

      return handleResponse<ApiTypes.ShowcaseNodePayload>(response);
    }
  },
  updateNode = async function updateNode(
    id: number,
    payload: Readonly<Record<string, unknown>>,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const response = await request(`/api/nodes/${id}`, {
      body: JSON.stringify(nodeWirePayload(payload)),
      headers,
      method: "PUT",
    });

    return handleResponse<ApiTypes.ShowcaseNodePayload>(response);
  },
  // Create a catalog shell: its own catalog metadata and free-text notes, never a
  // Library note. Picking a note later converts this same node with
  // `replaceCatalogEntryWithNote`.
  createCatalogEntry = async function createCatalogEntry(
    showcaseId: number,
    {
      parentId,
      entry,
    }: Readonly<Partial<ApiTypes.CreateCatalogEntryInput>> = {},
  ): Promise<ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload> {
    return createShowcaseNode(showcaseId, {
      entry,
      node_type: "catalog_entry",
      parent_id: parentId,
    });
  },
  // Catalog metadata lives on the entry node, never on the linked Note.
  updateCatalogEntry = async function updateCatalogEntry(
    id: number,
    entry: Readonly<Partial<ApiTypes.CreateCatalogEntryInput["entry"]>>,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    return updateNode(id, { entry });
  },
  // Turn a planned catalog shell into a real note card in place. The server keeps
  // The node's parent and position; the shell stops being a catalog entry.
  replaceCatalogEntryWithNote = async function replaceCatalogEntryWithNote(
    id: number,
    noteId: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    return updateNode(id, { node_type: "note", note_id: noteId });
  },
  deleteNode = async function deleteNode(
    id: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const response = await request(`/api/nodes/${id}`, {
      method: "DELETE",
    });

    return handleResponse<ApiTypes.ShowcaseNodePayload>(response);
  },
  renameShowcase = async function renameShowcase(
    showcaseId: number,
    name: string,
  ): Promise<ApiTypes.ShowcasePayload> {
    const response = await request(`/api/showcases/${showcaseId}`, {
      body: JSON.stringify({ name }),
      headers,
      method: "PUT",
    });

    return handleResponse<ApiTypes.ShowcasePayload>(response);
  },
  deleteShowcase = async function deleteShowcase(
    showcaseId: number,
  ): Promise<ApiTypes.ShowcasePayload> {
    const response = await request(`/api/showcases/${showcaseId}`, {
      method: "DELETE",
    });

    return handleResponse<ApiTypes.ShowcasePayload>(response);
  },
  reorderShowcases = async function reorderShowcases(
    ids: readonly number[],
  ): Promise<ApiTypes.ShowcasesPayload> {
    const response = await request("/api/showcases/order", {
      body: JSON.stringify({ ids }),
      headers,
      method: "PUT",
    });

    return handleResponse<ApiTypes.ShowcasesPayload>(response);
  },
  reorderNodes = async function reorderNodes(
    showcaseId: number,
    parentNodeId: number | undefined,
    nodeIds: readonly number[],
  ): Promise<ApiTypes.ShowcaseNodesPayload> {
    const response = await request("/api/nodes/order", {
      body: JSON.stringify({
        node_ids: nodeIds,
        parent_node_id: wireNullable(parentNodeId),
        showcase_id: showcaseId,
      }),
      headers,
      method: "PUT",
    });

    return handleResponse<ApiTypes.ShowcaseNodesPayload>(response);
  },
  // Reparent one node. `position` is the final zero-based index in the target
  // Sibling list; the server renumbers both lists in one transaction.
  moveNode = async function moveNode(
    id: number,
    parentNodeId: number | undefined,
    position: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const response = await request(`/api/nodes/${id}/move`, {
      body: JSON.stringify({
        parent_node_id: wireNullable(parentNodeId),
        position,
      }),
      headers,
      method: "PUT",
    });

    return handleResponse<ApiTypes.ShowcaseNodePayload>(response);
  },
  resolveScrapeTimeout = function resolveScrapeTimeout(
    timeoutMs = 0,
  ): number | undefined {
    if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
      return Math.min(timeoutMs, SCRAPE_NAVIGATION_TIMEOUT_MAX_MS);
    }
    return undefined;
  },
  startScrapeAbortTimer = function startScrapeAbortTimer(
    timeoutMs: number | undefined,
    controller: AbortControllerLike,
  ): ReturnType<typeof setTimeout> | undefined {
    if (timeoutMs === undefined || timeoutMs === 0) {
      return undefined;
    }
    return setTimeout(() => {
      controller.abort();
    }, timeoutMs + SCRAPE_PREVIEW_TIMEOUT_BUFFER_MS);
  },
  rethrowScrapeError = function rethrowScrapeError(error: unknown): never {
    if (isAbortError(error)) {
      throw new Error(scrapeTimeoutMessage);
    }

    if (
      Error.isError(error) &&
      /timed out|timeout .*exceeded/i.test(error.message || "")
    ) {
      throw new Error(scrapeTimeoutMessage);
    }

    throw error;
  },
  scrapePreview = async function scrapePreview(
    url: string,
    { timeoutMs }: { readonly timeoutMs?: number } = {},
  ): Promise<ApiTypes.ScrapePreviewResult> {
    const clampedTimeoutMs = resolveScrapeTimeout(timeoutMs),
      controller = new AbortController(),
      abortTimer = startScrapeAbortTimer(clampedTimeoutMs, controller);

    try {
      const response = await request("/api/scrape/preview", {
        body: JSON.stringify({
          timeoutMs: wireNullable(clampedTimeoutMs),
          url,
        }),
        headers,
        method: "POST",
        signal: controller.signal,
      });

      return await handleResponse<ApiTypes.ScrapePreviewResult>(response);
    } catch (error) {
      rethrowScrapeError(error);
      throw error;
    } finally {
      if (abortTimer) {
        clearTimeout(abortTimer);
      }
    }
  },
  apiModule = {
    clearAppData,
    createCatalogEntry,
    createCategory,
    createCollection,
    createNote,
    createShowcase,
    createShowcaseNode,
    deleteCategory,
    deleteCollection,
    deleteNode,
    deleteNote,
    deleteShowcase,
    duplicateNode,
    exportArchive,
    getAllNotes,
    getCategories,
    getCollections,
    getHealth,
    getNote,
    getNoteSiblings,
    getNotes,
    getOperationStatus,
    getShowcaseTree,
    getShowcases,
    getTags,
    importArchive,
    moveNode,
    moveNote,
    moveNotes,
    renameCategory,
    renameCollection,
    renameShowcase,
    reorderCollections,
    reorderNodes,
    reorderNotes,
    reorderShowcases,
    replaceCatalogEntryWithNote,
    scrapePreview,
    scrapeTimeoutMessage,
    updateCatalogEntry,
    updateNode,
    updateNote,
    updateNotesOwned,
    updateNotesTags,
  };

export default apiModule;
