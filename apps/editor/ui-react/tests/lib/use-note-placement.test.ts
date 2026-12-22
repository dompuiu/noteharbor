import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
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
    target: { reject: (reason: Error) => void },
    message: string,
  ) {
    await act(async () => {
      target.reject(new Error(message));
      await Promise.resolve();
    });
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

{
  const { makeCollection, makeNote, makeTag } = fixturesModule,
    setup = function setup(overrides: Record<string, unknown> = {}) {
      const setError = vi.fn();
      {
        const setSuggestions = vi.fn();
        {
          const options = {
            collections: [
              makeCollection({ id: 1, name: "One" }),
              makeCollection({ id: 2, name: "Two" }),
            ],
            initialPositionMode: "before",
            initialPositionReferenceId: 5,
            isCreateMode: true,
            noteId: undefined,
            selectedCollectionId: 1 as number | undefined,
            setError,
            setSuggestions,
            ...overrides,
          };
          {
            const { result, unmount } = renderHook(() =>
              useNotePlacement(options as never),
            );
            return { options, result, setError, setSuggestions, unmount };
          }
        }
      }
    },
    setupStaleNoteRequests = function setupStaleNoteRequests() {
      const first = deferred<{ notes: ReturnType<typeof makeNote>[] }>(),
        second = deferred<{ notes: ReturnType<typeof makeNote>[] }>();
      api.getNotes
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      {
        const { result, setError } = setup();
        act(() => result.current.handleDestinationCollectionChange(2));
        act(() =>
          result.current.handleDestinationCollectionChange(THIRD_COLLECTION_ID),
        );
        return { first, result, second, setError };
      }
    },
    STALE_NOTE_ID = 8,
    resolveNotesLoad = async function resolveNotesLoad(
      target: {
        resolve: (value: { notes: ReturnType<typeof makeNote>[] }) => void;
      },
      noteId: number,
    ) {
      await act(async () => {
        target.resolve({ notes: [makeNote({ id: noteId })] });
        await Promise.resolve();
      });
    },
    setupStaleTagRequests = function setupStaleTagRequests() {
      const firstTags = deferred<{ tags: { name: string }[] }>(),
        secondTags = deferred<{ tags: { name: string }[] }>();
      api.getTags
        .mockReturnValueOnce(firstTags.promise)
        .mockReturnValueOnce(secondTags.promise);
      {
        const { result, setSuggestions } = setup({
          selectedCollectionId: undefined,
        });
        act(() => result.current.handleDestinationCollectionChange(2));
        act(() =>
          result.current.handleDestinationCollectionChange(THIRD_COLLECTION_ID),
        );
        return { firstTags, result, secondTags, setSuggestions };
      }
    },
    resolveTagsLoad = async function resolveTagsLoad(
      target: { resolve: (value: { tags: { name: string }[] }) => void },
      name: string,
    ) {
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

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        act(() => result.current.handleDestinationCollectionChange(1));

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
        await waitFor(() =>
          expect(result.current.destinationNotesLoading).toBe(false),
        );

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
          const returnValue = expect(result.current.destinationNotesError).toBe(
            "Could not load this collection’s notes.",
          );
          return returnValue;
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
        await waitFor(() =>
          expect(setSuggestions).toHaveBeenCalledWith(["silver"]),
        );

        await resolveTagsLoad(firstTags, "stale");

        expect(setSuggestions).toHaveBeenCalledTimes(1);
      });
    });
  });
}
