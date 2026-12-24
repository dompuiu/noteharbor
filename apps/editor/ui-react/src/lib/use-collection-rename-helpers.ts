import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import collectionRenameActionHelpersModule from "./use-collection-rename-action-helpers";

interface ConfirmOptions {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface CollectionRenameOptions {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number | undefined;
  readonly confirm: (options: ConfirmOptions) => Promise<boolean>;
  readonly isNewCollection: boolean;
  readonly onCancelNewCollection?: () => void;
  readonly onDeleteCollection?: () => void | Promise<void>;
  readonly onRenameCollection?: (name: string) => void | Promise<void>;
  readonly onSaveNewCollection?: () => void | Promise<void>;
}

interface CollectionRenameReferences {
  readonly collectionNameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionRenameErrorId: string;
  readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly wasRenamingCollectionRef: LockedReferenceObject<boolean>;
}

interface CollectionRenameFormState {
  readonly collectionActionError: string;
  readonly collectionRenameDraft: string;
  readonly renamingCollection: boolean;
  readonly savingCollectionRename: boolean;
  readonly setCollectionActionError: Dispatch<SetStateAction<string>>;
  readonly setCollectionRenameDraft: Dispatch<SetStateAction<string>>;
  readonly setRenamingCollection: Dispatch<SetStateAction<boolean>>;
  readonly setSavingCollectionRename: Dispatch<SetStateAction<boolean>>;
}

interface CollectionRenameFormActions {
  readonly cancelCollectionRename: () => void;
  readonly handleCollectionRenameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleNewCollectionNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleNewCollectionSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly startCollectionRename: () => void;
}

interface CollectionRenameLifecycleActions {
  readonly handleDeleteCollectionAction: () => Promise<void>;
  readonly submitCollectionRename: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
}

interface CollectionRenameFields {
  readonly collectionActionError: string;
  readonly collectionNameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionRenameDraft: string;
  readonly collectionRenameErrorId: string;
  readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly renamingCollection: boolean;
  readonly savingCollectionRename: boolean;
  readonly setCollectionActionError: Dispatch<SetStateAction<string>>;
  readonly setCollectionRenameDraft: Dispatch<SetStateAction<string>>;
  readonly showingNewCollectionForm: boolean;
}

const {
    createCancelCollectionRenameHandler,
    createHandleCollectionRenameKeyDownHandler,
    createHandleDeleteCollectionAction,
    createHandleNewCollectionNameKeyDownHandler,
    createHandleNewCollectionSubmitHandler,
    createStartCollectionRenameHandler,
    createSubmitCollectionRenameHandler,
    resetCollectionRenameForm,
  } = collectionRenameActionHelpersModule,
  useRenameFieldFocus = function useRenameFieldFocus(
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
    const [renderedCollectionId, setRenderedCollectionId] =
      useState(collectionId);
    if (renderedCollectionId === collectionId) {
      return;
    }

    setRenderedCollectionId(collectionId);
    resetCollectionForm();
  },
  useCollectionTitleFocusReturn = function useCollectionTitleFocusReturn(
    titleButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    wasRenamingReference: LockedReferenceObject<boolean>,
    isRenamingCollection: boolean,
  ): void {
    useEffect(() => {
      if (wasRenamingReference.current && !isRenamingCollection) {
        titleButtonReference.current?.focus();
      }

      Reflect.set(wasRenamingReference, "current", isRenamingCollection);
    }, [isRenamingCollection, titleButtonReference, wasRenamingReference]);
  },
  useCollectionRenameReferences =
    function useCollectionRenameReferences(): CollectionRenameReferences {
      const collectionNameFieldReference = useRef<HTMLInputElement | null>(
          null,
        ),
        collectionRenameFieldReference = useRef<HTMLInputElement | null>(null),
        collectionTitleButtonReference = useRef<HTMLButtonElement | null>(null),
        collectionRenameErrorId = useId(),
        wasRenamingCollectionReference = useRef<boolean>(false);
      return {
        collectionNameFieldRef: collectionNameFieldReference,
        collectionRenameErrorId,
        collectionRenameFieldRef: collectionRenameFieldReference,
        collectionTitleButtonRef: collectionTitleButtonReference,
        wasRenamingCollectionRef: wasRenamingCollectionReference,
      };
    },
  useCollectionRenameFormState =
    function useCollectionRenameFormState(): CollectionRenameFormState {
      const [renamingCollection, setRenamingCollection] = useState(false),
        [collectionRenameDraft, setCollectionRenameDraft] = useState(""),
        [collectionActionError, setCollectionActionError] = useState(""),
        [savingCollectionRename, setSavingCollectionRename] = useState(false);
      return {
        collectionActionError,
        collectionRenameDraft,
        renamingCollection,
        savingCollectionRename,
        setCollectionActionError,
        setCollectionRenameDraft,
        setRenamingCollection,
        setSavingCollectionRename,
      };
    },
  useRenameFocusEffects = function useRenameFocusEffects(
    isShowingNewCollectionForm: boolean,
    references: Readonly<CollectionRenameReferences>,
    formState: Readonly<CollectionRenameFormState>,
  ): void {
    useRenameFieldFocus(
      references.collectionNameFieldRef,
      isShowingNewCollectionForm,
    );
    useRenameFieldFocus(
      references.collectionRenameFieldRef,
      formState.renamingCollection,
    );
    useCollectionTitleFocusReturn(
      references.collectionTitleButtonRef,
      references.wasRenamingCollectionRef,
      formState.renamingCollection,
    );
  },
  useCollectionRenameResetEffect = function useCollectionRenameResetEffect(
    collectionId: number | undefined,
    formState: Readonly<CollectionRenameFormState>,
  ): void {
    useCollectionSwitchReset(collectionId, (): void => {
      resetCollectionRenameForm(formState);
    });
  },
  useCollectionRenameFormActions = function useCollectionRenameFormActions(
    options: Readonly<CollectionRenameOptions>,
    state: Readonly<CollectionRenameFormState>,
  ): CollectionRenameFormActions {
    const cancelCollectionRename = createCancelCollectionRenameHandler(state);
    return {
      cancelCollectionRename,
      handleCollectionRenameKeyDown: createHandleCollectionRenameKeyDownHandler(
        cancelCollectionRename,
      ),
      handleNewCollectionNameKeyDown:
        createHandleNewCollectionNameKeyDownHandler(options),
      handleNewCollectionSubmit:
        createHandleNewCollectionSubmitHandler(options),
      startCollectionRename: createStartCollectionRenameHandler(options, state),
    };
  },
  useCollectionRenameLifecycleActions =
    function useCollectionRenameLifecycleActions(
      options: Readonly<CollectionRenameOptions>,
      references: Readonly<CollectionRenameReferences>,
      state: Readonly<CollectionRenameFormState>,
    ): CollectionRenameLifecycleActions {
      return {
        handleDeleteCollectionAction: createHandleDeleteCollectionAction(
          options,
          state,
          references.collectionTitleButtonRef,
        ),
        submitCollectionRename: createSubmitCollectionRenameHandler(
          options,
          state,
        ),
      };
    },
  useCollectionRenameActions = function useCollectionRenameActions(
    options: Readonly<CollectionRenameOptions>,
    references: Readonly<CollectionRenameReferences>,
    state: Readonly<CollectionRenameFormState>,
  ): CollectionRenameFormActions & CollectionRenameLifecycleActions {
    const formActions = useCollectionRenameFormActions(options, state),
      lifecycleActions = useCollectionRenameLifecycleActions(
        options,
        references,
        state,
      );
    return { ...formActions, ...lifecycleActions };
  },
  selectCollectionRenameFields = function selectCollectionRenameFields(
    references: Readonly<CollectionRenameReferences>,
    state: Readonly<CollectionRenameFormState>,
    isShowingNewCollectionForm: boolean,
  ): CollectionRenameFields {
    return {
      collectionActionError: state.collectionActionError,
      collectionNameFieldRef: references.collectionNameFieldRef,
      collectionRenameDraft: state.collectionRenameDraft,
      collectionRenameErrorId: references.collectionRenameErrorId,
      collectionRenameFieldRef: references.collectionRenameFieldRef,
      collectionTitleButtonRef: references.collectionTitleButtonRef,
      renamingCollection: state.renamingCollection,
      savingCollectionRename: state.savingCollectionRename,
      setCollectionActionError: state.setCollectionActionError,
      setCollectionRenameDraft: state.setCollectionRenameDraft,
      showingNewCollectionForm: isShowingNewCollectionForm,
    };
  },
  useCollectionRenameEffects = function useCollectionRenameEffects(
    options: Readonly<CollectionRenameOptions>,
    references: Readonly<CollectionRenameReferences>,
    formState: Readonly<CollectionRenameFormState>,
  ): void {
    useRenameFocusEffects(options.isNewCollection, references, formState);
    useCollectionRenameResetEffect(options.collectionId, formState);
  },
  useCollectionRenameController = function useCollectionRenameController(
    options: Readonly<CollectionRenameOptions>,
  ): CollectionRenameFields &
    CollectionRenameFormActions &
    CollectionRenameLifecycleActions {
    const references = useCollectionRenameReferences(),
      formState = useCollectionRenameFormState(),
      actions = useCollectionRenameActions(options, references, formState);
    useCollectionRenameEffects(options, references, formState);
    return {
      ...actions,
      ...selectCollectionRenameFields(
        references,
        formState,
        options.isNewCollection,
      ),
    };
  },
  collectionRenameHelpersModule = {
    useCollectionRenameController,
  };

export default collectionRenameHelpersModule;
