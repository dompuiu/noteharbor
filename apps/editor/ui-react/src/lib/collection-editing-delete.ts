import type { CollectionsContextValue } from "./collections";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import collectionDeleteConfirmation from "./collection-actions";
import collectionEditingActionsModule from "./collection-editing-actions";
import errorsModule from "./errors";
import type { useNavigate } from "react-router-dom";

interface ConfirmCollectionDeleteOptions {
  readonly collection: DomainTypes.Collection;
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly deleteCollection: CollectionsContextValue["deleteCollection"];
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly setDeleting: (isDeleting: boolean) => void;
  readonly setNameError: (message: string) => void;
}

const { collectionLandingRoute } = collectionEditingActionsModule,
  { errorMessage } = errorsModule,
  doesConfirmCollectionDeletion = async function doesConfirmCollectionDeletion(
    collection: Readonly<DomainTypes.Collection>,
    doesConfirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>,
  ): Promise<boolean> {
    return doesConfirm(collectionDeleteConfirmation(collection.name));
  },
  deleteConfirmedCollection = async function deleteConfirmedCollection(
    collection: Readonly<DomainTypes.Collection>,
    deleteCollection: CollectionsContextValue["deleteCollection"],
    navigate: ReturnType<typeof useNavigate>,
  ): Promise<void> {
    const { nextCollectionId } = await deleteCollection(collection.id);

    void navigate(collectionLandingRoute(nextCollectionId));
  },
  confirmAndDeleteCollection = async function confirmAndDeleteCollection({
    collection,
    confirm,
    deleteCollection,
    navigate,
    setDeleting,
    setNameError,
  }: ConfirmCollectionDeleteOptions): Promise<void> {
    if (!(await doesConfirmCollectionDeletion(collection, confirm))) {
      return;
    }

    setDeleting(true);
    try {
      await deleteConfirmedCollection(collection, deleteCollection, navigate);
    } catch (error: unknown) {
      setNameError(errorMessage(error));
      setDeleting(false);
    }
  };

export default confirmAndDeleteCollection;
