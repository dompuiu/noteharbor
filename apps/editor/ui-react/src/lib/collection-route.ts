import type DomainTypes from "../types/domain";

interface CollectionRouteInput {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly collectionsError: string;
  readonly isNew: boolean;
  readonly loadingCollections: boolean;
}

// The id is invalid, or it names no row once the list has finished loading.
// A collection that is still loading, or whose list failed, is not missing.
const isCollectionRouteNotFound = function isCollectionRouteNotFound({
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

export default isCollectionRouteNotFound;
