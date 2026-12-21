import type DomainTypes from "../types/domain";

// A library with no collections is empty, not broken: only a load that
// Succeeded and returned none counts. A failed load is an error, reported
// Separately. Shared so the shell and the banknote table can't disagree about
// Which state they are in.
const isEmptyLibrary = function isEmptyLibrary({
  collections,
  collectionsError,
  loadingCollections,
}: {
  collections: DomainTypes.Collection[];
  collectionsError: unknown;
  loadingCollections: boolean;
}): boolean {
  return !loadingCollections && !collectionsError && collections.length === 0;
};

export default isEmptyLibrary;
