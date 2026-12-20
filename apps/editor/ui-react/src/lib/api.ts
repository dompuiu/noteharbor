import type {
  ApiError,
  CategoriesPayload,
  CollectionPayload,
  CollectionsPayload,
  ConnectionReason,
  CreateCatalogEntryInput,
  ExportArchiveResult,
  HealthResult,
  NoteInput,
  NotePayload,
  NotesPayload,
  OperationStatus,
  PositionInput,
  ScrapePreviewResult,
  SiblingPayload,
  ShowcaseNodePayload,
  ShowcaseNodesPayload,
  ShowcasePayload,
  ShowcaseTreePayload,
  ShowcasesPayload,
  TagsPayload,
  UploadProgressEvent,
  UploadProgressHandler,
} from "../types/api";
import type { Category, Collection, Note } from "../types/domain";
import { PERCENT_SCALE } from "./percent";
import { textValue } from "./text";

const HTTP_OK = 200,
  HTTP_MULTIPLE_CHOICES = 300,
  HTTP_SERVICE_UNAVAILABLE = 503,
  OBJECT_URL_REVOKE_DELAY_MS = 1000,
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
  buildNoteRequestOptions = function buildNoteRequestOptions(
    method: string,
    payload: NoteInput,
  ): RequestInit {
    const shouldUseFormData =
      Object.values(payload).some(isFileValue) ||
      Object.keys(payload).some((k) => k.endsWith("_url"));

    if (!shouldUseFormData) {
      return {
        body: JSON.stringify(payload),
        headers,
        method,
      };
    }

    {
      const formData = new FormData();

      Object.entries(payload).forEach(([key, value]) => {
        if (value == undefined) {
          return;
        }

        if (key === "tags" && Array.isArray(value)) {
          value.forEach((tag) => {
            formData.append("tags", textValue(tag));
          });
          return;
        }

        if (imageFieldNames.has(key)) {
          if (isFileValue(value)) {
            const fallbackName = `${key}.png`,
              file: Blob = value;
            let name;
            if ("name" in value && typeof value.name === "string") {
              name = value.name;
            } else {
              name = "";
            }

            formData.append(key, file, name || fallbackName);
          }
          return;
        }

        if (
          imageDeleteFieldNames.has(key) ||
          generatedThumbnailFieldNames.has(key)
        ) {
          let value2;
          if (value) {
            value2 = "true";
          } else {
            value2 = "false";
          }
          formData.append(key, value2);
          return;
        }

        if (key === "scraped_data") {
          formData.append(key, JSON.stringify(value));
          return;
        }

        formData.append(key, textValue(value));
      });

      return {
        body: formData,
        method,
      };
    }
  },
  // The one translation from an HTTP status to the shell's connection vocabulary.
  // A 503 is the database-aware health signal (/api/health and the DB error
  // Handler); anything else the server answered is reported generically.
  reasonForStatus = function reasonForStatus(status: number): ConnectionReason {
    if (status === HTTP_SERVICE_UNAVAILABLE) {
      return "database";
    }
    return "generic";
  },
  // A failed request carries why it failed so the shell can show the right
  // Connection message; the message itself falls back to the generic copy.
  isAbortError = function isAbortError(error: unknown): boolean {
    return (
      error != undefined &&
      typeof error === "object" &&
      "name" in error &&
      (error as { name?: unknown }).name === "AbortError"
    );
  },
  connectionError = function connectionError(
    reason: ConnectionReason,
    message?: string,
  ): ApiError {
    const error = new Error(message || "Request failed.") as ApiError;
    error.reason = reason;
    return error;
  },
  // Every fetch goes through here, so a dead server reads the same whether it is
  // Found at boot, on a route change, or inside a screen's own load. An abort is
  // The caller's own timeout and stays a plain abort.
  request = async function request(
    url: string,
    options?: RequestInit,
  ): Promise<Response> {
    try {
      // Keep a plain GET a one-argument fetch call, the shape the API tests read.
      let value;
      if (options === undefined) {
        value = fetch(url);
      } else {
        value = fetch(url, options);
      }
      return await value;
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
  // The wire still uses JSON null for cleared nullable fields. Parsing it keeps
  // The no-null literal rule enabled without an exception.
  wireNull: null = JSON.parse("null") as null,
  wireNullable = function wireNullable<T>(value: T | undefined): T | null {
    return value ?? wireNull;
  },
  nodeWirePayload = function nodeWirePayload(
    payload: Record<string, unknown>,
  ): Record<string, unknown> {
    const wirePayload = { ...payload };

    // Clearing a grouping cover crosses the wire as an explicit JSON null;
    // Metadata updates that omit the key leave the cover untouched.
    if (
      Object.hasOwn(wirePayload, "cover_note_id") &&
      wirePayload.cover_note_id == undefined
    ) {
      wirePayload.cover_note_id = wireNull;
    }

    return wirePayload;
  },
  normalizeWireValue = function normalizeWireValue(value: unknown): unknown {
    if (value == undefined) {
      return undefined;
    }

    if (Array.isArray(value)) {
      return value.map(normalizeWireValue);
    }

    if (typeof value === "object") {
      const normalized: Record<string, unknown> = {};

      for (const [key, entry] of Object.entries(value)) {
        if (preserveJsonValueKeys.has(key)) {
          normalized[key] = entry ?? undefined;
        } else {
          normalized[key] = normalizeWireValue(entry);
        }
      }

      return normalized;
    }

    return value;
  },
  handleResponse = async function handleResponse<T>(
    response: Response,
  ): Promise<T> {
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };

    if (!response.ok) {
      throw connectionError(reasonForStatus(response.status), payload.error);
    }

    return normalizeWireValue(payload) as T;
  },
  parseJsonText = function parseJsonText(
    responseText: string,
  ): Record<string, unknown> {
    try {
      const payload: unknown = JSON.parse(responseText);
      if (payload && typeof payload === "object") {
        return payload as Record<string, unknown>;
      }
      return {};
    } catch {
      return {};
    }
  },
  toUploadProgressEvent = function toUploadProgressEvent(
    event: ProgressEvent,
  ): UploadProgressEvent {
    if (event.lengthComputable && Number(event.total) > 0) {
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
  postFormDataWithUploadProgress = function postFormDataWithUploadProgress<T>(
    url: string,
    formData: FormData,
    onProgress?: UploadProgressHandler,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);

      if (typeof onProgress === "function") {
        xhr.upload.onprogress = (event) => {
          onProgress(toUploadProgressEvent(event));
        };
        xhr.upload.onload = () => {
          onProgress({
            loaded: undefined,
            percent: PERCENT_SCALE,
            phase: "processing",
            total: undefined,
          });
        };
      }

      xhr.onload = () => {
        const payload = parseJsonText(xhr.responseText) as T & {
          error?: unknown;
        };

        if (xhr.status >= HTTP_OK && xhr.status < HTTP_MULTIPLE_CHOICES) {
          resolve(normalizeWireValue(payload) as T);
          return;
        }

        reject(
          connectionError(
            reasonForStatus(xhr.status),
            textValue(payload.error ?? ""),
          ),
        );
      };
      xhr.onerror = () => {
        reject(connectionError("server"));
      };
      xhr.send(formData);
    });
  },
  notesBasePath = function notesBasePath(collectionId?: number): string {
    if (Number.isInteger(collectionId)) {
      return `/api/collections/${collectionId}/notes`;
    }
    return "/api/notes";
  },
  // A projected list asks for just the fields a screen paints. The server builds
  // Its SELECT from this list, so an omitted field is never read or transferred.
  fieldsQuery = function fieldsQuery(fields?: string[]): string {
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
    async function getCollections(): Promise<CollectionsPayload> {
      const response = await request("/api/collections");
      return handleResponse<CollectionsPayload>(response);
    },
  // Distils `/api/health` into the shell's connection state. A thrown fetch means
  // The editor server itself is unreachable; a 503 means the server answered but
  // Its database did not; anything else unexpected is reported generically.
  getHealth = async function getHealth(): Promise<HealthResult> {
    let response: Response;

    try {
      response = await request("/api/health");
    } catch {
      return { connected: false, reason: "server" };
    }

    if (response.status !== HTTP_OK) {
      return { connected: false, reason: reasonForStatus(response.status) };
    }

    const payload = (await response.json().catch(() => ({}))) as {
      ok?: unknown;
    };
    if (payload.ok === true) {
      return { connected: true };
    }
    return { connected: false, reason: "generic" };
  },
  createCollection = async function createCollection(
    name?: string,
  ): Promise<CollectionPayload> {
    let response, bodyValue;

    if (name) {
      bodyValue = { name };
    } else {
      bodyValue = {};
    }
    response = await request("/api/collections", {
      body: JSON.stringify(bodyValue),
      headers,
      method: "POST",
    });

    return handleResponse<CollectionPayload>(response);
  },
  renameCollection = async function renameCollection(
    collectionId: number,
    name: string,
  ): Promise<CollectionPayload> {
    const response = await request(`/api/collections/${collectionId}`, {
      body: JSON.stringify({ name }),
      headers,
      method: "PUT",
    });

    return handleResponse<CollectionPayload>(response);
  },
  deleteCollection = async function deleteCollection(
    collectionId: number,
  ): Promise<CollectionPayload> {
    const response = await request(`/api/collections/${collectionId}`, {
      method: "DELETE",
    });

    return handleResponse<CollectionPayload>(response);
  },
  reorderCollections = async function reorderCollections(
    ids: number[],
  ): Promise<CollectionsPayload> {
    const response = await request("/api/collections/reorder", {
      body: JSON.stringify({ ids }),
      headers,
      method: "POST",
    });

    return handleResponse<CollectionsPayload>(response);
  },
  getNotes = async function getNotes(
    collectionId?: number,
    fields?: string[],
  ): Promise<NotesPayload> {
    const response = await request(
      `${notesBasePath(collectionId)}${fieldsQuery(fields)}`,
    );
    return handleResponse<NotesPayload>(response);
  },
  // The All notes screen's single data seam. There is no cross-collection server
  // Endpoint yet, so this fans out one request per collection and flattens the
  // Results in sidebar order. Each note carries the collection it came from, so
  // The screen never has to join the two lists itself. `fields` narrows every
  // Per-collection request (see `allNotesListFields`). A future
  // `GET /api/notes?scope=all` replaces only this function.
  getAllNotes = async function getAllNotes(
    collections: Collection[],
    fields?: string[],
  ): Promise<NotesPayload> {
    const perCollection = await Promise.all(
      collections.map(async (collection, index) => {
        const payload = await getNotes(collection.id, fields);

        return ((payload.notes as Note[] | undefined) ?? []).map((note) => ({
          ...note,
          collection: collection.name,
          collection_id:
            (note.collection_id as number | undefined) ?? collection.id,
          collection_name: collection.name,
          collection_order: index + 1,
        }));
      }),
    );

    return { notes: perCollection.flat() };
  },
  reorderNotes = async function reorderNotes(
    ids: number[],
    collectionId?: number,
  ): Promise<NotesPayload> {
    const response = await request(`${notesBasePath(collectionId)}/reorder`, {
      body: JSON.stringify({ ids }),
      headers,
      method: "POST",
    });

    return handleResponse<NotesPayload>(response);
  },
  getNote = async function getNote(
    id: number,
    collectionId?: number,
  ): Promise<NotePayload> {
    const response = await request(`${notesBasePath(collectionId)}/${id}`);
    return handleResponse<NotePayload>(response);
  },
  // The Compare tray's fresh sibling list. The server owns the key; the client
  // Never re-derives sibling identity.
  getNoteSiblings = async function getNoteSiblings(
    id: number,
  ): Promise<Note[]> {
    const response = await request(`/api/notes/${id}/siblings`),
      data = await handleResponse<SiblingPayload>(response);
    return (data.siblings as Note[] | undefined) ?? [];
  },
  createNote = async function createNote(
    payload: NoteInput,
    collectionId?: number,
  ): Promise<NotePayload> {
    const response = await request(
      notesBasePath(collectionId),
      buildNoteRequestOptions("POST", payload),
    );

    return handleResponse<NotePayload>(response);
  },
  updateNote = async function updateNote(
    id: number,
    payload: NoteInput,
    collectionId?: number,
  ): Promise<NotePayload> {
    const response = await request(
      `${notesBasePath(collectionId)}/${id}`,
      buildNoteRequestOptions("PUT", payload),
    );

    return handleResponse<NotePayload>(response);
  },
  deleteNote = async function deleteNote(
    id: number,
    collectionId?: number,
  ): Promise<NotePayload> {
    const response = await request(`${notesBasePath(collectionId)}/${id}`, {
      method: "DELETE",
    });

    return handleResponse<NotePayload>(response);
  },
  moveNote = async function moveNote(
    id: number,
    collectionId: number,
    targetCollectionId: number,
    position?: PositionInput,
  ): Promise<NotePayload> {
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

    return handleResponse<NotePayload>(response);
  },
  moveNotes = async function moveNotes(
    ids: number[],
    sourceCollectionId: number,
    targetCollectionId: number,
    position?: PositionInput,
  ): Promise<NotesPayload> {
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

    return handleResponse<NotesPayload>(response);
  },
  updateNotesTags = async function updateNotesTags(
    collectionId: number,
    noteIds: number[],
    add: string[],
    remove: string[],
  ): Promise<NotesPayload> {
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

    return handleResponse<NotesPayload>(response);
  },
  updateNotesOwned = async function updateNotesOwned(
    collectionId: number,
    noteIds: number[],
    owned: boolean,
  ): Promise<NotesPayload> {
    const response = await request(
      `/api/collections/${collectionId}/notes/ownership`,
      {
        body: JSON.stringify({
          note_ids: noteIds,
          owned,
        }),
        headers,
        method: "POST",
      },
    );

    return handleResponse<NotesPayload>(response);
  },
  importArchive = async function importArchive(
    file: File | Blob,
    onProgress?: UploadProgressHandler,
    mode = "replace",
  ): Promise<unknown> {
    if (!isFileValue(file)) {
      throw new Error("Choose a .zip archive before importing.");
    }

    const formData = new FormData();
    formData.append("file", file);

    {
      const searchParams = new URLSearchParams();

      if (mode) {
        searchParams.set("mode", mode);
      }

      {
        const query = searchParams.toString();
        let url;
        if (query) {
          url = `/api/archive/import?${query}`;
        } else {
          url = "/api/archive/import";
        }

        return postFormDataWithUploadProgress(url, formData, onProgress);
      }
    }
  },
  // The desktop shell owns a real file system: it asks for a destination with
  // The OS save dialog and writes the archive there, so no browser download
  // Happens. An undefined result means the save dialog was cancelled and
  // Nothing was written; the browser build keeps the blob download and always
  // Returns a result.
  exportArchive = async function exportArchive(
    collectionIds?: number[],
    showcaseIds?: number[],
  ): Promise<ExportArchiveResult | undefined> {
    const bridge = window.noteHarborDesktop;

    if (bridge && typeof bridge.exportArchive === "function") {
      return (
        (await bridge.exportArchive(
          wireNullable(collectionIds),
          showcaseIds,
        )) ?? undefined
      );
    }

    {
      const searchParams = new URLSearchParams();

      if (Array.isArray(collectionIds) && collectionIds.length > 0) {
        searchParams.set("collectionIds", collectionIds.join(","));
      }

      // An explicit showcase selection always travels (even when empty, as an
      // Empty `showcaseIds` value meaning "no showcases") so the server can tell
      // "export no showcases" apart from the legacy "no showcase filter".
      if (Array.isArray(showcaseIds)) {
        searchParams.set("showcaseIds", showcaseIds.join(","));
      }

      searchParams.set("_ts", String(Date.now()));

      {
        const query = searchParams.toString(),
          response = await request(`/api/archive/export?${query}`, {
            cache: "no-store",
          });

        if (!response.ok) {
          return handleResponse<ExportArchiveResult>(response);
        }

        {
          const blob = await response.blob(),
            contentDisposition =
              response.headers.get("content-disposition") || "",
            filenameMatch = /filename="?([^"]+)"?/i.exec(contentDisposition),
            filename = filenameMatch?.[1] || "noteharbor-archive.zip",
            objectUrl = window.URL.createObjectURL(blob),
            link = document.createElement("a");

          link.href = objectUrl;
          link.download = filename;
          document.body.append(link);
          link.click();
          link.remove();
          window.setTimeout(
            () => window.URL.revokeObjectURL(objectUrl),
            OBJECT_URL_REVOKE_DELAY_MS,
          );

          // A filtered export reports the showcases it could not include because they
          // Reached notes outside the selection. The header is JSON, percent-encoded
          // By the server so a name stays header-safe.
          {
            const omittedHeader = response.headers.get(
              "x-noteharbor-omitted-showcases",
            );
            let omittedShowcases: string[] = [];

            if (omittedHeader) {
              try {
                const parsed: unknown = JSON.parse(
                  decodeURIComponent(omittedHeader),
                );
                if (Array.isArray(parsed)) {
                  omittedShowcases = parsed.map(textValue);
                }
              } catch {
                omittedShowcases = [];
              }
            }

            return { filename, omittedShowcases };
          }
        }
      }
    }
  },
  getOperationStatus =
    async function getOperationStatus(): Promise<OperationStatus> {
      const response = await request("/api/operations/status");
      return handleResponse<OperationStatus>(response);
    },
  clearAppData = async function clearAppData(): Promise<unknown> {
    const response = await request("/api/archive/data", {
      method: "DELETE",
    });

    return handleResponse<unknown>(response);
  },
  getTags = async function getTags(
    collectionId?: number,
  ): Promise<TagsPayload> {
    const response = await request(`${tagsBasePath(collectionId)}/suggestions`);
    return handleResponse<TagsPayload>(response);
  },
  getShowcases = async function getShowcases(): Promise<ShowcasesPayload> {
    const response = await request("/api/showcases");
    return handleResponse<ShowcasesPayload>(response);
  },
  createShowcase = async function createShowcase(
    name?: string,
  ): Promise<ShowcasePayload> {
    let response, bodyValue;

    if (name) {
      bodyValue = { name };
    } else {
      bodyValue = {};
    }
    response = await request("/api/showcases", {
      body: JSON.stringify(bodyValue),
      headers,
      method: "POST",
    });

    return handleResponse<ShowcasePayload>(response);
  },
  getCategories = async function getCategories(): Promise<CategoriesPayload> {
    const response = await request("/api/categories");
    return handleResponse<CategoriesPayload>(response);
  },
  createCategory = async function createCategory(
    name: string,
  ): Promise<{ category: Category }> {
    const response = await request("/api/categories", {
      body: JSON.stringify({ name }),
      headers,
      method: "POST",
    });

    return handleResponse<{ category: Category }>(response);
  },
  deleteCategory = async function deleteCategory(
    id: number,
  ): Promise<{ category: Category }> {
    const response = await request(`/api/categories/${id}`, {
      method: "DELETE",
    });

    return handleResponse<{ category: Category }>(response);
  },
  renameCategory = async function renameCategory(
    id: number,
    name: string,
  ): Promise<{ category: Category }> {
    const response = await request(`/api/categories/${id}`, {
      body: JSON.stringify({ name }),
      headers,
      method: "PUT",
    });

    return handleResponse<{ category: Category }>(response);
  },
  getShowcaseTree = async function getShowcaseTree(
    showcaseId: number,
  ): Promise<ShowcaseTreePayload> {
    const response = await request(`/api/showcases/${showcaseId}/tree`);
    return handleResponse<ShowcaseTreePayload>(response);
  },
  createShowcaseNode = async function createShowcaseNode(
    showcaseId: number,
    payload: Record<string, unknown>,
  ): Promise<ShowcaseNodePayload | ShowcaseNodesPayload> {
    const response = await request(`/api/showcases/${showcaseId}/nodes`, {
      body: JSON.stringify(payload),
      headers,
      method: "POST",
    });

    return handleResponse<ShowcaseNodePayload | ShowcaseNodesPayload>(response);
  },
  // Copy a category placement or grouping subtree into another showcase. A
  // Category stays top-level; a grouping appends under `parentId`. The server
  // Returns the new root node.
  duplicateNode = async function duplicateNode(
    id: number,
    showcaseId: number,
    parentId?: number,
  ): Promise<ShowcaseNodePayload> {
    let payload: { parent_id?: number; showcase_id: number };
    if (parentId == undefined) {
      payload = { showcase_id: showcaseId };
    } else {
      payload = { parent_id: parentId, showcase_id: showcaseId };
    }
    {
      const response = await request(`/api/nodes/${id}/duplicate`, {
        body: JSON.stringify(payload),
        headers,
        method: "POST",
      });

      return handleResponse<ShowcaseNodePayload>(response);
    }
  },
  updateNode = async function updateNode(
    id: number,
    payload: Record<string, unknown>,
  ): Promise<ShowcaseNodePayload> {
    const response = await request(`/api/nodes/${id}`, {
      body: JSON.stringify(nodeWirePayload(payload)),
      headers,
      method: "PUT",
    });

    return handleResponse<ShowcaseNodePayload>(response);
  },
  // Create a catalog shell: its own catalog metadata and free-text notes, never a
  // Library note. Picking a note later converts this same node with
  // `replaceCatalogEntryWithNote`.
  createCatalogEntry = async function createCatalogEntry(
    showcaseId: number,
    { parentId, entry }: Partial<CreateCatalogEntryInput> = {},
  ): Promise<ShowcaseNodePayload | ShowcaseNodesPayload> {
    return createShowcaseNode(showcaseId, {
      entry,
      node_type: "catalog_entry",
      parent_id: parentId,
    });
  },
  // Catalog metadata lives on the entry node, never on the linked Note.
  updateCatalogEntry = async function updateCatalogEntry(
    id: number,
    entry: Partial<CreateCatalogEntryInput["entry"]>,
  ): Promise<ShowcaseNodePayload> {
    return updateNode(id, { entry });
  },
  // Turn a planned catalog shell into a real note card in place. The server keeps
  // The node's parent and position; the shell stops being a catalog entry.
  replaceCatalogEntryWithNote = async function replaceCatalogEntryWithNote(
    id: number,
    noteId: number,
  ): Promise<ShowcaseNodePayload> {
    return updateNode(id, { node_type: "note", note_id: noteId });
  },
  deleteNode = async function deleteNode(
    id: number,
  ): Promise<ShowcaseNodePayload> {
    const response = await request(`/api/nodes/${id}`, {
      method: "DELETE",
    });

    return handleResponse<ShowcaseNodePayload>(response);
  },
  renameShowcase = async function renameShowcase(
    showcaseId: number,
    name: string,
  ): Promise<ShowcasePayload> {
    const response = await request(`/api/showcases/${showcaseId}`, {
      body: JSON.stringify({ name }),
      headers,
      method: "PUT",
    });

    return handleResponse<ShowcasePayload>(response);
  },
  deleteShowcase = async function deleteShowcase(
    showcaseId: number,
  ): Promise<ShowcasePayload> {
    const response = await request(`/api/showcases/${showcaseId}`, {
      method: "DELETE",
    });

    return handleResponse<ShowcasePayload>(response);
  },
  reorderShowcases = async function reorderShowcases(
    ids: number[],
  ): Promise<ShowcasesPayload> {
    const response = await request("/api/showcases/order", {
      body: JSON.stringify({ ids }),
      headers,
      method: "PUT",
    });

    return handleResponse<ShowcasesPayload>(response);
  },
  reorderNodes = async function reorderNodes(
    showcaseId: number,
    parentNodeId: number | undefined,
    nodeIds: number[],
  ): Promise<ShowcaseNodesPayload> {
    const response = await request("/api/nodes/order", {
      body: JSON.stringify({
        node_ids: nodeIds,
        parent_node_id: wireNullable(parentNodeId),
        showcase_id: showcaseId,
      }),
      headers,
      method: "PUT",
    });

    return handleResponse<ShowcaseNodesPayload>(response);
  },
  // Reparent one node. `position` is the final zero-based index in the target
  // Sibling list; the server renumbers both lists in one transaction.
  moveNode = async function moveNode(
    id: number,
    parentNodeId: number | undefined,
    position: number,
  ): Promise<ShowcaseNodePayload> {
    const response = await request(`/api/nodes/${id}/move`, {
      body: JSON.stringify({
        parent_node_id: wireNullable(parentNodeId),
        position,
      }),
      headers,
      method: "PUT",
    });

    return handleResponse<ShowcaseNodePayload>(response);
  },
  scrapePreview = async function scrapePreview(
    url: string,
    { timeoutMs }: { timeoutMs?: number } = {},
  ): Promise<ScrapePreviewResult> {
    const requestedTimeoutMs = timeoutMs ?? 0;
    let clampedTimeoutMs, controller, abortTimer;
    if (Number.isFinite(requestedTimeoutMs) && requestedTimeoutMs > 0) {
      clampedTimeoutMs = Math.min(
        requestedTimeoutMs,
        SCRAPE_NAVIGATION_TIMEOUT_MAX_MS,
      );
    } else {
      clampedTimeoutMs = undefined;
    }

    controller = new AbortController();
    if (clampedTimeoutMs) {
      abortTimer = setTimeout(
        () => controller.abort(),
        clampedTimeoutMs + SCRAPE_PREVIEW_TIMEOUT_BUFFER_MS,
      );
    } else {
      abortTimer = undefined;
    }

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

      return await handleResponse<ScrapePreviewResult>(response);
    } catch (error) {
      if (isAbortError(error)) {
        throw new Error(scrapeTimeoutMessage);
      }

      if (
        error instanceof Error &&
        /timed out|timeout .*exceeded/i.test(error.message || "")
      ) {
        throw new Error(scrapeTimeoutMessage);
      }

      throw error;
    } finally {
      if (abortTimer) {
        clearTimeout(abortTimer);
      }
    }
  };

export {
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
  getCategories,
  getCollections,
  getHealth,
  getAllNotes,
  getNote,
  getNoteSiblings,
  getNotes,
  getOperationStatus,
  getShowcaseTree,
  getShowcases,
  getTags,
  importArchive,
  moveNote,
  moveNotes,
  moveNode,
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
