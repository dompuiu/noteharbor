import type { NoteInput } from "../types/api";
import type {
  CatalogEntry,
  Category,
  Collection,
  FilterCondition,
  ImageRecord,
  Note,
  Showcase,
  ShowcaseNode,
  Tag,
} from "../types/domain";

// Typed factories for test fixtures. Every field has a real default so a test
// States only the values it cares about, and the object still matches the wire
// Shape the Rust server sends.

export const makeTag = function makeTag(overrides: Partial<Tag> = {}): Tag {
    return { id: 1, name: "tag", ...overrides };
  },
  makeImage = function makeImage(
    overrides: Partial<ImageRecord> = {},
  ): ImageRecord {
    return {
      type: "front",
      variant: "full",
      localPath: "/api/images/notes/1/front-full.jpg",
      sourceUrl: null,
      origin: "uploaded",
      ...overrides,
    };
  },
  makeNote = function makeNote(overrides: Partial<Note> = {}): Note {
    return {
      id: 1,
      collection_id: 1,
      display_order: 1,
      denomination: "",
      issue_date: "",
      catalog_number: "",
      grading_company: "",
      grade: "",
      watermark: "",
      serial: "",
      url: "",
      notes: "",
      owned: true,
      scraped_data: null,
      images: [],
      created_at: null,
      updated_at: null,
      tags: [],
      ...overrides,
    };
  },
  makeCollection = function makeCollection(
    overrides: Partial<Collection> = {},
  ): Collection {
    return {
      id: 1,
      name: "Collection",
      display_order: 1,
      created_at: "",
      updated_at: "",
      note_count: 0,
      ...overrides,
    };
  },
  makeCategory = function makeCategory(
    overrides: Partial<Category> = {},
  ): Category {
    return {
      id: 1,
      name: "Category",
      created_at: null,
      updated_at: null,
      showcase_count: 0,
      ...overrides,
    };
  },
  makeCatalogEntry = function makeCatalogEntry(
    overrides: Partial<CatalogEntry> = {},
  ): CatalogEntry {
    return {
      catalog_number: "",
      denomination: "",
      issue_date: "",
      source: "",
      notes: "",
      ...overrides,
    };
  },
  makeShowcaseNode = function makeShowcaseNode(
    overrides: Partial<ShowcaseNode> = {},
  ): ShowcaseNode {
    return {
      id: 1,
      node_type: "note",
      name: null,
      category_id: null,
      parent_node_id: null,
      note_id: null,
      cover_note_id: null,
      position: 1,
      note: null,
      cover_note: null,
      children: [],
      ...overrides,
    };
  },
  makeShowcase = function makeShowcase(
    overrides: Partial<Showcase> = {},
  ): Showcase {
    return {
      id: 1,
      name: "Showcase",
      display_order: 1,
      created_at: null,
      updated_at: null,
      note_count: 0,
      entry_count: 0,
      owned_count: 0,
      catalog_entry_count: 0,
      required_collection_ids: [],
      category_ids: [],
      ...overrides,
    };
  },
  makeCondition = function makeCondition(
    overrides: Partial<FilterCondition> = {},
  ): FilterCondition {
    return {
      id: "filter-test",
      field: "denomination",
      value: "",
      negated: false,
      ...overrides,
    };
  },
  makeNoteInput = function makeNoteInput(
    overrides: Partial<NoteInput> = {},
  ): NoteInput {
    return {
      denomination: "",
      issue_date: "",
      catalog_number: "",
      grading_company: "",
      grade: "",
      watermark: "",
      serial: "",
      url: "",
      notes: "",
      owned: false,
      tags: [],
      ...overrides,
    };
  };
