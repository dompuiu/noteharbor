import type ApiTypes from "../types/api";
import requestModule from "./api-request";
import wireModule from "./api-wire";

const {
    handleResponse: unwrapResponse,
    headers: jsonHeaders,
    request: sendRequest,
  } = requestModule,
  { nodeWirePayload: payloadForNode, wireNullable: nullablePayload } =
    wireModule,
  fetchShowcaseList =
    async function fetchShowcaseList(): Promise<ApiTypes.ShowcasesPayload> {
      const reply = await sendRequest("/api/showcases");
      return unwrapResponse<ApiTypes.ShowcasesPayload>(reply);
    },
  createShowcaseRecord = async function createShowcaseRecord(
    name?: string,
  ): Promise<ApiTypes.ShowcasePayload> {
    let bodyPayload: { name?: string } = {};

    if (name !== undefined && name !== "") {
      bodyPayload = { name };
    }
    const reply = await sendRequest("/api/showcases", {
      body: JSON.stringify(bodyPayload),
      headers: jsonHeaders,
      method: "POST",
    });

    return unwrapResponse<ApiTypes.ShowcasePayload>(reply);
  },
  fetchShowcaseTree = async function fetchShowcaseTree(
    showcaseId: number,
  ): Promise<ApiTypes.ShowcaseTreePayload> {
    const reply = await sendRequest(`/api/showcases/${showcaseId}/tree`);
    return unwrapResponse<ApiTypes.ShowcaseTreePayload>(reply);
  },
  postShowcaseNode = async function postShowcaseNode(
    showcaseId: number,
    nodePayload: Readonly<Record<string, unknown>>,
  ): Promise<ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload> {
    const reply = await sendRequest(`/api/showcases/${showcaseId}/nodes`, {
      body: JSON.stringify(nodePayload),
      headers: jsonHeaders,
      method: "POST",
    });

    return unwrapResponse<
      ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload
    >(reply);
  },
  // Copy a category placement or grouping subtree into another showcase. A
  // Category stays top-level; a grouping appends under `parentId`. The server
  // Returns the new root node.
  buildDuplicatePayload = function buildDuplicatePayload(
    showcaseId: number,
    parentId: number | undefined,
  ): { readonly parent_id?: number; readonly showcase_id: number } {
    if (parentId === undefined) {
      return { showcase_id: showcaseId };
    }
    return { parent_id: parentId, showcase_id: showcaseId };
  },
  copyShowcaseNode = async function copyShowcaseNode(
    id: number,
    showcaseId: number,
    parentId?: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const reply = await sendRequest(`/api/nodes/${id}/duplicate`, {
      body: JSON.stringify(buildDuplicatePayload(showcaseId, parentId)),
      headers: jsonHeaders,
      method: "POST",
    });

    return unwrapResponse<ApiTypes.ShowcaseNodePayload>(reply);
  },
  saveNode = async function saveNode(
    id: number,
    nodePayload: Readonly<Record<string, unknown>>,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const reply = await sendRequest(`/api/nodes/${id}`, {
      body: JSON.stringify(payloadForNode(nodePayload)),
      headers: jsonHeaders,
      method: "PUT",
    });

    return unwrapResponse<ApiTypes.ShowcaseNodePayload>(reply);
  },
  // Create a catalog shell: its own catalog metadata and free-text notes, never a
  // Library note. Picking a note later converts this same node with
  // `swapCatalogEntryForNote`.
  postCatalogEntry = async function postCatalogEntry(
    showcaseId: number,
    {
      parentId,
      entry,
    }: Readonly<Partial<ApiTypes.CreateCatalogEntryInput>> = {},
  ): Promise<ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload> {
    return postShowcaseNode(showcaseId, {
      entry,
      node_type: "catalog_entry",
      parent_id: parentId,
    });
  },
  // Catalog metadata lives on the entry node, never on the linked Note.
  patchCatalogEntry = async function patchCatalogEntry(
    id: number,
    entry: Readonly<Partial<ApiTypes.CreateCatalogEntryInput["entry"]>>,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    return saveNode(id, { entry });
  },
  // Turn a planned catalog shell into a real note card in place. The server keeps
  // The node's parent and position; the shell stops being a catalog entry.
  swapCatalogEntryForNote = async function swapCatalogEntryForNote(
    id: number,
    noteId: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    return saveNode(id, { node_type: "note", note_id: noteId });
  },
  removeNode = async function removeNode(
    id: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const reply = await sendRequest(`/api/nodes/${id}`, {
      method: "DELETE",
    });

    return unwrapResponse<ApiTypes.ShowcaseNodePayload>(reply);
  },
  updateShowcaseName = async function updateShowcaseName(
    showcaseId: number,
    name: string,
  ): Promise<ApiTypes.ShowcasePayload> {
    const reply = await sendRequest(`/api/showcases/${showcaseId}`, {
      body: JSON.stringify({ name }),
      headers: jsonHeaders,
      method: "PUT",
    });

    return unwrapResponse<ApiTypes.ShowcasePayload>(reply);
  },
  removeShowcase = async function removeShowcase(
    showcaseId: number,
  ): Promise<ApiTypes.ShowcasePayload> {
    const reply = await sendRequest(`/api/showcases/${showcaseId}`, {
      method: "DELETE",
    });

    return unwrapResponse<ApiTypes.ShowcasePayload>(reply);
  },
  saveShowcaseOrder = async function saveShowcaseOrder(
    ids: readonly number[],
  ): Promise<ApiTypes.ShowcasesPayload> {
    const reply = await sendRequest("/api/showcases/order", {
      body: JSON.stringify({ ids }),
      headers: jsonHeaders,
      method: "PUT",
    });

    return unwrapResponse<ApiTypes.ShowcasesPayload>(reply);
  },
  saveNodeOrder = async function saveNodeOrder(
    showcaseId: number,
    parentNodeId: number | undefined,
    nodeIds: readonly number[],
  ): Promise<ApiTypes.ShowcaseNodesPayload> {
    const reply = await sendRequest("/api/nodes/order", {
      body: JSON.stringify({
        node_ids: nodeIds,
        parent_node_id: nullablePayload(parentNodeId),
        showcase_id: showcaseId,
      }),
      headers: jsonHeaders,
      method: "PUT",
    });

    return unwrapResponse<ApiTypes.ShowcaseNodesPayload>(reply);
  },
  // Reparent one node. `position` is the final zero-based index in the target
  // Sibling list; the server renumbers both lists in one transaction.
  moveShowcaseNode = async function moveShowcaseNode(
    id: number,
    parentNodeId: number | undefined,
    position: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const reply = await sendRequest(`/api/nodes/${id}/move`, {
      body: JSON.stringify({
        parent_node_id: nullablePayload(parentNodeId),
        position,
      }),
      headers: jsonHeaders,
      method: "PUT",
    });

    return unwrapResponse<ApiTypes.ShowcaseNodePayload>(reply);
  },
  showcasesApi = {
    createCatalogEntry: postCatalogEntry,
    createShowcase: createShowcaseRecord,
    createShowcaseNode: postShowcaseNode,
    deleteNode: removeNode,
    deleteShowcase: removeShowcase,
    duplicateNode: copyShowcaseNode,
    getShowcaseTree: fetchShowcaseTree,
    getShowcases: fetchShowcaseList,
    moveNode: moveShowcaseNode,
    renameShowcase: updateShowcaseName,
    reorderNodes: saveNodeOrder,
    reorderShowcases: saveShowcaseOrder,
    replaceCatalogEntryWithNote: swapCatalogEntryForNote,
    updateCatalogEntry: patchCatalogEntry,
    updateNode: saveNode,
  };

export default showcasesApi;
