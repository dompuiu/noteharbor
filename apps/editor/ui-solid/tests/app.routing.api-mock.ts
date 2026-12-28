import { vi } from "vitest";

const api = {
  createCatalogEntry: vi.fn(),
  createCategory: vi.fn(),
  createCollection: vi.fn(),
  createShowcase: vi.fn(),
  createShowcaseNode: vi.fn(),
  deleteCategory: vi.fn(),
  deleteCollection: vi.fn(),
  deleteNode: vi.fn(),
  deleteNote: vi.fn(),
  getAllNotes: vi.fn(),
  getCategories: vi.fn(),
  getCollections: vi.fn(),
  getHealth: vi.fn(),
  getNotes: vi.fn(),
  getShowcaseTree: vi.fn(),
  getShowcases: vi.fn(),
  getTags: vi.fn(),
  moveNotes: vi.fn(),
  renameCollection: vi.fn(),
  renameShowcase: vi.fn(),
  reorderCollections: vi.fn(),
  reorderNotes: vi.fn(),
  reorderShowcases: vi.fn(),
  updateCatalogEntry: vi.fn(),
  updateNode: vi.fn(),
  updateNotesOwned: vi.fn(),
  updateNotesTags: vi.fn(),
};

export default api;
