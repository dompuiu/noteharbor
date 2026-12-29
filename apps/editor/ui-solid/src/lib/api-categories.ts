import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import requestModule from "./api-request";

const {
    handleResponse: unwrapResponse,
    headers: jsonHeaders,
    request: sendRequest,
  } = requestModule,
  fetchCategories =
    async function fetchCategories(): Promise<ApiTypes.CategoriesPayload> {
      const reply = await sendRequest("/api/categories");
      return unwrapResponse<ApiTypes.CategoriesPayload>(reply);
    },
  postCategory = async function postCategory(
    name: string,
  ): Promise<{ category: DomainTypes.Category }> {
    const reply = await sendRequest("/api/categories", {
      body: JSON.stringify({ name }),
      headers: jsonHeaders,
      method: "POST",
    });

    return unwrapResponse<{ category: DomainTypes.Category }>(reply);
  },
  removeCategory = async function removeCategory(
    id: number,
  ): Promise<{ category: DomainTypes.Category }> {
    const reply = await sendRequest(`/api/categories/${id}`, {
      method: "DELETE",
    });

    return unwrapResponse<{ category: DomainTypes.Category }>(reply);
  },
  patchCategory = async function patchCategory(
    id: number,
    name: string,
  ): Promise<{ category: DomainTypes.Category }> {
    const reply = await sendRequest(`/api/categories/${id}`, {
      body: JSON.stringify({ name }),
      headers: jsonHeaders,
      method: "PUT",
    });

    return unwrapResponse<{ category: DomainTypes.Category }>(reply);
  },
  apiCategoriesModule = {
    createCategory: postCategory,
    deleteCategory: removeCategory,
    getCategories: fetchCategories,
    renameCategory: patchCategory,
  };

export default apiCategoriesModule;
