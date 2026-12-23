import type { Dispatch, SetStateAction } from "react";
import { type Mock, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { PositionMode } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import useNotePlacement from "../../src/lib/use-note-placement";

const { getNotes, getTags } = apiModule,
  THIRD_COLLECTION_ID = 3,
  CURRENT_DESTINATION_NOTE_ID = 9,
  STALE_NOTE_ID = 8,
  { makeCollection, makeNote, makeTag } = fixturesModule,
  rejectNotesLoad = async function rejectNotesLoad(
    target: { readonly reject: (reason: unknown) => void },
    message: string,
  ): Promise<void> {
    await act(async () => {
      target.reject(new Error(message));
      await Promise.resolve();
    });
  },
  setup = function setup(
    overrides: Readonly<Partial<Parameters<typeof useNotePlacement>[0]>> = {},
  ): {
    options: Parameters<typeof useNotePlacement>[0];
    result: {
      current: {
        captionCollection: DomainTypes.Collection | undefined;
        destinationCollectionId: number | undefined;
        destinationDiffers: boolean;
        destinationNotesError: string;
        destinationNotesLoading: boolean;
        handleDestinationCollectionChange: (
          rawCollectionId: string | number,
        ) => void;
        handlePositionModeChange: (mode: PositionMode) => void;
        hasTargetCollection: boolean;
        movingToDifferentCollection: boolean;
        otherNotes: DomainTypes.Note[];
        positionInvalid: boolean;
        positionMode: PositionMode;
        positionReferenceId: number | undefined;
        reset: () => void;
        setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
        setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
        setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
        showCollectionAfterSave: boolean;
        targetCollection: DomainTypes.Collection | undefined;
        targetCollectionId: number | undefined;
      };
    };
    setError: Mock;
    setSuggestions: Mock;
    unmount: () => void;
  } {
    const setError = vi.fn((): void => {});
    {
      const setSuggestions = vi.fn((): void => {});
      {
        const options: Parameters<typeof useNotePlacement>[0] = {
          collections: [
            makeCollection({ id: 1, name: "One" }),
            makeCollection({ id: 2, name: "Two" }),
          ],
          initialPositionMode: "before",
          initialPositionReferenceId: 5,
          isCreateMode: true,
          noteId: undefined,
          selectedCollectionId: 1,
          setError,
          setSuggestions,
          ...overrides,
        };
        {
          const { result, unmount } = renderHook(() =>
            useNotePlacement(options),
          );
          return { options, result, setError, setSuggestions, unmount };
        }
      }
    }
  },
  setupStaleNoteRequests = function setupStaleNoteRequests(): {
    first: {
      promise: Promise<{
        readonly notes: readonly ReturnType<
          (overrides?: Readonly<Partial<DomainTypes.Note>>) => DomainTypes.Note
        >[];
      }>;
      reject: (error: unknown) => void;
      resolve: (value: {
        readonly notes: readonly ReturnType<
          (overrides?: Readonly<Partial<DomainTypes.Note>>) => DomainTypes.Note
        >[];
      }) => void;
    };
    result: {
      current: {
        captionCollection: DomainTypes.Collection | undefined;
        destinationCollectionId: number | undefined;
        destinationDiffers: boolean;
        destinationNotesError: string;
        destinationNotesLoading: boolean;
        handleDestinationCollectionChange: (
          rawCollectionId: string | number,
        ) => void;
        handlePositionModeChange: (mode: PositionMode) => void;
        hasTargetCollection: boolean;
        movingToDifferentCollection: boolean;
        otherNotes: DomainTypes.Note[];
        positionInvalid: boolean;
        positionMode: PositionMode;
        positionReferenceId: number | undefined;
        reset: () => void;
        setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
        setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
        setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
        showCollectionAfterSave: boolean;
        targetCollection: DomainTypes.Collection | undefined;
        targetCollectionId: number | undefined;
      };
    };
    second: {
      promise: Promise<{
        readonly notes: readonly ReturnType<
          (overrides?: Readonly<Partial<DomainTypes.Note>>) => DomainTypes.Note
        >[];
      }>;
      reject: (error: unknown) => void;
      resolve: (value: {
        readonly notes: readonly ReturnType<
          (overrides?: Readonly<Partial<DomainTypes.Note>>) => DomainTypes.Note
        >[];
      }) => void;
    };
    setError: Mock;
  } {
    const first = deferred<{
        readonly notes: readonly ReturnType<typeof makeNote>[];
      }>(),
      second = deferred<{
        readonly notes: readonly ReturnType<typeof makeNote>[];
      }>();
    vi.mocked(getNotes)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    {
      const { result, setError } = setup();
      act(() => {
        result.current.handleDestinationCollectionChange(2);
      });
      act(() => {
        result.current.handleDestinationCollectionChange(THIRD_COLLECTION_ID);
      });
      return { first, result, second, setError };
    }
  },
  resolveNotesLoad = async function resolveNotesLoad(
    target: {
      readonly resolve: (value: {
        readonly notes: readonly ReturnType<typeof makeNote>[];
      }) => void;
    },
    noteId: number,
  ): Promise<void> {
    await act(async () => {
      target.resolve({ notes: [makeNote({ id: noteId })] });
      await Promise.resolve();
    });
  },
  setupStaleTagRequests = function setupStaleTagRequests(): {
    firstTags: {
      promise: Promise<{
        readonly tags: readonly ReturnType<typeof makeTag>[];
      }>;
      reject: (error: unknown) => void;
      resolve: (value: {
        readonly tags: readonly ReturnType<typeof makeTag>[];
      }) => void;
    };
    result: {
      current: {
        captionCollection: DomainTypes.Collection | undefined;
        destinationCollectionId: number | undefined;
        destinationDiffers: boolean;
        destinationNotesError: string;
        destinationNotesLoading: boolean;
        handleDestinationCollectionChange: (
          rawCollectionId: string | number,
        ) => void;
        handlePositionModeChange: (mode: PositionMode) => void;
        hasTargetCollection: boolean;
        movingToDifferentCollection: boolean;
        otherNotes: DomainTypes.Note[];
        positionInvalid: boolean;
        positionMode: PositionMode;
        positionReferenceId: number | undefined;
        reset: () => void;
        setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
        setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
        setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
        showCollectionAfterSave: boolean;
        targetCollection: DomainTypes.Collection | undefined;
        targetCollectionId: number | undefined;
      };
    };
    secondTags: {
      promise: Promise<{
        readonly tags: readonly ReturnType<typeof makeTag>[];
      }>;
      reject: (error: unknown) => void;
      resolve: (value: {
        readonly tags: readonly ReturnType<typeof makeTag>[];
      }) => void;
    };
    setSuggestions: Mock;
  } {
    const firstTags = deferred<{
        readonly tags: readonly ReturnType<typeof makeTag>[];
      }>(),
      secondTags = deferred<{
        readonly tags: readonly ReturnType<typeof makeTag>[];
      }>();
    vi.mocked(getTags)
      .mockReturnValueOnce(firstTags.promise)
      .mockReturnValueOnce(secondTags.promise);
    {
      const { result, setSuggestions } = setup({
        selectedCollectionId: undefined,
      });
      act(() => {
        result.current.handleDestinationCollectionChange(2);
      });
      act(() => {
        result.current.handleDestinationCollectionChange(THIRD_COLLECTION_ID);
      });
      return { firstTags, result, secondTags, setSuggestions };
    }
  },
  resolveTagsLoad = async function resolveTagsLoad(
    target: {
      readonly resolve: (value: {
        readonly tags: readonly ReturnType<typeof makeTag>[];
      }) => void;
    },
    name: string,
  ): Promise<void> {
    await act(async () => {
      target.resolve({ tags: [makeTag({ name })] });
      await Promise.resolve();
    });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  placementSupport = {
    CURRENT_DESTINATION_NOTE_ID,
    STALE_NOTE_ID,
    rejectNotesLoad,
    resolveNotesLoad,
    resolveTagsLoad,
    setup,
    setupStaleNoteRequests,
    setupStaleTagRequests,
    setupTest,
  };

export default placementSupport;
