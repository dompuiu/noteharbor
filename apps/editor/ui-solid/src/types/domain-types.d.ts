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
    | readonly JsonValue[]
    | { readonly [key: string]: JsonValue };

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
    readonly id: string;
    readonly field: FilterField;
    readonly value: string;
    readonly negated: boolean;
  }

  /** One column model entry (Table screen and All notes screen). */
  interface TableColumn {
    readonly key: string;
    readonly label: string;
    readonly kind: ColumnKind;
    readonly width: number | undefined;
    readonly align: ColumnAlign;
    readonly sortable: boolean;
    readonly sticky: boolean;
    readonly pin?: ColumnPin;
    readonly hideable: boolean;
    readonly filterable: boolean;
    readonly matchMode: MatchMode;
    readonly multiple: boolean;
    readonly normalize: ((value: string) => string) | undefined;
    readonly isTags: boolean;
    readonly slideshowFilter: boolean;
    readonly sortValue?: (note: Note) => number | undefined;
  }

  interface Tag {
    readonly id: number;
    readonly name: string;
  }

  interface ImageRecord {
    readonly type: string;
    readonly variant: string;
    readonly localPath: string;
    readonly sourceUrl: string | undefined;
    readonly origin: string;
  }

  interface Note {
    readonly id: number;
    readonly collection_id: number;
    readonly display_order: number | undefined;
    readonly denomination: string | undefined;
    readonly issue_date: string | undefined;
    readonly catalog_number: string | undefined;
    readonly grading_company: string | undefined;
    readonly grade: string | undefined;
    readonly watermark: string | undefined;
    readonly serial: string | undefined;
    readonly url: string | undefined;
    readonly notes: string | undefined;
    readonly owned: boolean;
    readonly scraped_data: JsonValue | undefined;
    readonly images: readonly ImageRecord[];
    readonly created_at: string | undefined;
    readonly updated_at: string | undefined;
    readonly tags: readonly Tag[];
    /** Added by the All notes collection join; never stored on the server. */
    readonly collection?: string;
    readonly collection_name?: string;
    readonly collection_order?: number;
  }

  interface Collection {
    readonly id: number;
    readonly name: string;
    readonly display_order: number | undefined;
    readonly created_at: string;
    readonly updated_at: string;
    readonly note_count: number;
  }

  interface Category {
    readonly id: number;
    readonly name: string;
    readonly created_at: string | undefined;
    readonly updated_at: string | undefined;
    readonly showcase_count: number;
  }

  interface CatalogEntry {
    readonly catalog_number: string;
    readonly denomination: string;
    readonly issue_date: string;
    readonly source: string;
    readonly notes: string;
  }

  interface ShowcaseNode {
    readonly id: number;
    readonly node_type: ShowcaseNodeType;
    readonly name: string | undefined;
    readonly category_id: number | undefined;
    readonly parent_node_id: number | undefined;
    readonly note_id: number | undefined;
    readonly cover_note_id: number | undefined;
    readonly position: number | undefined;
    readonly note: Note | undefined;
    readonly cover_note: Note | undefined;
    readonly sibling_count?: number;
    readonly entry?: CatalogEntry;
    readonly children: readonly ShowcaseNode[];
  }

  interface Showcase {
    readonly id: number;
    readonly name: string;
    readonly display_order: number | undefined;
    readonly created_at: string | undefined;
    readonly updated_at: string | undefined;
    readonly note_count: number;
    readonly entry_count: number;
    readonly owned_count: number;
    readonly catalog_entry_count: number;
    readonly required_collection_ids: readonly number[];
    readonly category_ids: readonly number[];
  }

  interface VisibleTableState {
    readonly sortKey: string | undefined;
    readonly sortDirection: SortDirection;
    readonly visibleColumnKeys: readonly string[];
  }

  interface StoredTableState {
    readonly sortKey?: unknown;
    readonly sortDirection?: unknown;
    readonly visibleColumnKeys?: unknown;
    readonly [key: string]: unknown;
  }
}
