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
      readonly phase: UploadPhase;
      readonly percent: number | undefined;
      readonly total: number | undefined;
    }

    type UploadProgressHandler = (event: UploadProgressEvent) => void;

    interface ScrapePreviewResult {
      readonly images: readonly ScrapePreviewImage[];
      readonly scraped_data: Readonly<Record<string, unknown>>;
    }

    interface ScrapeBrowserStatus {
      readonly available: boolean;
      readonly error: string | undefined;
      readonly launching: boolean;
      readonly supported: boolean;
    }

    interface ScrapePreviewImage {
      readonly sourceUrl: string | undefined;
      readonly type: string;
      readonly variant: string;
    }

    interface CreateCatalogEntryInput {
      readonly entry: DomainTypes.CatalogEntry;
      readonly parentId?: number;
    }

    interface ExportArchiveResult {
      readonly filename: string;
      readonly omittedShowcases: readonly string[];
      /** Present when the desktop shell saved the archive to disk. */
      readonly path?: string;
    }

    interface OperationStatus {
      readonly currentOperation: string;
      readonly details: DomainTypes.JsonValue | undefined;
      readonly isBusy: boolean;
      readonly startedAt: string | undefined;
    }

    interface TagsPayload {
      readonly tags: readonly DomainTypes.Tag[];
    }

    interface ShowcaseNodesPayload {
      readonly nodes: readonly DomainTypes.ShowcaseNode[];
    }

    interface ShowcaseNodePayload {
      readonly node: DomainTypes.ShowcaseNode;
    }

    interface ShowcaseTreePayload {
      readonly nodes: readonly DomainTypes.ShowcaseNode[];
      readonly showcase_id: number;
    }

    interface CategoriesPayload {
      readonly categories: readonly DomainTypes.Category[];
    }

    interface ShowcasePayload {
      readonly showcase: DomainTypes.Showcase;
    }

    interface ShowcasesPayload {
      readonly showcases: readonly DomainTypes.Showcase[];
    }

    interface CollectionPayload {
      readonly collection: DomainTypes.Collection;
    }

    interface CollectionsPayload {
      readonly collections: readonly DomainTypes.Collection[];
    }

    interface SiblingPayload {
      readonly siblings?: readonly DomainTypes.Note[];
    }

    interface NotesPayload {
      readonly notes: readonly DomainTypes.Note[];
    }

    interface NotePayload {
      readonly note: DomainTypes.Note;
    }

    interface PositionInput {
      readonly mode: string;
      readonly referenceId?: number;
    }

    interface NoteInput {
      readonly catalog_number: string;
      readonly denomination: string;
      readonly grade: string;
      readonly grading_company: string;
      readonly issue_date: string;
      readonly notes: string;
      readonly owned: boolean;
      readonly scraped_data?: DomainTypes.JsonValue;
      readonly serial: string;
      readonly tags: readonly string[];
      readonly url: string;
      readonly watermark: string;
      readonly [key: string]:
        | DomainTypes.JsonValue
        | LockedFile
        | Readonly<Blob>
        | undefined;
    }
  }
}
