import type { Collection } from "../types/domain";

interface CollectionRouteInput {
  collection: Collection | undefined;
  collectionId: number;
  collectionsError: string;
  isNew: boolean;
  loadingCollections: boolean;
}

// The id is invalid, or it names no row once the list has finished loading.
// A collection that is still loading, or whose list failed, is not missing.
const collectionRouteNotFound = function collectionRouteNotFound({
  collection,
  collectionId,
  collectionsError,
  isNew,
  loadingCollections,
}: CollectionRouteInput): boolean {
  if (isNew) {
    return false;
  }

  if (!Number.isInteger(collectionId) || collectionId <= 0) {
    return true;
  }

  return !collection && !loadingCollections && !collectionsError;
};

export default collectionRouteNotFound;
