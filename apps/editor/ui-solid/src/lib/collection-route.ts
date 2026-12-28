import type DomainTypes from "../types/domain";

interface CollectionRouteState {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly collectionsError: string;
  readonly isNew: boolean;
  readonly loadingCollections: boolean;
}

const isCollectionRouteMissing = function isCollectionRouteMissing(
  state: Readonly<CollectionRouteState>,
): boolean {
  if (state.isNew) {
    return false;
  }
  if (!Number.isInteger(state.collectionId) || state.collectionId <= 0) {
    return true;
  }
  return (
    state.collection === undefined &&
    !state.loadingCollections &&
    state.collectionsError.length === 0
  );
};

export default isCollectionRouteMissing;
