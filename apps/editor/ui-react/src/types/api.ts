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

type ConnectionReason = "server" | "database" | "generic";

interface ApiError extends Error {
  reason?: ConnectionReason;
}

interface HealthConnected {
  connected: true;
}

interface HealthDisconnected {
  connected: false;
  reason: ConnectionReason;
}

type HealthResult = HealthConnected | HealthDisconnected;

type UploadPhase = "uploading" | "processing";

interface UploadProgressEvent {
  loaded: number | undefined;
  total: number | undefined;
  percent: number | undefined;
  phase: UploadPhase;
}

type UploadProgressHandler = (event: UploadProgressEvent) => void;

interface NoteInput {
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
  scraped_data?: JsonValue;
  [key: string]: JsonValue | File | Blob | undefined;
}

interface PositionInput {
  mode: string;
  referenceId?: number;
}

interface NotePayload {
  note: Note;
}

interface NotesPayload {
  notes: Note[];
}

interface SiblingPayload {
  siblings?: Note[];
}

interface CollectionsPayload {
  collections: Collection[];
}

interface CollectionPayload {
  collection: Collection;
}

interface ShowcasesPayload {
  showcases: Showcase[];
}

interface ShowcasePayload {
  showcase: Showcase;
}

interface CategoriesPayload {
  categories: Category[];
}

interface ShowcaseTreePayload {
  showcase_id: number;
  nodes: ShowcaseNode[];
}

interface ShowcaseNodePayload {
  node: ShowcaseNode;
}

interface ShowcaseNodesPayload {
  nodes: ShowcaseNode[];
}

interface TagsPayload {
  tags: Tag[];
}

interface OperationStatus {
  currentOperation: string;
  isBusy: boolean;
  startedAt: string | undefined;
  details: JsonValue | undefined;
}

interface ExportArchiveResult {
  filename: string;
  /** Present when the desktop shell saved the archive to disk. */
  path?: string;
  omittedShowcases: string[];
}

interface CreateCatalogEntryInput {
  parentId?: number;
  entry: CatalogEntry;
}

interface ScrapePreviewImage {
  type: string;
  variant: string;
  sourceUrl: string | undefined;
}

interface ScrapePreviewResult {
  scraped_data: Record<string, unknown>;
  images: ScrapePreviewImage[];
}

export type {
  ApiError,
  CategoriesPayload,
  CollectionPayload,
  CollectionsPayload,
  ConnectionReason,
  CreateCatalogEntryInput,
  ExportArchiveResult,
  HealthResult,
  NoteInput,
  NotePayload,
  NotesPayload,
  OperationStatus,
  PositionInput,
  ScrapePreviewImage,
  ScrapePreviewResult,
  ShowcaseNodePayload,
  ShowcaseNodesPayload,
  ShowcasePayload,
  ShowcaseTreePayload,
  ShowcasesPayload,
  SiblingPayload,
  TagsPayload,
  UploadProgressEvent,
  UploadProgressHandler,
};
