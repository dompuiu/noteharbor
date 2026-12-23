import type { Dispatch, SetStateAction } from "react";
import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { PositionMode } from "../../src/lib/note-form";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useNotePlacement from "../../src/lib/use-note-placement";

const { api, THIRD_COLLECTION_ID, CURRENT_DESTINATION_NOTE_ID } = vi.hoisted(
    () => {
      const returnValue = {
        CURRENT_DESTINATION_NOTE_ID: 9,
        THIRD_COLLECTION_ID: 3,
        api: {
          getNotes: vi.fn(),
          getTags: vi.fn(),
        },
      };
      return returnValue;
    },
  ),
  rejectNotesLoad = async function rejectNotesLoad(
    target: { readonly reject: (reason: unknown) => void },
    message: string,
  ): Promise<void> {
    await act(async () => {
      target.reject(new Error(message));
      await Promise.resolve();
    });
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

{
  const { makeCollection, makeNote, makeTag } = fixturesModule,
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
            (
              overrides?: Readonly<Partial<DomainTypes.Note>>,
            ) => DomainTypes.Note
          >[];
        }>;
        reject: (error: unknown) => void;
        resolve: (value: {
          readonly notes: readonly ReturnType<
            (
              overrides?: Readonly<Partial<DomainTypes.Note>>,
            ) => DomainTypes.Note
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
            (
              overrides?: Readonly<Partial<DomainTypes.Note>>,
            ) => DomainTypes.Note
          >[];
        }>;
        reject: (error: unknown) => void;
        resolve: (value: {
          readonly notes: readonly ReturnType<
            (
              overrides?: Readonly<Partial<DomainTypes.Note>>,
            ) => DomainTypes.Note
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
      api.getNotes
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
    STALE_NOTE_ID = 8,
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
          readonly tags: readonly { readonly name: string }[];
        }>;
        reject: (error: unknown) => void;
        resolve: (value: {
          readonly tags: readonly { readonly name: string }[];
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
          readonly tags: readonly { readonly name: string }[];
        }>;
        reject: (error: unknown) => void;
        resolve: (value: {
          readonly tags: readonly { readonly name: string }[];
        }) => void;
      };
      setSuggestions: Mock;
    } {
      const firstTags = deferred<{
          readonly tags: readonly { readonly name: string }[];
        }>(),
        secondTags = deferred<{
          readonly tags: readonly { readonly name: string }[];
        }>();
      api.getTags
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
          readonly tags: readonly { readonly name: string }[];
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
      api.getNotes.mockResolvedValue({ notes: [] });
      api.getTags.mockResolvedValue({ tags: [] });
    };

  describe("useNotePlacement destination changes", () => {
    test("switching back to the source collection restores the initial position", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = setup();

        act(() => {
          result.current.handleDestinationCollectionChange(1);
        });

        expect(result.current.destinationNotesLoading).toBe(false);
        expect(result.current.destinationNotesError).toBe("");
        expect(result.current.positionMode).toBe("before");
        expect(api.getNotes).not.toHaveBeenCalled();
      });
    });

    test("loads another collection's notes and ignores stale replies", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { first, result, second, setError } = setupStaleNoteRequests();

        expect(result.current.destinationNotesLoading).toBe(true);

        await resolveNotesLoad(second, CURRENT_DESTINATION_NOTE_ID);
        await waitFor(() => {
          expect(result.current.destinationNotesLoading).toBe(false);
        });

        expect(result.current.otherNotes.map((note) => note.id)).toStrictEqual([
          CURRENT_DESTINATION_NOTE_ID,
        ]);

        await resolveNotesLoad(first, STALE_NOTE_ID);

        expect(result.current.otherNotes.map((note) => note.id)).toStrictEqual([
          CURRENT_DESTINATION_NOTE_ID,
        ]);
        expect(setError).not.toHaveBeenCalled();
      });
    });

    test("reports the current failure and ignores a stale rejection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const {
          first: stale,
          result,
          second: current,
          setError,
        } = setupStaleNoteRequests();

        await rejectNotesLoad(current, "load failed");
        await waitFor(() => {
          expect(result.current.destinationNotesError).toBe(
            "Could not load this collection’s notes.",
          );
        });

        expect(setError).toHaveBeenCalledWith("load failed");

        await rejectNotesLoad(stale, "stale failure");

        expect(setError).toHaveBeenCalledTimes(1);
      });
    });

    test("loads tag suggestions for a collection-less create form and ignores stale ones", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { firstTags, secondTags, setSuggestions } =
          setupStaleTagRequests();

        await resolveTagsLoad(secondTags, "silver");
        await waitFor(() => {
          expect(setSuggestions).toHaveBeenCalledWith(["silver"]);
        });

        await resolveTagsLoad(firstTags, "stale");

        expect(setSuggestions).toHaveBeenCalledTimes(1);
      });
    });
  });
}
