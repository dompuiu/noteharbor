// Wire shapes for the Editor UI. The Rust structs under
// apps/editor/server-rust/src are the source of truth: a serde `Option<T>` is
// `T | null`, and every collection field (tags, images, children, ids) is an
// array, never nullable.

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type ShowcaseNodeType =
  | "category"
  | "grouping"
  | "note"
  | "catalog_entry";

export type SortDirection = "asc" | "desc";

export type OwnershipState = "owned" | "seen" | "unseen";

export type ColumnKind =
  | "reorder"
  | "selection"
  | "order"
  | "thumbnail"
  | "data"
  | "actions";

export type ColumnAlign = "left" | "center" | "right";

export type ColumnPin = "start" | "end";

export type MatchMode =
  | "includes"
  | "catalogPrefix"
  | "catalogFamily"
  | "startsWith"
  | null;

export type FilterField =
  | "all"
  | "collection_name"
  | "catalog_number"
  | "denomination"
  | "issue_date"
  | "grading_company"
  | "grade"
  | "serial"
  | "tags";

export interface FilterCondition {
  id: string;
  field: FilterField;
  value: string;
  negated: boolean;
}

/** One column model entry (Table screen and All notes screen). */
export interface TableColumn {
  key: string;
  label: string;
  kind: ColumnKind;
  width: number | null;
  align: ColumnAlign;
  sortable: boolean;
  sticky: boolean;
  pin?: ColumnPin;
  hideable: boolean;
  filterable: boolean;
  matchMode: MatchMode;
  multiple: boolean;
  normalize: ((value: string) => string) | null;
  isTags: boolean;
  slideshowFilter: boolean;
  sortValue?: ((note: Note) => number | null) | null;
}

export interface Tag {
  id: number;
  name: string;
}

export interface ImageRecord {
  type: string;
  variant: string;
  localPath: string;
  sourceUrl: string | null;
  origin: string;
}

export interface Note {
  id: number;
  collection_id: number;
  display_order: number | null;
  denomination: string | null;
  issue_date: string | null;
  catalog_number: string | null;
  grading_company: string | null;
  grade: string | null;
  watermark: string | null;
  serial: string | null;
  url: string | null;
  notes: string | null;
  owned: boolean;
  scraped_data: JsonValue | null;
  images: ImageRecord[];
  created_at: string | null;
  updated_at: string | null;
  tags: Tag[];
  /** Added by the All notes fan-out; never stored on the server. */
  collection?: string;
  collection_name?: string;
  collection_order?: number;
}

export interface Collection {
  id: number;
  name: string;
  display_order: number | null;
  created_at: string;
  updated_at: string;
  note_count: number;
}

export interface Category {
  id: number;
  name: string;
  created_at: string | null;
  updated_at: string | null;
  showcase_count: number;
}

export interface CatalogEntry {
  catalog_number: string;
  denomination: string;
  issue_date: string;
  source: string;
  notes: string;
}

export interface ShowcaseNode {
  id: number;
  node_type: ShowcaseNodeType;
  name: string | null;
  category_id: number | null;
  parent_node_id: number | null;
  note_id: number | null;
  cover_note_id: number | null;
  position: number | null;
  note: Note | null;
  cover_note: Note | null;
  sibling_count?: number;
  entry?: CatalogEntry;
  children: ShowcaseNode[];
}

export interface Showcase {
  id: number;
  name: string;
  display_order: number | null;
  created_at: string | null;
  updated_at: string | null;
  note_count: number;
  entry_count: number;
  owned_count: number;
  catalog_entry_count: number;
  required_collection_ids: number[];
  category_ids: number[];
}

export interface VisibleTableState {
  sortKey: string | null;
  sortDirection: SortDirection;
  visibleColumnKeys: string[];
}

export interface StoredTableState {
  sortKey?: unknown;
  sortDirection?: unknown;
  visibleColumnKeys?: unknown;
  [key: string]: unknown;
}
