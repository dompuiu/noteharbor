import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { collectionDeleteConfirmation } from "./collectionActions";
import type { Collection } from "../types/domain";
import type { ApiError } from "../types/api";

interface ConfirmOptions {
  body?: string;
  cancelLabel?: string;
  confirmLabel?: string;
  title: string;
}

interface UseCollectionRenameOptions {
  collection: Collection | null;
  collectionId: number | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  isNewCollection: boolean;
  onCancelNewCollection?: (() => void) | null;
  onDeleteCollection?: (() => void | Promise<void>) | null;
  onRenameCollection?: ((name: string) => void | Promise<void>) | null;
  onSaveNewCollection?: (() => void | Promise<void>) | null;
}

// The heading's own state: the inline rename draft, the new-collection form
// And their focus hand-offs. The screen under it only renders what this
// Returns.
export const useCollectionRename = function useCollectionRename({
  collection,
  collectionId,
  confirm,
  isNewCollection,
  onCancelNewCollection,
  onDeleteCollection,
  onRenameCollection,
  onSaveNewCollection,
}: UseCollectionRenameOptions) {
  const collectionNameFieldRef = useRef<HTMLInputElement | null>(null),
    // Inline collection rename in the view header. Edit mode keeps its own
    // Draft and form props; this state is only ever used from the view route.
    [renamingCollection, setRenamingCollection] = useState(false),
    [collectionRenameDraft, setCollectionRenameDraft] = useState(""),
    [collectionActionError, setCollectionActionError] = useState(""),
    [savingCollectionRename, setSavingCollectionRename] = useState(false),
    collectionRenameFieldRef = useRef<HTMLInputElement | null>(null),
    collectionTitleButtonRef = useRef<HTMLButtonElement | null>(null),
    collectionRenameErrorId = useId(),
    wasRenamingCollectionRef = useRef<boolean>(false),
    // A not-yet-saved collection has no view to rename: its header is the
    // Draft form from the start, focused so the name can be typed at once.
    showingNewCollectionForm = isNewCollection;
  useEffect(() => {
    if (!showingNewCollectionForm) {
      return;
    }

    const field = collectionNameFieldRef.current;

    if (field) {
      field.focus();
      field.select();
    }
  }, [showingNewCollectionForm]);

  let handleNewCollectionSubmit = function handleNewCollectionSubmit(
      event: FormEvent<HTMLFormElement>,
    ) {
      event.preventDefault();
      void onSaveNewCollection?.();
    },
    handleNewCollectionNameKeyDown = function handleNewCollectionNameKeyDown(
      event: ReactKeyboardEvent<HTMLInputElement>,
    ) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCancelNewCollection?.();
      }
    },
    startCollectionRename = function startCollectionRename() {
      if (!collection || !onRenameCollection) {
        return;
      }

      setRenamingCollection(true);
      setCollectionRenameDraft(collection.name);
      setCollectionActionError("");
    },
    cancelCollectionRename = function cancelCollectionRename() {
      if (savingCollectionRename) {
        return;
      }

      setRenamingCollection(false);
      setCollectionRenameDraft("");
      setCollectionActionError("");
    },
    submitCollectionRename = async function submitCollectionRename(
      event: FormEvent<HTMLFormElement>,
    ) {
      event.preventDefault();

      if (!collection || !onRenameCollection || savingCollectionRename) {
        return;
      }

      const trimmed = collectionRenameDraft.trim();

      if (!trimmed) {
        setCollectionActionError("A collection name is required.");
        return;
      }

      if (trimmed === collection.name) {
        cancelCollectionRename();
        return;
      }

      setSavingCollectionRename(true);
      setCollectionActionError("");

      try {
        await onRenameCollection(trimmed);
        setRenamingCollection(false);
        setCollectionRenameDraft("");
      } catch (error) {
        setCollectionActionError(
          (error as ApiError).message || "Could not rename the collection.",
        );
      }
      setSavingCollectionRename(false);
    },
    handleCollectionRenameKeyDown = function handleCollectionRenameKeyDown(
      event: ReactKeyboardEvent<HTMLInputElement>,
    ) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancelCollectionRename();
      }
    },
    handleDeleteCollectionAction =
      async function handleDeleteCollectionAction() {
        if (!collection || !onDeleteCollection) {
          return;
        }

        setCollectionActionError("");

        const confirmed = await confirm(
          collectionDeleteConfirmation(collection.name),
        );

        if (!confirmed) {
          collectionTitleButtonRef.current?.focus();
          return;
        }

        try {
          await onDeleteCollection();
        } catch (error) {
          setCollectionActionError(
            (error as ApiError).message || "Could not delete the collection.",
          );
        }
      };

  // Inline rename lands the cursor in the title field, selected, so the name
  // Can be retyped at once. `e` from the table opens this same state.
  useEffect(() => {
    if (!renamingCollection) {
      return;
    }

    const field = collectionRenameFieldRef.current;

    if (field) {
      field.focus();
      field.select();
    }
  }, [renamingCollection]);

  // Closing the field hands focus back to the title: saving, cancelling and a
  // Dismissed confirm all unmount the control that had focus.
  useEffect(() => {
    if (wasRenamingCollectionRef.current && !renamingCollection) {
      collectionTitleButtonRef.current?.focus();
    }

    wasRenamingCollectionRef.current = renamingCollection;
  }, [renamingCollection]);

  // A collection switch abandons an open rename: its draft belongs to the
  // Collection that was on screen.
  {
    const [renderedCollectionId, setRenderedCollectionId] =
      useState(collectionId);
    if (renderedCollectionId !== collectionId) {
      setRenderedCollectionId(collectionId);
      setRenamingCollection(false);
      setCollectionRenameDraft("");
      setCollectionActionError("");
    }
  }

  return {
    cancelCollectionRename,
    collectionActionError,
    collectionNameFieldRef,
    collectionRenameDraft,
    collectionRenameErrorId,
    collectionRenameFieldRef,
    collectionTitleButtonRef,
    handleCollectionRenameKeyDown,
    handleDeleteCollectionAction,
    handleNewCollectionNameKeyDown,
    handleNewCollectionSubmit,
    renamingCollection,
    savingCollectionRename,
    setCollectionActionError,
    setCollectionRenameDraft,
    showingNewCollectionForm,
    startCollectionRename,
    submitCollectionRename,
  };
};
