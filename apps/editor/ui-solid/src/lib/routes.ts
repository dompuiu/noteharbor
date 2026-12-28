import textValue from "./text";

const CATALOG_ROUTES = {
    allNotes: "/catalog/all-notes",
    collection: function collection(id: number | string): string {
      return `/catalog/collections/${id}/view`;
    },
    collectionEdit: function collectionEdit(id: number | string): string {
      return `/catalog/collections/${id}/edit`;
    },
    collections: "/catalog/collections",
    importExport: "/catalog/import-export",
    noteEdit: function noteEdit(id: number | string): string {
      return `/catalog/notes/${id}/edit`;
    },
    noteSlideshow: function noteSlideshow(
      collectionId: number | string,
      noteId: number | string,
    ): string {
      return `/catalog/collections/${collectionId}/view#slideshow/${noteId}`;
    },
  },
  // The Showcases hub's routes. A showcase is one always-editable view: the
  // Canvas saves each add, rename, remove, and reorder as it happens. The old
  // `edit` segment survives only as a redirect for bookmarks.
  SHOWCASE_ROUTES = {
    showcase: function showcase(id: number | string): string {
      return `/portfolio/showcases/${id}/view`;
    },
    showcaseEdit: function showcaseEdit(id: number | string): string {
      return `/portfolio/showcases/${id}/edit`;
    },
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
  // Where an unknown route lands: the collections home resolves to the first
  // Collection or the empty-library prompt, so the catch-all and future default agree.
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
    return `#edit/${String(noteId)}`;
  },
  // The Note id in a `#edit/<noteId>` hash, or undefined for any other hash.
  parseNoteEditorHash = function parseNoteEditorHash(
    hash: unknown,
  ): number | undefined {
    const normalizedHash = textValue(hash ?? ""),
      [hashPath] = normalizedHash.replace(/^#/, "").split("?", 1),
      match = /^edit\/(?<noteId>\d+)$/.exec(hashPath),
      noteId = Number(match?.[1]);
    if (!Number.isSafeInteger(noteId) || noteId <= 0) {
      return undefined;
    }
    return noteId;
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
