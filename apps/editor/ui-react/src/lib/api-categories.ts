import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import requestModule from "./api-request";

const { handleResponse, headers, request } = requestModule,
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
  apiCategoriesModule = {
    createCategory,
    deleteCategory,
    getCategories,
    renameCategory,
  };

export default apiCategoriesModule;
