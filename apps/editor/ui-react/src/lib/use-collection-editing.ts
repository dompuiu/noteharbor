import type CollectionEditingTypes from "./use-collection-editing-types";
import collectionEditingHelpersModule from "./use-collection-editing-helpers";

type UseCollectionEditingOptions =
  CollectionEditingTypes["CollectionEditingOptions"];
type CollectionEditingController =
  CollectionEditingTypes["CollectionEditingController"];

const { useCollectionEditingController } = collectionEditingHelpersModule,
  useCollectionEditing = function useCollectionEditing(
    options: UseCollectionEditingOptions,
  ): CollectionEditingController {
    return useCollectionEditingController(options);
  };

export default useCollectionEditing;
