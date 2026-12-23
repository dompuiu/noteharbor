import { vi } from "vitest";

const api = {
  createCatalogEntry: vi.fn(),
  createShowcaseNode: vi.fn(),
  deleteNode: vi.fn(),
  duplicateNode: vi.fn(),
  getShowcaseTree: vi.fn(),
  moveNode: vi.fn(),
  reorderNodes: vi.fn(),
  replaceCatalogEntryWithNote: vi.fn(),
  updateCatalogEntry: vi.fn(),
  updateNode: vi.fn(),
  updateNote: vi.fn(),
};

export default api;
