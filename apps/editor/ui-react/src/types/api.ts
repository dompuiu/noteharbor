import type {
  CatalogEntry,
  Category,
  Collection,
  JsonValue,
  Note,
  Showcase,
  ShowcaseNode,
  Tag,
} from "./domain";

export type ConnectionReason = "server" | "database" | "generic";

export interface ApiError extends Error {
  reason?: ConnectionReason;
}

export interface HealthConnected {
  connected: true;
}

export interface HealthDisconnected {
  connected: false;
  reason: ConnectionReason;
}

export type HealthResult = HealthConnected | HealthDisconnected;

export type UploadPhase = "uploading" | "processing";

export interface UploadProgressEvent {
  loaded: number | null;
  total: number | null;
  percent: number | null;
  phase: UploadPhase;
}

export type UploadProgressHandler = (event: UploadProgressEvent) => void;

export interface NoteInput {
  denomination: string;
  issue_date: string;
  catalog_number: string;
  grading_company: string;
  grade: string;
  watermark: string;
  serial: string;
  url: string;
  notes: string;
  owned: boolean;
  tags: string[];
  scraped_data?: JsonValue | null;
  [key: string]:
    | string
    | boolean
    | string[]
    | File
    | Blob
    | JsonValue
    | null
    | undefined;
}

export interface PositionInput {
  mode: string;
  referenceId?: number | null;
}

export interface NotePayload {
  note: Note;
}

export interface NotesPayload {
  notes: Note[];
}

export interface SiblingPayload {
  siblings: Note[];
}

export interface CollectionsPayload {
  collections: Collection[];
}

export interface CollectionPayload {
  collection: Collection;
}

export interface ShowcasesPayload {
  showcases: Showcase[];
}

export interface ShowcasePayload {
  showcase: Showcase;
}

export interface CategoriesPayload {
  categories: Category[];
}

export interface ShowcaseTreePayload {
  showcase_id: number;
  nodes: ShowcaseNode[];
}

export interface ShowcaseNodePayload {
  node: ShowcaseNode;
}

export interface ShowcaseNodesPayload {
  nodes: ShowcaseNode[];
}

export interface TagsPayload {
  tags: Tag[];
}

export interface OperationStatus {
  currentOperation: string;
  isBusy: boolean;
  startedAt: string | null;
  details: JsonValue | null;
}

export interface ExportArchiveResult {
  filename: string;
  /** Present when the desktop shell saved the archive to disk. */
  path?: string;
  omittedShowcases: string[];
}

export interface CreateCatalogEntryInput {
  parentId?: number | null;
  entry: CatalogEntry;
}

export interface ScrapePreviewImage {
  type: string;
  variant: string;
  sourceUrl: string | null;
}

export interface ScrapePreviewResult {
  scraped_data: Record<string, unknown>;
  images: ScrapePreviewImage[];
}

export interface ScrapePreviewInput {
  timeoutMs?: number;
}

