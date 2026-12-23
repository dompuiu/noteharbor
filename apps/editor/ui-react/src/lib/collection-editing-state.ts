import { useEffect, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
import { useNavigate } from "react-router-dom";

interface CollectionEditingStateOptions {
  readonly beginPendingCollection: () => void;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly editMode: boolean;
  readonly isNew: boolean;
  readonly pendingCollection: { readonly name: string } | undefined;
}

interface CollectionEditingState {
  readonly currentName: string;
  readonly deleting: boolean;
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly saveError: string;
  readonly saving: boolean;
  readonly setDeleting: (isDeleting: boolean) => void;
  readonly setNameDraft: (name: string) => void;
  readonly setNameError: (message: string) => void;
  readonly setSaveError: (message: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
}

const useCollectionEditingState = function useCollectionEditingState({
    beginPendingCollection,
    collection,
    collectionId,
    editMode,
    isNew,
    pendingCollection,
  }: CollectionEditingStateOptions): CollectionEditingState {
    const navigate = useNavigate(),
      nameFieldReference = useRef<HTMLInputElement>(null),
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

      const field = nameFieldReference.current;

      if (!field) {
        return;
      }

      field.focus();
      field.select();
    }, [editMode, isNew, collectionId]);

    // The heading and the sidebar both read the provider's row, so a rename is
    // Reflected everywhere from one applied server row. Keep the local draft in
    // Step with it, but never clobber text the user is typing.
    useEffect(() => {
      if (document.activeElement === nameFieldReference.current) {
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

    return {
      currentName,
      deleting,
      nameDraft,
      nameError,
      nameFieldRef: nameFieldReference,
      navigate,
      saveError,
      saving,
      setDeleting,
      setNameDraft,
      setNameError,
      setSaveError,
      setSaving,
    };
  },
  collectionEditingStateModule = {
    useCollectionEditingState,
  };

export default collectionEditingStateModule;
