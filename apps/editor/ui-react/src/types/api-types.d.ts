import type DomainTypes from "./domain";

// API payload shapes live in a global namespace so the type-only API module
// Can keep its default namespace shape without declaring a namespace in an
// ES module file.
declare global {
  namespace ApiTypes {
    type ConnectionReason = "server" | "database" | "generic";

    interface ApiError extends Error {
      readonly reason?: ConnectionReason;
    }

    interface HealthConnected {
      readonly connected: true;
    }

    interface HealthDisconnected {
      readonly connected: false;
      readonly reason: ConnectionReason;
    }

    type HealthResult = HealthConnected | HealthDisconnected;

    type UploadPhase = "uploading" | "processing";

    interface UploadProgressEvent {
      readonly loaded: number | undefined;
      readonly total: number | undefined;
      readonly percent: number | undefined;
      readonly phase: UploadPhase;
    }

    type UploadProgressHandler = (event: UploadProgressEvent) => void;

    interface NoteInput {
      readonly denomination: string;
      readonly issue_date: string;
      readonly catalog_number: string;
      readonly grading_company: string;
      readonly grade: string;
      readonly watermark: string;
      readonly serial: string;
      readonly url: string;
      readonly notes: string;
      readonly owned: boolean;
      readonly tags: readonly string[];
      readonly scraped_data?: DomainTypes.JsonValue;
      readonly [key: string]:
        | DomainTypes.JsonValue
        | LockedFile
        | Readonly<Blob>
        | undefined;
    }

    interface PositionInput {
      readonly mode: string;
      readonly referenceId?: number;
    }

    interface NotePayload {
      readonly note: DomainTypes.Note;
    }

    interface NotesPayload {
      readonly notes: readonly DomainTypes.Note[];
    }

    interface SiblingPayload {
      readonly siblings?: readonly DomainTypes.Note[];
    }

    interface CollectionsPayload {
      readonly collections: readonly DomainTypes.Collection[];
    }

    interface CollectionPayload {
      readonly collection: DomainTypes.Collection;
    }

    interface ShowcasesPayload {
      readonly showcases: readonly DomainTypes.Showcase[];
    }

    interface ShowcasePayload {
      readonly showcase: DomainTypes.Showcase;
    }

    interface CategoriesPayload {
      readonly categories: readonly DomainTypes.Category[];
    }

    interface ShowcaseTreePayload {
      readonly showcase_id: number;
      readonly nodes: readonly DomainTypes.ShowcaseNode[];
    }

    interface ShowcaseNodePayload {
      readonly node: DomainTypes.ShowcaseNode;
    }

    interface ShowcaseNodesPayload {
      readonly nodes: readonly DomainTypes.ShowcaseNode[];
    }

    interface TagsPayload {
      readonly tags: readonly DomainTypes.Tag[];
    }

    interface OperationStatus {
      readonly currentOperation: string;
      readonly isBusy: boolean;
      readonly startedAt: string | undefined;
      readonly details: DomainTypes.JsonValue | undefined;
    }

    interface ExportArchiveResult {
      readonly filename: string;
      /** Present when the desktop shell saved the archive to disk. */
      readonly path?: string;
      readonly omittedShowcases: readonly string[];
    }

    interface CreateCatalogEntryInput {
      readonly parentId?: number;
      readonly entry: DomainTypes.CatalogEntry;
    }

    interface ScrapePreviewImage {
      readonly type: string;
      readonly variant: string;
      readonly sourceUrl: string | undefined;
    }

    interface ScrapePreviewResult {
      readonly scraped_data: Readonly<Record<string, unknown>>;
      readonly images: readonly ScrapePreviewImage[];
    }

    interface ScrapeBrowserStatus {
      readonly available: boolean;
      readonly error: string | undefined;
      readonly launching: boolean;
      readonly supported: boolean;
    }
  }
}
