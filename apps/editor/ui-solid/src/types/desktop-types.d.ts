// The desktop bridge the Tauri shell injects as `globalThis.noteHarborDesktop`.
// Every method is optional: the browser build has no bridge at all, and the
// Callers probe `typeof bridge.method === "function"` before using one.

// The bridge lives on the global object in both browser and test builds.
declare var noteHarborDesktop: DesktopTypes.NoteHarborDesktop | undefined;

declare namespace DesktopTypes {
  interface TableStateRecord {
    readonly [key: string]: unknown;
    readonly sortDirection?: string;
    readonly sortKey?: string;
    readonly visibleColumnKeys?: readonly string[];
  }

  /** Mirrors ScrapeBrowserStatus in desktop-tauri/src-tauri/src/chrome.rs. */
  interface ScrapeBrowserStatus {
    readonly available: boolean;
    readonly error: string | undefined;
    readonly launching: boolean;
    readonly supported: boolean;
  }

  /** The legacy selection-only context menu payload the editor still sends. */
  interface NoteEditorTextMenuPayload {
    readonly hasSelection: boolean;
  }

  interface NoteHarborDesktop {
    readonly clearCollectionTableStates?: () => Promise<void>;

    readonly exportArchive?: (
      collectionIds: readonly number[] | null,
      showcaseIds?: readonly number[],
    ) => Promise<{
      filename: string;
      omittedShowcases: readonly string[];
      path?: string;
    } | null>;

    readonly getLastVisitedRoute?: () => Promise<string | undefined>;
    readonly getScrapeBrowserStatus?: () => Promise<ScrapeBrowserStatus>;
    readonly getShowcaseCatalogLayout?: () => Promise<string | undefined>;
    readonly getShowcasePhotoSize?: () => Promise<string | undefined>;
    readonly getTableStates?: () => Promise<Record<string, TableStateRecord>>;
    readonly openScrapeBrowser?: () => Promise<ScrapeBrowserStatus>;
    readonly removeTableState?: (key: string) => Promise<void>;

    readonly setLastVisitedRoute?: (route: string | undefined) => Promise<void>;
    readonly setShowcaseCatalogLayout?: (
      layout: string | undefined,
    ) => Promise<void>;
    readonly setShowcasePhotoSize?: (size: string | undefined) => Promise<void>;
    readonly setTableState?: (
      key: string,
      state: TableStateRecord,
    ) => Promise<void>;
    readonly showNoteEditorTextMenu?: (
      payload: NoteEditorTextMenuPayload,
    ) => void;

    readonly toggleMenuBar?: () => void;
  }
}
