import type ApiTypes from "../types/api";
import pathsModule from "./api-paths";
import requestModule from "./api-request";

const { tagsBasePath: collectionTagsPath } = pathsModule,
  {
    HTTP_OK: OK_STATUS,
    handleResponse: unwrapResponse,
    headers: jsonHeaders,
    readJsonObject: readResponseJson,
    reasonForStatus: statusReason,
    request: sendRequest,
  } = requestModule,
  fetchCollections =
    async function fetchCollections(): Promise<ApiTypes.CollectionsPayload> {
      const reply = await sendRequest("/api/collections");
      return unwrapResponse<ApiTypes.CollectionsPayload>(reply);
    },
  // Distils `/api/health` into the shell's connection state. A thrown fetch means
  // The editor server itself is unreachable; a 503 means the server answered but
  // Its database did not; anything else unexpected is reported generically.
  requestHealthResponse = async function requestHealthResponse(): Promise<
    Response | undefined
  > {
    try {
      return await sendRequest("/api/health");
    } catch {
      return undefined;
    }
  },
  probeHealth = async function probeHealth(): Promise<ApiTypes.HealthResult> {
    const reply = await requestHealthResponse();
    if (reply === undefined) {
      return { connected: false, reason: "server" };
    }

    if (reply.status !== OK_STATUS) {
      return { connected: false, reason: statusReason(reply.status) };
    }

    {
      const body = await readResponseJson(reply);
      if (body.ok === true) {
        return { connected: true };
      }
    }
    return { connected: false, reason: "generic" };
  },
  postCollection = async function postCollection(
    name?: string,
  ): Promise<ApiTypes.CollectionPayload> {
    let payload: { name?: string } = {};

    if (name !== undefined && name !== "") {
      payload = { name };
    }
    const reply = await sendRequest("/api/collections", {
      body: JSON.stringify(payload),
      headers: jsonHeaders,
      method: "POST",
    });

    return unwrapResponse<ApiTypes.CollectionPayload>(reply);
  },
  putCollectionName = async function putCollectionName(
    collectionId: number,
    name: string,
  ): Promise<ApiTypes.CollectionPayload> {
    const reply = await sendRequest(`/api/collections/${collectionId}`, {
      body: JSON.stringify({ name }),
      headers: jsonHeaders,
      method: "PUT",
    });

    return unwrapResponse<ApiTypes.CollectionPayload>(reply);
  },
  removeCollection = async function removeCollection(
    collectionId: number,
  ): Promise<ApiTypes.CollectionPayload> {
    const reply = await sendRequest(`/api/collections/${collectionId}`, {
      method: "DELETE",
    });

    return unwrapResponse<ApiTypes.CollectionPayload>(reply);
  },
  putCollectionOrder = async function putCollectionOrder(
    ids: readonly number[],
  ): Promise<ApiTypes.CollectionsPayload> {
    const reply = await sendRequest("/api/collections/reorder", {
      body: JSON.stringify({ ids }),
      headers: jsonHeaders,
      method: "POST",
    });

    return unwrapResponse<ApiTypes.CollectionsPayload>(reply);
  },
  fetchTags = async function fetchTags(
    collectionId?: number,
  ): Promise<ApiTypes.TagsPayload> {
    const reply = await sendRequest(
      `${collectionTagsPath(collectionId)}/suggestions`,
    );
    return unwrapResponse<ApiTypes.TagsPayload>(reply);
  },
  apiCollectionsModule = {
    createCollection: postCollection,
    deleteCollection: removeCollection,
    getCollections: fetchCollections,
    getHealth: probeHealth,
    getTags: fetchTags,
    renameCollection: putCollectionName,
    reorderCollections: putCollectionOrder,
  };

export default apiCollectionsModule;
