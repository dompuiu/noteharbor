import type DomainTypes from "./domain";

declare namespace ApiTypes {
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
    scraped_data?: DomainTypes.JsonValue;
    [key: string]: DomainTypes.JsonValue | File | Blob | undefined;
  }

  interface PositionInput {
    mode: string;
    referenceId?: number;
  }

  interface NotePayload {
    note: DomainTypes.Note;
  }

  interface NotesPayload {
    notes: DomainTypes.Note[];
  }

  interface SiblingPayload {
    siblings?: DomainTypes.Note[];
  }

  interface CollectionsPayload {
    collections: DomainTypes.Collection[];
  }

  interface CollectionPayload {
    collection: DomainTypes.Collection;
  }

  interface ShowcasesPayload {
    showcases: DomainTypes.Showcase[];
  }

  interface ShowcasePayload {
    showcase: DomainTypes.Showcase;
  }

  interface CategoriesPayload {
    categories: DomainTypes.Category[];
  }

  interface ShowcaseTreePayload {
    showcase_id: number;
    nodes: DomainTypes.ShowcaseNode[];
  }

  interface ShowcaseNodePayload {
    node: DomainTypes.ShowcaseNode;
  }

  interface ShowcaseNodesPayload {
    nodes: DomainTypes.ShowcaseNode[];
  }

  interface TagsPayload {
    tags: DomainTypes.Tag[];
  }

  interface OperationStatus {
    currentOperation: string;
    isBusy: boolean;
    startedAt: string | undefined;
    details: DomainTypes.JsonValue | undefined;
  }

  interface ExportArchiveResult {
    filename: string;
    /** Present when the desktop shell saved the archive to disk. */
    path?: string;
    omittedShowcases: string[];
  }

  interface CreateCatalogEntryInput {
    parentId?: number;
    entry: DomainTypes.CatalogEntry;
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
}

export default ApiTypes;
