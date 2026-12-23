// The desktop bridge the Tauri shell injects as `globalThis.noteHarborDesktop`.
// Every method is optional: the browser build has no bridge at all, and the
// Callers probe `typeof bridge.method === "function"` before using one.

// The bridge lives on the global object in both browser and test builds.
declare var noteHarborDesktop: DesktopTypes.NoteHarborDesktop | undefined;

declare namespace DesktopTypes {
  interface TableStateRecord {
    readonly sortKey?: string;
    readonly sortDirection?: string;
    readonly visibleColumnKeys?: readonly string[];
    readonly [key: string]: unknown;
  }

  /** Mirrors ScrapeBrowserStatus in desktop-tauri/src-tauri/src/chrome.rs. */
  interface ScrapeBrowserStatus {
    readonly supported: boolean;
    readonly available: boolean;
    readonly launching: boolean;
    readonly error: string | undefined;
  }

  /** The legacy selection-only context menu payload the editor still sends. */
  interface NoteEditorTextMenuPayload {
    readonly hasSelection: boolean;
  }

  interface NoteHarborDesktop {
    readonly exportArchive?: (
      collectionIds: readonly number[] | null,
      showcaseIds?: readonly number[],
    ) => Promise<{
      filename: string;
      path?: string;
      omittedShowcases: readonly string[];
    } | null>;

    readonly getTableStates?: () => Promise<Record<string, TableStateRecord>>;
    readonly setTableState?: (
      key: string,
      state: TableStateRecord,
    ) => Promise<void>;
    readonly removeTableState?: (key: string) => Promise<void>;
    readonly clearCollectionTableStates?: () => Promise<void>;

    readonly getLastVisitedRoute?: () => Promise<string | undefined>;
    readonly setLastVisitedRoute?: (route: string | undefined) => Promise<void>;

    readonly getShowcasePhotoSize?: () => Promise<string | undefined>;
    readonly setShowcasePhotoSize?: (size: string | undefined) => Promise<void>;

    readonly getShowcaseCatalogLayout?: () => Promise<string | undefined>;
    readonly setShowcaseCatalogLayout?: (
      layout: string | undefined,
    ) => Promise<void>;

    readonly toggleMenuBar?: () => void;

    readonly getScrapeBrowserStatus?: () => Promise<ScrapeBrowserStatus>;
    readonly openScrapeBrowser?: () => Promise<ScrapeBrowserStatus>;
    readonly showNoteEditorTextMenu?: (
      payload: NoteEditorTextMenuPayload,
    ) => void;
  }
}
