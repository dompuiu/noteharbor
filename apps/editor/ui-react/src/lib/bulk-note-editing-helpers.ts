import type { Dispatch, SetStateAction } from "react";
import apiModule from "./api";
import errorsModule from "./errors";

interface BulkPanelSetters {
  readonly setOwnershipError: Dispatch<SetStateAction<string>>;
  readonly setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagsError: Dispatch<SetStateAction<string>>;
  readonly setTagsOpen: Dispatch<SetStateAction<boolean>>;
}

interface TagVocabularySetters {
  readonly setTagVocabulary: Dispatch<SetStateAction<readonly string[]>>;
  readonly setTagVocabularyError: Dispatch<SetStateAction<string>>;
  readonly setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
}

const { getTags } = apiModule,
  { errorMessage } = errorsModule,
  resetPanelsForSelectionChange = function resetPanelsForSelectionChange({
    setOwnershipError,
    setOwnershipOpen,
    setTagsError,
    setTagsOpen,
  }: Readonly<BulkPanelSetters>): void {
    setTagsOpen(false);
    setTagsError("");
    setOwnershipOpen(false);
    setOwnershipError("");
  },
  syncTagFetchKey = function syncTagFetchKey(
    setters: Readonly<TagVocabularySetters>,
    setPreviousTagFetchKey: Dispatch<SetStateAction<string | undefined>>,
    tagFetchKey: string | undefined,
  ): void {
    setPreviousTagFetchKey(tagFetchKey);
    if (tagFetchKey === undefined) {
      return;
    }

    setters.setTagVocabularyLoading(true);
    setters.setTagVocabularyError("");
  },
  applyTagVocabulary = function applyTagVocabulary(
    tags: readonly string[],
    isActive: () => boolean,
    setters: Readonly<TagVocabularySetters>,
  ): void {
    if (isActive()) {
      setters.setTagVocabulary(tags);
    }
  },
  handleTagVocabularyError = function handleTagVocabularyError(
    fetchError: unknown,
    isActive: () => boolean,
    setters: Readonly<TagVocabularySetters>,
  ): void {
    if (!isActive()) {
      return;
    }

    // The panel merges the selection's own Tags in, so a failed fetch
    // Degrades the suggestions instead of blocking the edit.
    setters.setTagVocabulary([]);
    setters.setTagVocabularyError(errorMessage(fetchError));
  },
  loadTagVocabulary = async function loadTagVocabulary(
    collectionId: number,
    isActive: () => boolean,
    setters: Readonly<TagVocabularySetters>,
  ): Promise<void> {
    try {
      const payload = await getTags(collectionId);
      applyTagVocabulary(
        payload.tags.map((tag) => tag.name).filter(Boolean),
        isActive,
        setters,
      );
    } catch (fetchError) {
      handleTagVocabularyError(fetchError, isActive, setters);
    } finally {
      if (isActive()) {
        setters.setTagVocabularyLoading(false);
      }
    }
  },
  startTagVocabularyFetch = function startTagVocabularyFetch(
    collectionId: number | undefined,
    tagFetchKey: string | undefined,
    setters: Readonly<TagVocabularySetters>,
  ): () => void {
    if (tagFetchKey === undefined || collectionId === undefined) {
      return (): void => undefined;
    }

    let isActive = true;

    void loadTagVocabulary(collectionId, () => isActive, setters);

    return (): void => {
      isActive = false;
    };
  },
  bulkNoteEditingHelpersModule = {
    resetPanelsForSelectionChange,
    startTagVocabularyFetch,
    syncTagFetchKey,
  };

export default bulkNoteEditingHelpersModule;
