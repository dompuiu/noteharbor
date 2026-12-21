// UI shapes for the Editor UI. The Rust structs under apps/editor/server-rust
// Are the source of truth: a serde Option<T> arrives as JSON null and api.ts
// Maps it to undefined. Every collection field (tags, images, children, ids)
// Is an Array, never nullable. JsonValue keeps null because arbitrary JSON
// Values can contain it.

declare namespace DomainTypes {
  type JsonValue =
    | string
    | number
    | boolean
    | null
    | JsonValue[]
    | { [key: string]: JsonValue };

  type ShowcaseNodeType = "category" | "grouping" | "note" | "catalog_entry";

  type SortDirection = "asc" | "desc";

  type OwnershipState = "owned" | "seen" | "unseen";

  type ColumnKind =
    | "reorder"
    | "selection"
    | "order"
    | "thumbnail"
    | "data"
    | "actions";

  type ColumnAlign = "left" | "center" | "right";

  type ColumnPin = "start" | "end";

  type MatchMode =
    | "includes"
    | "catalogPrefix"
    | "catalogFamily"
    | "startsWith"
    | undefined;

  type FilterField =
    | "all"
    | "collection_name"
    | "catalog_number"
    | "denomination"
    | "issue_date"
    | "grading_company"
    | "grade"
    | "serial"
    | "tags";

  interface FilterCondition {
    id: string;
    field: FilterField;
    value: string;
    negated: boolean;
  }

  /** One column model entry (Table screen and All notes screen). */
  interface TableColumn {
    key: string;
    label: string;
    kind: ColumnKind;
    width: number | undefined;
    align: ColumnAlign;
    sortable: boolean;
    sticky: boolean;
    pin?: ColumnPin;
    hideable: boolean;
    filterable: boolean;
    matchMode: MatchMode;
    multiple: boolean;
    normalize: ((value: string) => string) | undefined;
    isTags: boolean;
    slideshowFilter: boolean;
    sortValue?: (note: Note) => number | undefined;
  }

  interface Tag {
    id: number;
    name: string;
  }

  interface ImageRecord {
    type: string;
    variant: string;
    localPath: string;
    sourceUrl: string | undefined;
    origin: string;
  }

  interface Note {
    id: number;
    collection_id: number;
    display_order: number | undefined;
    denomination: string | undefined;
    issue_date: string | undefined;
    catalog_number: string | undefined;
    grading_company: string | undefined;
    grade: string | undefined;
    watermark: string | undefined;
    serial: string | undefined;
    url: string | undefined;
    notes: string | undefined;
    owned: boolean;
    scraped_data: JsonValue | undefined;
    images: ImageRecord[];
    created_at: string | undefined;
    updated_at: string | undefined;
    tags: Tag[];
    /** Added by the All notes fan-out; never stored on the server. */
    collection?: string;
    collection_name?: string;
    collection_order?: number;
  }

  interface Collection {
    id: number;
    name: string;
    display_order: number | undefined;
    created_at: string;
    updated_at: string;
    note_count: number;
  }

  interface Category {
    id: number;
    name: string;
    created_at: string | undefined;
    updated_at: string | undefined;
    showcase_count: number;
  }

  interface CatalogEntry {
    catalog_number: string;
    denomination: string;
    issue_date: string;
    source: string;
    notes: string;
  }

  interface ShowcaseNode {
    id: number;
    node_type: ShowcaseNodeType;
    name: string | undefined;
    category_id: number | undefined;
    parent_node_id: number | undefined;
    note_id: number | undefined;
    cover_note_id: number | undefined;
    position: number | undefined;
    note: Note | undefined;
    cover_note: Note | undefined;
    sibling_count?: number;
    entry?: CatalogEntry;
    children: ShowcaseNode[];
  }

  interface Showcase {
    id: number;
    name: string;
    display_order: number | undefined;
    created_at: string | undefined;
    updated_at: string | undefined;
    note_count: number;
    entry_count: number;
    owned_count: number;
    catalog_entry_count: number;
    required_collection_ids: number[];
    category_ids: number[];
  }

  interface VisibleTableState {
    sortKey: string | undefined;
    sortDirection: SortDirection;
    visibleColumnKeys: string[];
  }

  interface StoredTableState {
    sortKey?: unknown;
    sortDirection?: unknown;
    visibleColumnKeys?: unknown;
    [key: string]: unknown;
  }
}

export default DomainTypes;
