// UI shapes for the Editor UI. The Rust structs under apps/editor/server-rust
// Are the source of truth: a serde Option<T> arrives as JSON null and api.ts
// Maps it to undefined. Every collection field (tags, images, children, ids)
// Is an Array, never nullable. JsonValue keeps null because arbitrary JSON
// Values can contain it.

declare namespace DomainTypes {
  interface StoredTableState {
    readonly [key: string]: unknown;
    readonly sortDirection?: unknown;
    readonly sortKey?: unknown;
    readonly visibleColumnKeys?: unknown;
  }

  interface VisibleTableState {
    readonly sortDirection: SortDirection;
    readonly sortKey: string | undefined;
    readonly visibleColumnKeys: readonly string[];
  }

  interface Showcase {
    readonly catalog_entry_count: number;
    readonly category_ids: readonly number[];
    readonly created_at: string | undefined;
    readonly display_order: number | undefined;
    readonly entry_count: number;
    readonly id: number;
    readonly name: string;
    readonly note_count: number;
    readonly owned_count: number;
    readonly required_collection_ids: readonly number[];
    readonly updated_at: string | undefined;
  }

  interface ShowcaseNode {
    readonly category_id: number | undefined;
    readonly children: readonly ShowcaseNode[];
    readonly cover_note: Note | undefined;
    readonly cover_note_id: number | undefined;
    readonly entry?: CatalogEntry;
    readonly id: number;
    readonly name: string | undefined;
    readonly node_type: ShowcaseNodeType;
    readonly note: Note | undefined;
    readonly note_id: number | undefined;
    readonly parent_node_id: number | undefined;
    readonly position: number | undefined;
    readonly sibling_count?: number;
  }

  interface CatalogEntry {
    readonly catalog_number: string;
    readonly denomination: string;
    readonly issue_date: string;
    readonly notes: string;
    readonly source: string;
  }

  interface Category {
    readonly created_at: string | undefined;
    readonly id: number;
    readonly name: string;
    readonly showcase_count: number;
    readonly updated_at: string | undefined;
  }

  interface Collection {
    readonly created_at: string;
    readonly display_order: number | undefined;
    readonly id: number;
    readonly name: string;
    readonly note_count: number;
    readonly updated_at: string;
  }

  interface Note {
    readonly catalog_number: string | undefined;
    /** Added by the All notes collection join; never stored on the server. */
    readonly collection?: string;
    readonly collection_id: number;
    readonly collection_name?: string;
    readonly collection_order?: number;
    readonly created_at: string | undefined;
    readonly denomination: string | undefined;
    readonly display_order: number | undefined;
    readonly grade: string | undefined;
    readonly grading_company: string | undefined;
    readonly id: number;
    readonly images: readonly ImageRecord[];
    readonly issue_date: string | undefined;
    readonly notes: string | undefined;
    readonly owned: boolean;
    readonly scraped_data: JsonValue | undefined;
    readonly serial: string | undefined;
    readonly tags: readonly Tag[];
    readonly updated_at: string | undefined;
    readonly url: string | undefined;
    readonly watermark: string | undefined;
  }

  interface ImageRecord {
    readonly localPath: string;
    readonly origin: string;
    readonly sourceUrl: string | undefined;
    readonly type: string;
    readonly variant: string;
  }

  interface Tag {
    readonly id: number;
    readonly name: string;
  }

  /** One column model entry (Table screen and All notes screen). */
  interface TableColumn {
    readonly align: ColumnAlign;
    readonly filterable: boolean;
    readonly hideable: boolean;
    readonly isTags: boolean;
    readonly key: string;
    readonly kind: ColumnKind;
    readonly label: string;
    readonly matchMode: MatchMode;
    readonly multiple: boolean;
    readonly normalize: ((value: string) => string) | undefined;
    readonly pin?: ColumnPin;
    readonly slideshowFilter: boolean;
    readonly sortable: boolean;
    readonly sortValue?: (note: Note) => number | undefined;
    readonly sticky: boolean;
    readonly width: number | undefined;
  }

  interface FilterCondition {
    readonly field: FilterField;
    readonly id: string;
    readonly negated: boolean;
    readonly value: string;
  }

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

  type MatchMode =
    | "includes"
    | "catalogPrefix"
    | "catalogFamily"
    | "startsWith"
    | undefined;

  type ColumnPin = "start" | "end";

  type ColumnAlign = "left" | "center" | "right";

  type ColumnKind =
    | "reorder"
    | "selection"
    | "order"
    | "thumbnail"
    | "data"
    | "actions";

  type OwnershipState = "owned" | "seen" | "unseen";

  type SortDirection = "asc" | "desc";

  type ShowcaseNodeType = "category" | "grouping" | "note" | "catalog_entry";

  type JsonValue =
    | string
    | number
    | boolean
    | null
    | readonly JsonValue[]
    | { readonly [key: string]: JsonValue };
}
