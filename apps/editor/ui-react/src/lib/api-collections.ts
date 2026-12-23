import type ApiTypes from "../types/api";
import pathsModule from "./api-paths";
import requestModule from "./api-request";

const { tagsBasePath } = pathsModule,
  {
    HTTP_OK,
    handleResponse,
    headers,
    readJsonObject,
    reasonForStatus,
    request,
  } = requestModule,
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
  getTags = async function getTags(
    collectionId?: number,
  ): Promise<ApiTypes.TagsPayload> {
    const response = await request(`${tagsBasePath(collectionId)}/suggestions`);
    return handleResponse<ApiTypes.TagsPayload>(response);
  },
  apiCollectionsModule = {
    createCollection,
    deleteCollection,
    getCollections,
    getHealth,
    getTags,
    renameCollection,
    reorderCollections,
  };

export default apiCollectionsModule;
