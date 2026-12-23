import textValue from "./text";

const CATALOG_ROUTES = {
    allNotes: "/catalog/all-notes",
    collection: (id: number | string): string =>
      `/catalog/collections/${id}/view`,
    collectionEdit: (id: number | string): string =>
      `/catalog/collections/${id}/edit`,
    collections: "/catalog/collections",
    importExport: "/catalog/import-export",
    noteEdit: (id: number | string): string => `/catalog/notes/${id}/edit`,
    noteSlideshow: (
      collectionId: number | string,
      noteId: number | string,
    ): string =>
      `/catalog/collections/${collectionId}/view#slideshow/${noteId}`,
  },
  // The Showcases hub's routes. A showcase is one always-editable view: the
  // Canvas saves each add, rename, remove, and reorder as it happens. The old
  // `edit` segment survives only as a redirect for bookmarks.
  SHOWCASE_ROUTES = {
    showcase: (id: number | string): string =>
      `/portfolio/showcases/${id}/view`,
    showcaseEdit: (id: number | string): string =>
      `/portfolio/showcases/${id}/edit`,
    showcases: "/portfolio/showcases",
  },
  // The retired `new` draft id. `+ New showcase` now posts immediately and opens
  // The real id; this constant only redirects old `/new/edit` bookmarks.
  NEW_SHOWCASE_ID = "new",
  // A not-yet-saved collection lives at this id. `+ New collection` opens
  // `/catalog/collections/new/edit` with a sidebar draft row; Save POSTs the
  // Collection and navigates to its real id, while Cancel (or leaving the route)
  // Discards the draft without touching the server.
  NEW_COLLECTION_ID = "new",
  // Where an unknown route lands. This is the collections home: it resolves to
  // The first collection view (or the empty-library prompt when there are no
  // Collections), so the catch-all and any future default agree.
  DEFAULT_DESTINATION = CATALOG_ROUTES.collections,
  // View-mode drill is URL-synced through a single query parameter: the current
  // Node is `?node=<id>` and the root has no parameter. An undefined id clears it.
  showcaseNodeSearch = function showcaseNodeSearch(
    nodeId: number | string | undefined,
  ): string {
    if (nodeId === undefined) {
      return "";
    }
    return `?node=${nodeId}`;
  },
  // The Note editor opens over the screen it was launched from, named in the
  // Hash so a reload comes back into it: `#edit/<noteId>`. The Table screen and
  // The Showcase canvas share the shape.
  noteEditorHash = function noteEditorHash(noteId: number | string): string {
    return `#edit/${noteId}`;
  },
  // The Note id in a `#edit/<noteId>` hash, or undefined for any other hash.
  parseNoteEditorHash = function parseNoteEditorHash(
    hash: unknown,
  ): number | undefined {
    const [path] = textValue(hash ?? "")
        .replace(/^#/, "")
        .split("?", 1),
      match = /^edit\/(?<noteId>\d+)$/.exec(path);
    let noteId = 0;
    if (match) {
      noteId = Number(match[1]);
    }

    if (Number.isSafeInteger(noteId) && noteId > 0) {
      return noteId;
    }
    return undefined;
  },
  routesModule = {
    CATALOG_ROUTES,
    DEFAULT_DESTINATION,
    NEW_COLLECTION_ID,
    NEW_SHOWCASE_ID,
    SHOWCASE_ROUTES,
    noteEditorHash,
    parseNoteEditorHash,
    showcaseNodeSearch,
  };

export default routesModule;
