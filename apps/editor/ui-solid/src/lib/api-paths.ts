// A projected list asks for just the fields a screen paints. The server builds
// Its SELECT from this list, so an omitted field is never read or transferred.
const buildFieldsQuery = function buildFieldsQuery(
    fields?: readonly string[],
  ): string {
    const names = (fields ?? []).filter(Boolean);

    // Field names are a fixed `[a-z_]` set, so a plain comma list needs no
    // Encoding and matches the server's `fields=a,b` parsing exactly.
    if (names.length > 0) {
      return `?fields=${names.join(",")}`;
    }
    return "";
  },
  collectionNotesPath = function collectionNotesPath(
    collectionId?: number,
  ): string {
    if (Number.isInteger(collectionId)) {
      return `/api/collections/${collectionId}/notes`;
    }
    return "/api/notes";
  },
  collectionTagsPath = function collectionTagsPath(
    collectionId?: number,
  ): string {
    if (Number.isInteger(collectionId)) {
      return `/api/collections/${collectionId}/tags`;
    }
    return "/api/tags";
  },
  apiPathsModule = {
    fieldsQuery: buildFieldsQuery,
    notesBasePath: collectionNotesPath,
    tagsBasePath: collectionTagsPath,
  };

export default apiPathsModule;
