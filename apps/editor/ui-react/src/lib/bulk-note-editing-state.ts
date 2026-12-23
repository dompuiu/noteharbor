import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import apiModule from "./api";
import chooseLazy from "./choose-lazy";
import errorsModule from "./errors";

interface UseBulkNoteEditingStateOptions {
  readonly collectionId: number | undefined;
  readonly selectedIds: readonly number[];
}

interface BulkPanelSetters {
  readonly setOwnershipError: Dispatch<SetStateAction<string>>;
  readonly setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagsError: Dispatch<SetStateAction<string>>;
  readonly setTagsOpen: Dispatch<SetStateAction<boolean>>;
}

interface TagFetchKeySetters {
  readonly setPreviousTagFetchKey: Dispatch<SetStateAction<string | undefined>>;
  readonly setTagVocabularyError: Dispatch<SetStateAction<string>>;
  readonly setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
}

// The bulk surfaces above the rows: the Move dialog and the Tag and Ownership
// Panels. Each one stages a change against the selection and makes one write.
const { getTags } = apiModule,
  { errorMessage } = errorsModule,
  resetPanelsForSelectionChange = function resetPanelsForSelectionChange({
    setOwnershipError,
    setOwnershipOpen,
    setTagsError,
    setTagsOpen,
  }: BulkPanelSetters): void {
    setTagsOpen(false);
    setTagsError("");
    setOwnershipOpen(false);
    setOwnershipError("");
  },
  syncTagFetchKey = function syncTagFetchKey(
    {
      setPreviousTagFetchKey,
      setTagVocabularyError,
      setTagVocabularyLoading,
    }: TagFetchKeySetters,
    tagFetchKey: string | undefined,
  ): void {
    setPreviousTagFetchKey(tagFetchKey);
    if (tagFetchKey === undefined) {
      return;
    }

    setTagVocabularyLoading(true);
    setTagVocabularyError("");
  },
  useBulkNoteEditingState = function useBulkNoteEditingState({
    collectionId,
    selectedIds,
  }: UseBulkNoteEditingStateOptions): {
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
  } {
    // The one Move dialog, opened by the bulk bar or a row menu. It holds the
    // Notes as an ordered list, because a bulk move keeps the order the
    // Collector sees in the table.
    const [moveRequest, setMoveRequest] = useState<
        { noteIds: readonly number[] } | undefined
      >(),
      // The bulk Tag panel. The Table owns the open state, the vocabulary fetch and
      // The write; the panel only stages an add/remove set against the selection.
      [tagsOpen, setTagsOpen] = useState(false),
      [tagVocabulary, setTagVocabulary] = useState<readonly string[]>([]),
      [tagVocabularyLoading, setTagVocabularyLoading] = useState(false),
      [tagVocabularyError, setTagVocabularyError] = useState(""),
      [tagsSaving, setTagsSaving] = useState(false),
      [tagsError, setTagsError] = useState(""),
      bulkTagsButtonReference = useRef<HTMLButtonElement | null>(null),
      // The bulk Ownership panel follows the same shape: one panel, one staged
      // Choice, one write. It replaces the old Mark owned / Mark unowned pair.
      [ownershipOpen, setOwnershipOpen] = useState(false),
      [ownershipSaving, setOwnershipSaving] = useState(false),
      [ownershipError, setOwnershipError] = useState(""),
      bulkOwnershipButtonReference = useRef<HTMLButtonElement | null>(null),
      // A staged change belongs to the selection it was built against: any row
      // Checkbox or Select all change closes the open panel and discards it.
      [previousSelectedIds, setPreviousSelectedIds] = useState(selectedIds),
      tagFetchKey = chooseLazy(
        tagsOpen &&
          collectionId !== undefined &&
          Number.isInteger(collectionId),
        () => `${collectionId}`,
        (): undefined => {},
      ),
      [previousTagFetchKey, setPreviousTagFetchKey] = useState<
        string | undefined
      >();

    if (previousSelectedIds !== selectedIds) {
      setPreviousSelectedIds(selectedIds);
      resetPanelsForSelectionChange({
        setOwnershipError,
        setOwnershipOpen,
        setTagsError,
        setTagsOpen,
      });
    }

    if (previousTagFetchKey !== tagFetchKey) {
      syncTagFetchKey(
        {
          setPreviousTagFetchKey,
          setTagVocabularyError,
          setTagVocabularyLoading,
        },
        tagFetchKey,
      );
    }

    useEffect(() => {
      if (tagFetchKey === undefined || collectionId === undefined) {
        return (): void => {};
      }

      let isActive = true;

      const applyVocabulary = function applyVocabulary(
          tags: readonly string[],
        ): void {
          if (isActive) {
            setTagVocabulary(tags);
          }
        },
        loadTagVocabulary = async function loadTagVocabulary(): Promise<void> {
          try {
            const payload = await getTags(collectionId);
            applyVocabulary(
              payload.tags.map((tag) => tag.name).filter(Boolean),
            );
          } catch (fetchError) {
            if (!isActive) {
              return;
            }

            // The panel merges the selection's own Tags in, so a failed fetch
            // Degrades the suggestions instead of blocking the edit.
            setTagVocabulary([]);
            setTagVocabularyError(errorMessage(fetchError));
          } finally {
            if (isActive) {
              setTagVocabularyLoading(false);
            }
          }
        };

      void loadTagVocabulary();

      return (): void => {
        isActive = false;
      };
    }, [collectionId, tagFetchKey]);

    return {
      bulkOwnershipButtonRef: bulkOwnershipButtonReference,
      bulkTagsButtonRef: bulkTagsButtonReference,
      moveRequest,
      ownershipError,
      ownershipOpen,
      ownershipSaving,
      setMoveRequest,
      setOwnershipError,
      setOwnershipOpen,
      setOwnershipSaving,
      setTagVocabulary,
      setTagVocabularyError,
      setTagVocabularyLoading,
      setTagsError,
      setTagsOpen,
      setTagsSaving,
      tagVocabulary,
      tagVocabularyError,
      tagVocabularyLoading,
      tagsError,
      tagsOpen,
      tagsSaving,
    };
  },
  bulkNoteEditingStateModule = {
    useBulkNoteEditingState,
  };

export default bulkNoteEditingStateModule;
