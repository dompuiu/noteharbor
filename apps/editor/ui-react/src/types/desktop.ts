// The desktop bridge the Tauri shell injects as `globalThis.noteHarborDesktop`.
// Every method is optional: the browser build has no bridge at all, and the
// Callers probe `typeof bridge.method === "function"` before using one.

declare namespace DesktopTypes {
  interface TableStateRecord {
    sortKey?: string;
    sortDirection?: string;
    visibleColumnKeys?: string[];
    [key: string]: unknown;
  }

  /** Mirrors ScrapeBrowserStatus in desktop-tauri/src-tauri/src/chrome.rs. */
  interface ScrapeBrowserStatus {
    supported: boolean;
    available: boolean;
    launching: boolean;
    error: string | undefined;
  }

  /** The legacy selection-only context menu payload the editor still sends. */
  interface NoteEditorTextMenuPayload {
    hasSelection: boolean;
  }

  interface NoteHarborDesktop {
    exportArchive?(
      collectionIds: number[] | null,
      showcaseIds?: number[],
    ): Promise<{
      filename: string;
      path?: string;
      omittedShowcases: string[];
    } | null>;

    getTableStates?(): Promise<Record<string, TableStateRecord>>;
    setTableState?(key: string, state: TableStateRecord): Promise<void>;
    removeTableState?(key: string): Promise<void>;
    clearCollectionTableStates?(): Promise<void>;

    getLastVisitedRoute?(): Promise<string | undefined>;
    setLastVisitedRoute?(route: string | undefined): Promise<void>;

    getShowcasePhotoSize?(): Promise<string | undefined>;
    setShowcasePhotoSize?(size: string | undefined): Promise<void>;

    getShowcaseCatalogLayout?(): Promise<string | undefined>;
    setShowcaseCatalogLayout?(layout: string | undefined): Promise<void>;

    toggleMenuBar?(): void;

    getScrapeBrowserStatus?(): Promise<ScrapeBrowserStatus>;
    openScrapeBrowser?(): Promise<ScrapeBrowserStatus>;
    showNoteEditorTextMenu?(payload: NoteEditorTextMenuPayload): void;
  }
}

declare global {
  // The bridge lives on the global object in both browser and test builds.
  var noteHarborDesktop: DesktopTypes.NoteHarborDesktop | undefined;
}

export default DesktopTypes;
