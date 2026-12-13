// The desktop bridge the Tauri shell injects as `window.noteHarborDesktop`.
// Every method is optional: the browser build has no bridge at all, and the
// callers probe `typeof bridge.method === "function"` before using one.

export interface TableStateRecord {
  sortKey?: string | null;
  sortDirection?: string;
  visibleColumnKeys?: string[];
  [key: string]: unknown;
}

/** Mirrors ScrapeBrowserStatus in desktop-tauri/src-tauri/src/chrome.rs. */
export interface ScrapeBrowserStatus {
  supported: boolean;
  available: boolean;
  launching: boolean;
  error: string | null;
}

/** The legacy selection-only context menu payload the editor still sends. */
export interface NoteEditorTextMenuPayload {
  hasSelection: boolean;
}

export interface NoteHarborDesktop {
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

  getLastVisitedRoute?(): Promise<string | null>;
  setLastVisitedRoute?(route: string | null): Promise<void>;

  getShowcasePhotoSize?(): Promise<string | null>;
  setShowcasePhotoSize?(size: string | null): Promise<void>;

  getShowcaseCatalogLayout?(): Promise<string | null>;
  setShowcaseCatalogLayout?(layout: string | null): Promise<void>;

  toggleMenuBar?(): void;

  getScrapeBrowserStatus?(): Promise<ScrapeBrowserStatus>;
  openScrapeBrowser?(): Promise<ScrapeBrowserStatus>;
  showNoteEditorTextMenu?(payload: NoteEditorTextMenuPayload): void;
}

declare global {
  interface Window {
    noteHarborDesktop?: NoteHarborDesktop;
  }
}

export {};
