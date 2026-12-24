import type DomainTypes from "../types/domain";
import apiModule from "./api";
import errorsModule from "./errors";

interface LoadDestinationCollectionOptions {
  readonly destinationRequestRef: { readonly current: number };
  readonly nextCollectionId: number;
  readonly requestId: number;
  readonly setDestinationNotesError: (message: string) => void;
  readonly setDestinationNotesLoading: (isLoading: boolean) => void;
  readonly setDestinationNotesOverride: (
    notes: readonly DomainTypes.Note[] | undefined,
  ) => void;
  readonly setError: (message: string) => void;
  readonly setSuggestions: (tags: readonly string[]) => void;
  readonly sourceCollectionSelected: boolean;
}

const { getNotes, getTags } = apiModule,
  { errorMessage } = errorsModule,
  DESTINATION_NOTES_ERROR_MESSAGE = "Could not load this collection’s notes.",
  isCurrentDestinationRequest = function isCurrentDestinationRequest(
    options: LoadDestinationCollectionOptions,
  ): boolean {
    return options.destinationRequestRef.current === options.requestId;
  },
  applyDestinationNotes = function applyDestinationNotes(
    options: LoadDestinationCollectionOptions,
    notes: readonly DomainTypes.Note[],
  ): void {
    if (isCurrentDestinationRequest(options)) {
      options.setDestinationNotesOverride(notes);
    }
  },
  applyDestinationTags = function applyDestinationTags(
    options: LoadDestinationCollectionOptions,
    tags: readonly string[],
  ): void {
    if (isCurrentDestinationRequest(options)) {
      options.setSuggestions(tags);
    }
  },
  reportDestinationNotesError = function reportDestinationNotesError(
    options: LoadDestinationCollectionOptions,
    fetchError: unknown,
  ): void {
    if (!isCurrentDestinationRequest(options)) {
      return;
    }
    options.setDestinationNotesError(DESTINATION_NOTES_ERROR_MESSAGE);
    options.setError(errorMessage(fetchError));
  },
  finishDestinationNotesLoading = function finishDestinationNotesLoading(
    options: LoadDestinationCollectionOptions,
  ): void {
    if (isCurrentDestinationRequest(options)) {
      options.setDestinationNotesLoading(false);
    }
  },
  loadDestinationNotes = async function loadDestinationNotes(
    options: LoadDestinationCollectionOptions,
  ): Promise<void> {
    try {
      const payload = await getNotes(options.nextCollectionId);
      applyDestinationNotes(options, payload.notes);
    } catch (fetchError: unknown) {
      reportDestinationNotesError(options, fetchError);
    } finally {
      finishDestinationNotesLoading(options);
    }
  },
  loadDestinationTags = async function loadDestinationTags(
    options: LoadDestinationCollectionOptions,
  ): Promise<void> {
    if (options.sourceCollectionSelected) {
      return;
    }

    try {
      const payload = await getTags(options.nextCollectionId);
      applyDestinationTags(
        options,
        payload.tags.map((tag) => tag.name),
      );
    } catch {
      // A missing suggestion list never blocks the save.
    }
  },
  loadDestinationCollection = async function loadDestinationCollection(
    options: LoadDestinationCollectionOptions,
  ): Promise<void> {
    options.setDestinationNotesOverride([]);
    options.setDestinationNotesLoading(true);
    options.setDestinationNotesError("");
    await Promise.all([
      loadDestinationNotes(options),
      loadDestinationTags(options),
    ]);
  },
  useNotePlacementLoadModule = {
    loadDestinationCollection,
  };

export default useNotePlacementLoadModule;
