import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import bulkNoteEditingHelpersModule from "./bulk-note-editing-helpers";
import chooseLazy from "./choose-lazy";

interface UseBulkNoteEditingStateOptions {
  readonly collectionId: number | undefined;
  readonly selectedIds: readonly number[];
}

interface BulkNoteEditingState {
  bulkOwnershipButtonRef: RefObject<HTMLButtonElement | null>;
  bulkTagsButtonRef: RefObject<HTMLButtonElement | null>;
  moveRequest: { noteIds: readonly number[] } | undefined;
  ownershipError: string;
  ownershipOpen: boolean;
  ownershipSaving: boolean;
  setMoveRequest: Dispatch<
    SetStateAction<{ noteIds: readonly number[] } | undefined>
  >;
  setOwnershipError: Dispatch<SetStateAction<string>>;
  setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  setOwnershipSaving: Dispatch<SetStateAction<boolean>>;
  setTagVocabulary: Dispatch<SetStateAction<readonly string[]>>;
  setTagVocabularyError: Dispatch<SetStateAction<string>>;
  setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
  setTagsError: Dispatch<SetStateAction<string>>;
  setTagsOpen: Dispatch<SetStateAction<boolean>>;
  setTagsSaving: Dispatch<SetStateAction<boolean>>;
  tagVocabulary: readonly string[];
  tagVocabularyError: string;
  tagVocabularyLoading: boolean;
  tagsError: string;
  tagsOpen: boolean;
  tagsSaving: boolean;
}

interface MoveRequestState {
  readonly moveRequest: { noteIds: readonly number[] } | undefined;
  readonly setMoveRequest: Dispatch<
    SetStateAction<{ noteIds: readonly number[] } | undefined>
  >;
}

interface TagsPanelSetters {
  readonly setTagsError: Dispatch<SetStateAction<string>>;
  readonly setTagsOpen: Dispatch<SetStateAction<boolean>>;
}

interface OwnershipPanelSetters {
  readonly setOwnershipError: Dispatch<SetStateAction<string>>;
  readonly setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
}

interface TagsPanelState extends TagsPanelSetters {
  readonly bulkTagsButtonRef: RefObject<HTMLButtonElement | null>;
  readonly setTagsSaving: Dispatch<SetStateAction<boolean>>;
  readonly tagsError: string;
  readonly tagsOpen: boolean;
  readonly tagsSaving: boolean;
}

interface OwnershipPanelState extends OwnershipPanelSetters {
  readonly bulkOwnershipButtonRef: RefObject<HTMLButtonElement | null>;
  readonly ownershipError: string;
  readonly ownershipOpen: boolean;
  readonly ownershipSaving: boolean;
  readonly setOwnershipSaving: Dispatch<SetStateAction<boolean>>;
}

interface TagVocabularySetters {
  readonly setTagVocabulary: Dispatch<SetStateAction<readonly string[]>>;
  readonly setTagVocabularyError: Dispatch<SetStateAction<string>>;
  readonly setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
}

interface TagVocabularyState extends TagVocabularySetters {
  readonly tagVocabulary: readonly string[];
  readonly tagVocabularyError: string;
  readonly tagVocabularyLoading: boolean;
}

// The bulk surfaces above the rows: the Move dialog and the Tag and Ownership
// Panels. Each one stages a change against the selection and makes one write.
const {
    resetPanelsForSelectionChange,
    startTagVocabularyFetch,
    syncTagFetchKey,
  } = bulkNoteEditingHelpersModule,
  useMoveRequestState = function useMoveRequestState(): MoveRequestState {
    const [moveRequest, setMoveRequest] = useState<
      { noteIds: readonly number[] } | undefined
    >();
    return { moveRequest, setMoveRequest };
  },
  useTagsPanelState = function useTagsPanelState(): TagsPanelState {
    const [tagsOpen, setTagsOpen] = useState(false),
      [tagsSaving, setTagsSaving] = useState(false),
      [tagsError, setTagsError] = useState(""),
      bulkTagsButtonReference = useRef<HTMLButtonElement | null>(null);
    return {
      bulkTagsButtonRef: bulkTagsButtonReference,
      setTagsError,
      setTagsOpen,
      setTagsSaving,
      tagsError,
      tagsOpen,
      tagsSaving,
    };
  },
  useOwnershipPanelState =
    function useOwnershipPanelState(): OwnershipPanelState {
      const [ownershipOpen, setOwnershipOpen] = useState(false),
        [ownershipSaving, setOwnershipSaving] = useState(false),
        [ownershipError, setOwnershipError] = useState(""),
        bulkOwnershipButtonReference = useRef<HTMLButtonElement | null>(null);
      return {
        bulkOwnershipButtonRef: bulkOwnershipButtonReference,
        ownershipError,
        ownershipOpen,
        ownershipSaving,
        setOwnershipError,
        setOwnershipOpen,
        setOwnershipSaving,
      };
    },
  useTagVocabularyState = function useTagVocabularyState(): TagVocabularyState {
    const [tagVocabulary, setTagVocabulary] = useState<readonly string[]>([]),
      [tagVocabularyLoading, setTagVocabularyLoading] = useState(false),
      [tagVocabularyError, setTagVocabularyError] = useState("");
    return {
      setTagVocabulary,
      setTagVocabularyError,
      setTagVocabularyLoading,
      tagVocabulary,
      tagVocabularyError,
      tagVocabularyLoading,
    };
  },
  createTagVocabularySetters = function createTagVocabularySetters(
    setTagVocabulary: TagVocabularySetters["setTagVocabulary"],
    setTagVocabularyError: TagVocabularySetters["setTagVocabularyError"],
    setTagVocabularyLoading: TagVocabularySetters["setTagVocabularyLoading"],
  ): TagVocabularySetters {
    return {
      setTagVocabulary,
      setTagVocabularyError,
      setTagVocabularyLoading,
    };
  },
  createTagFetchKey = function createTagFetchKey(
    isTagsOpen: boolean,
    collectionId: number | undefined,
  ): string | undefined {
    return chooseLazy(
      isTagsOpen &&
        collectionId !== undefined &&
        Number.isInteger(collectionId),
      () => `${collectionId}`,
      (): undefined => undefined,
    );
  },
  usePanelSelectionReset = function usePanelSelectionReset(
    selectedIds: readonly number[],
    tagsPanel: Readonly<TagsPanelSetters>,
    ownershipPanel: Readonly<OwnershipPanelSetters>,
  ): void {
    const [previousSelectedIds, setPreviousSelectedIds] = useState(selectedIds);
    if (previousSelectedIds === selectedIds) {
      return;
    }

    setPreviousSelectedIds(selectedIds);
    resetPanelsForSelectionChange({
      setOwnershipError: ownershipPanel.setOwnershipError,
      setOwnershipOpen: ownershipPanel.setOwnershipOpen,
      setTagsError: tagsPanel.setTagsError,
      setTagsOpen: tagsPanel.setTagsOpen,
    });
  },
  useTagFetchKeySync = function useTagFetchKeySync(
    isTagsOpen: boolean,
    collectionId: number | undefined,
    vocabularyState: Readonly<TagVocabularyState>,
  ): string | undefined {
    const tagFetchKey = createTagFetchKey(isTagsOpen, collectionId),
      [previousTagFetchKey, setPreviousTagFetchKey] = useState<
        string | undefined
      >();
    if (previousTagFetchKey !== tagFetchKey) {
      syncTagFetchKey(vocabularyState, setPreviousTagFetchKey, tagFetchKey);
    }
    return tagFetchKey;
  },
  useTagVocabularyRequest = function useTagVocabularyRequest(
    collectionId: number | undefined,
    tagFetchKey: string | undefined,
    vocabularyState: Readonly<TagVocabularyState>,
  ): void {
    const {
      setTagVocabulary: setTags,
      setTagVocabularyError: setError,
      setTagVocabularyLoading: setLoading,
    } = vocabularyState;
    useEffect(() => {
      const setters = createTagVocabularySetters(setTags, setError, setLoading);
      return startTagVocabularyFetch(collectionId, tagFetchKey, setters);
    }, [collectionId, tagFetchKey, setTags, setError, setLoading]);
  },
  useTagVocabularySync = function useTagVocabularySync(
    isTagsOpen: boolean,
    collectionId: number | undefined,
    vocabularyState: Readonly<TagVocabularyState>,
  ): void {
    const tagFetchKey = useTagFetchKeySync(
      isTagsOpen,
      collectionId,
      vocabularyState,
    );
    useTagVocabularyRequest(collectionId, tagFetchKey, vocabularyState);
  },
  useBulkNoteEditingState = function useBulkNoteEditingState({
    collectionId,
    selectedIds,
  }: UseBulkNoteEditingStateOptions): BulkNoteEditingState {
    const moveState = useMoveRequestState(),
      tagsPanel = useTagsPanelState(),
      ownershipPanel = useOwnershipPanelState(),
      vocabularyState = useTagVocabularyState();

    usePanelSelectionReset(selectedIds, tagsPanel, ownershipPanel);
    useTagVocabularySync(tagsPanel.tagsOpen, collectionId, vocabularyState);

    return {
      ...moveState,
      ...ownershipPanel,
      ...tagsPanel,
      ...vocabularyState,
    };
  },
  bulkNoteEditingStateModule = {
    useBulkNoteEditingState,
  };

export default bulkNoteEditingStateModule;
