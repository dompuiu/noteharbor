import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import collectionDeleteConfirmation from "./collection-actions";

interface ConfirmOptions {
  body?: string;
  cancelLabel?: string;
  confirmLabel?: string;
  title: string;
}

interface UseCollectionRenameOptions {
  collection: DomainTypes.Collection | undefined;
  collectionId: number | undefined;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  isNewCollection: boolean;
  onCancelNewCollection?: () => void;
  onDeleteCollection?: () => void | Promise<void>;
  onRenameCollection?: (name: string) => void | Promise<void>;
  onSaveNewCollection?: () => void | Promise<void>;
}

const useRenameFieldFocus = function useRenameFieldFocus(
    fieldRef: RefObject<HTMLInputElement | null>,
    isActive: boolean,
  ) {
    useEffect(() => {
      if (!isActive) {
        return;
      }

      const field = fieldRef.current;

      if (!field) {
        return;
      }

      field.focus();
      field.select();
    }, [isActive, fieldRef]);
  },
  useRestoreTitleFocus = function useRestoreTitleFocus(
    wasRenamingCollectionRef: RefObject<boolean>,
    isRenamingCollection: boolean,
    collectionTitleButtonRef: RefObject<HTMLButtonElement | null>,
  ) {
    useEffect(() => {
      // Closing the field hands focus back to the title: saving, cancelling and a
      // Dismissed confirm all unmount the control that had focus.
      if (wasRenamingCollectionRef.current && !isRenamingCollection) {
        collectionTitleButtonRef.current?.focus();
      }

      wasRenamingCollectionRef.current = isRenamingCollection;
    }, [
      collectionTitleButtonRef,
      isRenamingCollection,
      wasRenamingCollectionRef,
    ]);
  },
  useCollectionSwitchReset = function useCollectionSwitchReset(
    collectionId: number | undefined,
    resetCollectionForm: () => void,
  ) {
    // A collection switch abandons an open rename: its draft belongs to the
    // Collection that was on screen.
    const [renderedCollectionId, setRenderedCollectionId] =
      useState(collectionId);
    if (renderedCollectionId === collectionId) {
      return;
    }

    setRenderedCollectionId(collectionId);
    resetCollectionForm();
  },
  // The heading's own state: the inline rename draft, the new-collection form
  // And their focus hand-offs. The screen under it only renders what this
  // Returns.
  useCollectionRename = function useCollectionRename({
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

    // Inline rename lands the cursor in the title field, selected, so the name
    // Can be retyped at once. `e` from the table opens this same state.
    useRenameFieldFocus(collectionNameFieldRef, showingNewCollectionForm);
    useRenameFieldFocus(collectionRenameFieldRef, renamingCollection);
    useRestoreTitleFocus(
      wasRenamingCollectionRef,
      renamingCollection,
      collectionTitleButtonRef,
    );
    useCollectionSwitchReset(collectionId, () => {
      setRenamingCollection(false);
      setCollectionRenameDraft("");
      setCollectionActionError("");
    });

    {
      const handleNewCollectionSubmit = function handleNewCollectionSubmit(
          event: FormEvent<HTMLFormElement>,
        ) {
          event.preventDefault();
          void onSaveNewCollection?.();
        },
        handleNewCollectionNameKeyDown =
          function handleNewCollectionNameKeyDown(
            event: ReactKeyboardEvent<HTMLInputElement>,
          ) {
            if (event.key !== "Escape") {
              return;
            }

            event.preventDefault();
            event.stopPropagation();
            onCancelNewCollection?.();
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
        commitCollectionRename = async function commitCollectionRename(
          renameCollection: (name: string) => void | Promise<void>,
          trimmed: string,
        ) {
          setSavingCollectionRename(true);
          setCollectionActionError("");

          try {
            await renameCollection(trimmed);
            setRenamingCollection(false);
            setCollectionRenameDraft("");
          } catch (error) {
            setCollectionActionError(
              (error as ApiTypes.ApiError).message ||
                "Could not rename the collection.",
            );
          }
          setSavingCollectionRename(false);
        },
        submitTrimmedRename = async function submitTrimmedRename(
          renameCollection: (name: string) => void | Promise<void>,
          trimmed: string,
          collectionName: string,
        ) {
          if (!trimmed) {
            setCollectionActionError("A collection name is required.");
            return;
          }

          if (trimmed === collectionName) {
            cancelCollectionRename();
            return;
          }

          await commitCollectionRename(renameCollection, trimmed);
        },
        submitCollectionRename = async function submitCollectionRename(
          event: FormEvent<HTMLFormElement>,
        ) {
          event.preventDefault();

          if (!collection || !onRenameCollection || savingCollectionRename) {
            return;
          }

          const trimmed = collectionRenameDraft.trim();
          await submitTrimmedRename(
            onRenameCollection,
            trimmed,
            collection.name,
          );
        },
        handleCollectionRenameKeyDown = function handleCollectionRenameKeyDown(
          event: ReactKeyboardEvent<HTMLInputElement>,
        ) {
          if (event.key !== "Escape") {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          cancelCollectionRename();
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
                (error as ApiTypes.ApiError).message ||
                  "Could not delete the collection.",
              );
            }
          };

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
    }
  };

export default useCollectionRename;
