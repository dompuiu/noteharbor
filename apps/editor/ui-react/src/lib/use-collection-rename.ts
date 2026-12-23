import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import collectionDeleteConfirmation from "./collection-actions";
import errorsModule from "./errors";

interface ConfirmOptions {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface UseCollectionRenameOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number | undefined;
  readonly confirm: (options: ConfirmOptions) => Promise<boolean>;
  readonly isNewCollection: boolean;
  readonly onCancelNewCollection?: () => void;
  readonly onDeleteCollection?: () => void | Promise<void>;
  readonly onRenameCollection?: (name: string) => void | Promise<void>;
  readonly onSaveNewCollection?: () => void | Promise<void>;
}

const useRenameFieldFocus = function useRenameFieldFocus(
    fieldReference: LockedReferenceObject<LockedHTMLInputElement | null>,
    isActive: boolean,
  ): void {
    useEffect(() => {
      if (!isActive) {
        return;
      }

      const field = fieldReference.current;

      if (!field) {
        return;
      }

      field.focus();
      field.select();
    }, [isActive, fieldReference]);
  },
  useCollectionSwitchReset = function useCollectionSwitchReset(
    collectionId: number | undefined,
    resetCollectionForm: () => void,
  ): void {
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
  { errorDetail } = errorsModule,
  useCollectionRename = function useCollectionRename({
    collection,
    collectionId,
    confirm,
    isNewCollection,
    onCancelNewCollection,
    onDeleteCollection,
    onRenameCollection,
    onSaveNewCollection,
  }: UseCollectionRenameOptions): {
    cancelCollectionRename: () => void;
    collectionActionError: string;
    collectionNameFieldRef: RefObject<HTMLInputElement | null>;
    collectionRenameDraft: string;
    collectionRenameErrorId: string;
    collectionRenameFieldRef: RefObject<HTMLInputElement | null>;
    collectionTitleButtonRef: RefObject<HTMLButtonElement | null>;
    handleCollectionRenameKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    handleDeleteCollectionAction: () => Promise<void>;
    handleNewCollectionNameKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    handleNewCollectionSubmit: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => void;
    renamingCollection: boolean;
    savingCollectionRename: boolean;
    setCollectionActionError: Dispatch<SetStateAction<string>>;
    setCollectionRenameDraft: Dispatch<SetStateAction<string>>;
    showingNewCollectionForm: boolean;
    startCollectionRename: () => void;
    submitCollectionRename: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => Promise<void>;
  } {
    const collectionNameFieldReference = useRef<HTMLInputElement | null>(null),
      // Inline collection rename in the view header. Edit mode keeps its own
      // Draft and form props; this state is only ever used from the view route.
      [renamingCollection, setRenamingCollection] = useState(false),
      [collectionRenameDraft, setCollectionRenameDraft] = useState(""),
      [collectionActionError, setCollectionActionError] = useState(""),
      [savingCollectionRename, setSavingCollectionRename] = useState(false),
      collectionRenameFieldReference = useRef<HTMLInputElement | null>(null),
      collectionTitleButtonReference = useRef<HTMLButtonElement | null>(null),
      collectionRenameErrorId = useId(),
      wasRenamingCollectionReference = useRef<boolean>(false),
      // A not-yet-saved collection has no view to rename: its header is the
      // Draft form from the start, focused so the name can be typed at once.
      showingNewCollectionForm = isNewCollection;

    // Inline rename lands the cursor in the title field, selected, so the name
    // Can be retyped at once. `e` from the table opens this same state.
    useRenameFieldFocus(collectionNameFieldReference, showingNewCollectionForm);
    useRenameFieldFocus(collectionRenameFieldReference, renamingCollection);
    useEffect(() => {
      // Closing the field hands focus back to the title: saving, cancelling and a
      // Dismissed confirm all unmount the control that had focus.
      if (wasRenamingCollectionReference.current && !renamingCollection) {
        collectionTitleButtonReference.current?.focus();
      }

      wasRenamingCollectionReference.current = renamingCollection;
    }, [
      collectionTitleButtonReference,
      renamingCollection,
      wasRenamingCollectionReference,
    ]);
    useCollectionSwitchReset(collectionId, () => {
      setRenamingCollection(false);
      setCollectionRenameDraft("");
      setCollectionActionError("");
    });

    {
      const handleNewCollectionSubmit = function handleNewCollectionSubmit(
          event: LockedReactFormEvent<LockedHTMLFormElement>,
        ): void {
          event.preventDefault();
          void onSaveNewCollection?.();
        },
        handleNewCollectionNameKeyDown =
          function handleNewCollectionNameKeyDown(
            event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
          ): void {
            if (event.key !== "Escape") {
              return;
            }

            event.preventDefault();
            event.stopPropagation();
            onCancelNewCollection?.();
          },
        startCollectionRename = function startCollectionRename(): void {
          if (!collection || !onRenameCollection) {
            return;
          }

          setRenamingCollection(true);
          setCollectionRenameDraft(collection.name);
          setCollectionActionError("");
        },
        cancelCollectionRename = function cancelCollectionRename(): void {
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
        ): Promise<void> {
          setSavingCollectionRename(true);
          setCollectionActionError("");

          try {
            await renameCollection(trimmed);
            setRenamingCollection(false);
            setCollectionRenameDraft("");
          } catch (error) {
            setCollectionActionError(
              errorDetail(error) || "Could not rename the collection.",
            );
          }
          setSavingCollectionRename(false);
        },
        submitTrimmedRename = async function submitTrimmedRename(
          renameCollection: (name: string) => void | Promise<void>,
          trimmed: string,
          collectionName: string,
        ): Promise<void> {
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
          event: LockedReactFormEvent<LockedHTMLFormElement>,
        ): Promise<void> {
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
          event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
        ): void {
          if (event.key !== "Escape") {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          cancelCollectionRename();
        },
        handleDeleteCollectionAction =
          async function handleDeleteCollectionAction(): Promise<void> {
            if (!collection || !onDeleteCollection) {
              return;
            }

            setCollectionActionError("");

            const confirmed = await confirm(
              collectionDeleteConfirmation(collection.name),
            );

            if (!confirmed) {
              collectionTitleButtonReference.current?.focus();
              return;
            }

            try {
              await onDeleteCollection();
            } catch (error) {
              setCollectionActionError(
                errorDetail(error) || "Could not delete the collection.",
              );
            }
          };

      return {
        cancelCollectionRename,
        collectionActionError,
        collectionNameFieldRef: collectionNameFieldReference,
        collectionRenameDraft,
        collectionRenameErrorId,
        collectionRenameFieldRef: collectionRenameFieldReference,
        collectionTitleButtonRef: collectionTitleButtonReference,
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
