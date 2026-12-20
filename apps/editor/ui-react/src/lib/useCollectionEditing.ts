import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { CATALOG_ROUTES, DEFAULT_DESTINATION } from "./routes";
import { collectionDeleteConfirmation } from "./collectionActions";
import { errorMessage } from "./errors";
import { COLLECTION_DRAFT_DISCARDED } from "./draftMessages";
import type { Collection } from "../types/domain";
import type { ConfirmationOptions, ToastHandle } from "../types/ui";
import type { CollectionsContextValue } from "./collections";
import { chooseLazy } from "./chooseLazy";

interface UseCollectionEditingOptions {
  beginPendingCollection: () => void;
  collection: Collection | undefined;
  collectionId: number;
  collections: Collection[];
  confirm: (options: ConfirmationOptions) => Promise<boolean>;
  confirmOpen: boolean;
  createCollection: CollectionsContextValue["createCollection"];
  deleteCollection: CollectionsContextValue["deleteCollection"];
  discardPendingCollection: () => boolean;
  editMode: boolean;
  isNew: boolean;
  loadingCollections: boolean;
  pendingCollection: { name: string } | undefined;
  renameCollection: CollectionsContextValue["renameCollection"];
  toastHost: RefObject<ToastHandle | null> | undefined;
  updatePendingCollectionName: (name: string) => void;
}

// Everything the collection screen does to one collection: the name draft
// And its field, Save, Cancel, Delete, and the two rename/delete paths the
// Notes table's own header drives in view mode. The screen keeps only the
// Routing between its three shapes (draft, view, edit).
export const useCollectionEditing = function useCollectionEditing({
  beginPendingCollection,
  collection,
  collectionId,
  collections,
  confirm,
  confirmOpen,
  createCollection,
  deleteCollection,
  discardPendingCollection,
  editMode,
  isNew,
  loadingCollections,
  pendingCollection,
  renameCollection,
  toastHost,
  updatePendingCollectionName,
}: UseCollectionEditingOptions) {
  const navigate = useNavigate(),
    nameFieldRef = useRef<HTMLInputElement>(null),
    nameSource = chooseLazy(
      isNew,
      () => pendingCollection,
      () => collection,
    ),
    currentName = nameSource?.name ?? "Collection",
    [nameDraft, setNameDraft] = useState(currentName),
    [nameError, setNameError] = useState(""),
    [saveError, setSaveError] = useState(""),
    [saving, setSaving] = useState(false),
    [deleting, setDeleting] = useState(false);

  // Entering edit mode lands the cursor in the title field (focused and
  // Selected) so the name can be retyped at once. The `e` shortcut from view
  // Relies on this; Esc in the field leaves edit mode again. A not-yet-saved
  // Collection renders its own field, so a missing ref is simply a no-op here.
  useEffect(() => {
    if (!editMode) {
      return;
    }

    const field = nameFieldRef.current;

    if (field) {
      field.focus();
      field.select();
    }
  }, [editMode, isNew, collectionId]);

  // The heading and the sidebar both read the provider's row, so a rename is
  // Reflected everywhere from one applied server row. Keep the local draft in
  // Step with it, but never clobber text the user is typing.
  useEffect(() => {
    if (document.activeElement === nameFieldRef.current) {
      return;
    }

    setNameDraft(currentName);
  }, [currentName]);

  // A direct load of the draft URL (reload, share) has no provider draft yet;
  // Stage one so the sidebar row and the canvas agree. Entry only: after a
  // Save clears the draft, the rail already shows the real row, and staging a
  // Fresh draft in the gap before the view route lands would be a ghost.
  useEffect(() => {
    if (isNew) {
      beginPendingCollection();
    }
  }, [beginPendingCollection, isNew]);

  let clearErrors = function clearErrors() {
      setNameError("");
      setSaveError("");
    },
    changeName = function changeName(value: string) {
      setNameDraft(value);
      clearErrors();
    },
    // The draft route's name is the provider's too, so the sidebar row follows
    // Every keystroke.
    changeNewCollectionName = function changeNewCollectionName(value: string) {
      changeName(value);
      updatePendingCollectionName(value);
    },
    // In edit mode the name field is part of the draft: blur/Enter only validate
    // Locally, and Save persists the rename.
    commitName = function commitName() {
      if (!collection && !isNew) {
        return;
      }

      const trimmed = nameDraft.trim();

      if (!trimmed) {
        setNameError("A collection name is required.");
        return;
      }

      if (trimmed === currentName) {
        setNameDraft(currentName);
        setNameError("");
        return;
      }

      setNameDraft(trimmed);
      setNameError("");
    },
    handleCancel = function handleCancel() {
      if (saving) {
        return;
      }

      // A draft collection has no view to return to: discard it and land on the
      // Last collection in the list (or home when the list is empty) so the
      // Sidebar row disappears with it.
      if (isNew) {
        if (discardPendingCollection()) {
          toastHost?.current?.show(COLLECTION_DRAFT_DISCARDED, "info");
        }

        const lastCollection = collections.at(-1) ?? undefined;

        let value;
        if (lastCollection) {
          value = CATALOG_ROUTES.collection(lastCollection.id);
        } else {
          value = DEFAULT_DESTINATION;
        }
        void navigate(value);
        return;
      }

      void navigate(CATALOG_ROUTES.collection(collectionId));
    },
    handleNameKeyDown = function handleNameKeyDown(
      event: ReactKeyboardEvent<HTMLInputElement>,
    ) {
      if (event.key === "Enter") {
        event.preventDefault();
        commitName();
        event.currentTarget.blur();
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        // Escape leaves edit mode entirely, exactly like Cancel: the draft is
        // Discarded and the view returns.
        handleCancel();
      }
    };

  {
    let nameDirty,
      dirty,
      value2,
      handleSave,
      requireCollection,
      landAfterDelete,
      handleInlineRename,
      handleInlineDelete,
      handleDelete;
    if (editMode && !isNew && collection) {
      nameDirty =
        nameDraft.trim() !== "" && nameDraft.trim() !== collection.name;
    } else {
      nameDirty = false;
    }

    // A draft collection is itself unsaved, so Save stays enabled whenever the
    // Name is non-empty — even with nothing else changed.

    if (isNew) {
      value2 = nameDraft.trim() !== "";
    } else {
      value2 = nameDirty;
    }
    dirty = editMode && value2;

    handleSave = async function handleSave() {
      if (
        (!editMode && !isNew) ||
        saving ||
        loadingCollections ||
        confirmOpen
      ) {
        return;
      }

      const trimmedName = nameDraft.trim();

      if (!trimmedName) {
        setNameError("A collection name is required.");
        return;
      }

      setSaving(true);
      setSaveError("");
      setNameError("");

      try {
        if (isNew) {
          // Deferred creation: the POST happens here, not on `+ New collection`.
          // An untouched "Collection" name omits the name so the server picks a
          // Unique default instead of hitting the duplicate-name error.
          let created, createdId, value;

          if (trimmedName.toLowerCase() === "collection") {
            value = undefined;
          } else {
            value = trimmedName;
          }
          created = await createCollection(value);
          createdId = created.id as number | undefined;

          if (createdId == undefined) {
            setSaveError("Could not save the collection.");
            setSaving(false);
            return;
          }

          // `createCollection` clears the pending draft; land on the real view.
          void navigate(CATALOG_ROUTES.collection(created.id));
          setSaving(false);
          return;
        }

        if (collection && trimmedName !== collection.name) {
          await renameCollection(collection.id, trimmedName);
        }

        void navigate(CATALOG_ROUTES.collection(collectionId));
      } catch (error: unknown) {
        setSaveError(errorMessage(error) || "Could not save the collection.");
      }
      setSaving(false);
    };
    requireCollection = function requireCollection(): Collection {
      if (!collection) {
        throw new Error("That collection no longer exists.");
      }

      return collection;
    };
    landAfterDelete = function landAfterDelete(
      nextCollectionId: number | undefined,
    ): void {
      let value;
      if (nextCollectionId != undefined) {
        value = CATALOG_ROUTES.collection(nextCollectionId);
      } else {
        value = DEFAULT_DESTINATION;
      }
      void navigate(value);
    };
    handleInlineRename = async function handleInlineRename(name: string) {
      await renameCollection(requireCollection().id, name);
    };
    handleInlineDelete = async function handleInlineDelete() {
      const { nextCollectionId } = await deleteCollection(
        requireCollection().id,
      );

      landAfterDelete(nextCollectionId);
    };
    handleDelete = async function handleDelete() {
      if (!collection || deleting) {
        return;
      }

      const confirmed = await confirm(
        collectionDeleteConfirmation(collection.name),
      );

      if (!confirmed) {
        return;
      }

      setDeleting(true);

      try {
        const { nextCollectionId } = await deleteCollection(collection.id);

        landAfterDelete(nextCollectionId);
      } catch (error: unknown) {
        setNameError(errorMessage(error));
        setDeleting(false);
      }
    };

    return {
      changeName,
      changeNewCollectionName,
      commitName,
      deleting,
      dirty,
      handleCancel,
      handleDelete,
      handleInlineDelete,
      handleInlineRename,
      handleNameKeyDown,
      handleSave,
      nameDraft,
      nameError,
      nameFieldRef,
      saveError,
      saving,
    };
  }
};
