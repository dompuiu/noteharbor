import type ApiTypes from "../types/api";
import requestModule from "./api-request";
import wireModule from "./api-wire";

const { handleResponse, headers, request } = requestModule,
  { nodeWirePayload, wireNullable } = wireModule,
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
  duplicateNodePayload = function duplicateNodePayload(
    showcaseId: number,
    parentId: number | undefined,
  ): { readonly parent_id?: number; readonly showcase_id: number } {
    if (parentId === undefined) {
      return { showcase_id: showcaseId };
    }
    return { parent_id: parentId, showcase_id: showcaseId };
  },
  duplicateNode = async function duplicateNode(
    id: number,
    showcaseId: number,
    parentId?: number,
  ): Promise<ApiTypes.ShowcaseNodePayload> {
    const response = await request(`/api/nodes/${id}/duplicate`, {
      body: JSON.stringify(duplicateNodePayload(showcaseId, parentId)),
      headers,
      method: "POST",
    });

    return handleResponse<ApiTypes.ShowcaseNodePayload>(response);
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
  apiShowcasesModule = {
    createCatalogEntry,
    createShowcase,
    createShowcaseNode,
    deleteNode,
    deleteShowcase,
    duplicateNode,
    getShowcaseTree,
    getShowcases,
    moveNode,
    renameShowcase,
    reorderNodes,
    reorderShowcases,
    replaceCatalogEntryWithNote,
    updateCatalogEntry,
    updateNode,
  };

export default apiShowcasesModule;
