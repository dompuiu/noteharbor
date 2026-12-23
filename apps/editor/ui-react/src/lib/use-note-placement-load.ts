import type DomainTypes from "../types/domain";
import apiModule from "./api";
import errorsModule from "./errors";

const { getNotes, getTags } = apiModule,
  { errorMessage } = errorsModule,
  loadDestinationCollection =
    async function loadDestinationCollection(options: {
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
    }): Promise<void> {
      const {
          destinationRequestRef,
          nextCollectionId,
          requestId,
          setDestinationNotesError,
          setDestinationNotesLoading,
          setDestinationNotesOverride,
          setError,
          setSuggestions,
          sourceCollectionSelected,
        } = options,
        isCurrentRequest = (): boolean =>
          destinationRequestRef.current === requestId,
        applyNotes = function applyNotes(
          notes: readonly DomainTypes.Note[],
        ): void {
          if (isCurrentRequest()) {
            setDestinationNotesOverride(notes);
          }
        },
        applyTags = function applyTags(tags: readonly string[]): void {
          if (isCurrentRequest()) {
            setSuggestions(tags);
          }
        };

      {
        setDestinationNotesOverride([]);
        setDestinationNotesLoading(true);
        setDestinationNotesError("");

        const loadNotes = async function loadNotes(): Promise<void> {
            try {
              const payload = await getNotes(nextCollectionId);
              applyNotes(payload.notes);
            } catch (fetchError: unknown) {
              if (isCurrentRequest()) {
                setDestinationNotesError(
                  "Could not load this collection’s notes.",
                );
                setError(errorMessage(fetchError));
              }
            } finally {
              if (isCurrentRequest()) {
                setDestinationNotesLoading(false);
              }
            }
          },
          loadTags = async function loadTags(): Promise<void> {
            if (sourceCollectionSelected) {
              return;
            }

            try {
              const payload = await getTags(nextCollectionId);
              applyTags(payload.tags.map((tag) => tag.name));
            } catch {
              // A missing suggestion list never blocks the save.
            }
          };

        await Promise.all([loadNotes(), loadTags()]);
      }
    },
  useNotePlacementLoadModule = {
    loadDestinationCollection,
  };

export default useNotePlacementLoadModule;
