import type { Dispatch, SetStateAction } from "react";
import { type Mock, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { PositionMode } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import useNotePlacement from "../../src/lib/use-note-placement";

interface PlacementResult {
  readonly current: {
    readonly captionCollection: DomainTypes.Collection | undefined;
    readonly destinationCollectionId: number | undefined;
    readonly destinationDiffers: boolean;
    readonly destinationNotesError: string;
    readonly destinationNotesLoading: boolean;
    readonly handleDestinationCollectionChange: (
      rawCollectionId: string | number,
    ) => void;
    readonly handlePositionModeChange: (mode: PositionMode) => void;
    readonly hasTargetCollection: boolean;
    readonly movingToDifferentCollection: boolean;
    readonly otherNotes: DomainTypes.Note[];
    readonly positionInvalid: boolean;
    readonly positionMode: PositionMode;
    readonly positionReferenceId: number | undefined;
    readonly reset: () => void;
    readonly setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
    readonly setPositionReferenceId: Dispatch<
      SetStateAction<number | undefined>
    >;
    readonly setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
    readonly showCollectionAfterSave: boolean;
    readonly targetCollection: DomainTypes.Collection | undefined;
    readonly targetCollectionId: number | undefined;
  };
}

interface DestinationChanger {
  readonly current: {
    readonly handleDestinationCollectionChange: (
      rawCollectionId: string | number,
    ) => void;
  };
}

interface PlacementSetup {
  options: Parameters<typeof useNotePlacement>[0];
  result: PlacementResult;
  setError: Mock;
  setSuggestions: Mock;
  unmount: () => void;
}

interface DeferredValue<T> {
  promise: Promise<T>;
  reject: (error: unknown) => void;
  resolve: (value: T) => void;
}

interface NotesPayload {
  readonly notes: readonly ReturnType<typeof makeNote>[];
}

interface TagsPayload {
  readonly tags: readonly ReturnType<typeof makeTag>[];
}

interface StaleNoteSetup {
  first: DeferredValue<NotesPayload>;
  result: PlacementResult;
  second: DeferredValue<NotesPayload>;
  setError: Mock;
}

interface StaleTagSetup {
  firstTags: DeferredValue<TagsPayload>;
  result: PlacementResult;
  secondTags: DeferredValue<TagsPayload>;
  setSuggestions: Mock;
}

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
  triggerDestinationChanges = function triggerDestinationChanges(
    result: DestinationChanger,
  ): void {
    act(() => {
      result.current.handleDestinationCollectionChange(2);
    });
    act(() => {
      result.current.handleDestinationCollectionChange(THIRD_COLLECTION_ID);
    });
  },
  makePlacementOptions = function makePlacementOptions(
    overrides: Readonly<Partial<Parameters<typeof useNotePlacement>[0]>>,
    setError: Parameters<typeof useNotePlacement>[0]["setError"],
    setSuggestions: Parameters<typeof useNotePlacement>[0]["setSuggestions"],
  ): Parameters<typeof useNotePlacement>[0] {
    return {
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
  },
  setup = function setup(
    overrides: Readonly<Partial<Parameters<typeof useNotePlacement>[0]>> = {},
  ): PlacementSetup {
    const setError = vi.fn((): void => {}),
      setSuggestions = vi.fn((): void => {}),
      options = makePlacementOptions(overrides, setError, setSuggestions),
      { result, unmount } = renderHook(() => useNotePlacement(options));
    return { options, result, setError, setSuggestions, unmount };
  },
  setupStaleNoteRequests = function setupStaleNoteRequests(): StaleNoteSetup {
    const first = deferred<NotesPayload>(),
      second = deferred<NotesPayload>();
    vi.mocked(getNotes)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    {
      const { result, setError } = setup();
      triggerDestinationChanges(result);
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
  setupStaleTagRequests = function setupStaleTagRequests(): StaleTagSetup {
    const firstTags = deferred<TagsPayload>(),
      secondTags = deferred<TagsPayload>();
    vi.mocked(getTags)
      .mockReturnValueOnce(firstTags.promise)
      .mockReturnValueOnce(secondTags.promise);
    {
      const { result, setSuggestions } = setup({
        selectedCollectionId: undefined,
      });
      triggerDestinationChanges(result);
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
