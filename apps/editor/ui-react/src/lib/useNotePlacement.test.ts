import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { deferred } from "../test/deferred";
import { makeCollection, makeNote, makeTag } from "../test/fixtures";

const { api, THIRD_COLLECTION_ID, CURRENT_DESTINATION_NOTE_ID } = vi.hoisted(
  () => ({
    CURRENT_DESTINATION_NOTE_ID: 9,
    THIRD_COLLECTION_ID: 3,
    api: {
      getNotes: vi.fn(),
      getTags: vi.fn(),
    },
  }),
);

vi.mock("./api", () => api);

import { useNotePlacement } from "./useNotePlacement";

{
  beforeEach(() => {
    vi.clearAllMocks();
    api.getNotes.mockResolvedValue({ notes: [] });
    api.getTags.mockResolvedValue({ tags: [] });
  });

  const setup = function setup(overrides: Record<string, unknown> = {}) {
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
  };

  describe("useNotePlacement destination changes", () => {
    test("switching back to the source collection restores the initial position", () => {
      expect.hasAssertions();

      const { result } = setup();

      act(() => result.current.handleDestinationCollectionChange(1));

      expect(result.current.destinationNotesLoading).toBe(false);
      expect(result.current.destinationNotesError).toBe("");
      expect(result.current.positionMode).toBe("before");
      expect(api.getNotes).not.toHaveBeenCalled();
    });

    test("loads another collection's notes and ignores stale replies", async () => {
      expect.hasAssertions();

      const first = deferred<{ notes: ReturnType<typeof makeNote>[] }>();
      {
        const second = deferred<{ notes: ReturnType<typeof makeNote>[] }>();
        api.getNotes
          .mockReturnValueOnce(first.promise)
          .mockReturnValueOnce(second.promise);
        {
          const { result, setError } = setup();

          act(() => result.current.handleDestinationCollectionChange(2));
          act(() =>
            result.current.handleDestinationCollectionChange(
              THIRD_COLLECTION_ID,
            ),
          );

          expect(result.current.destinationNotesLoading).toBe(true);

          await act(async () => {
            second.resolve({
              notes: [makeNote({ id: CURRENT_DESTINATION_NOTE_ID })],
            });
            await Promise.resolve();
          });
          await waitFor(() =>
            expect(result.current.destinationNotesLoading).toBe(false),
          );

          expect(result.current.otherNotes.map((note) => note.id)).toEqual([
            CURRENT_DESTINATION_NOTE_ID,
          ]);

          await act(async () => {
            first.resolve({ notes: [makeNote({ id: 8 })] });
            await Promise.resolve();
          });

          expect(result.current.otherNotes.map((note) => note.id)).toEqual([
            CURRENT_DESTINATION_NOTE_ID,
          ]);
          expect(setError).not.toHaveBeenCalled();
        }
      }
    });

    test("reports the current failure and ignores a stale rejection", async () => {
      expect.hasAssertions();

      const stale = deferred<{ notes: ReturnType<typeof makeNote>[] }>();
      {
        const current = deferred<{ notes: ReturnType<typeof makeNote>[] }>();
        api.getNotes
          .mockReturnValueOnce(stale.promise)
          .mockReturnValueOnce(current.promise);
        {
          const { result, setError } = setup();

          act(() => result.current.handleDestinationCollectionChange(2));
          act(() =>
            result.current.handleDestinationCollectionChange(
              THIRD_COLLECTION_ID,
            ),
          );
          await act(async () => {
            current.reject(new Error("load failed"));
            await Promise.resolve();
          });
          await waitFor(() =>
            expect(result.current.destinationNotesError).toBe(
              "Could not load this collection’s notes.",
            ),
          );

          expect(setError).toHaveBeenCalledWith("load failed");

          await act(async () => {
            stale.reject(new Error("stale failure"));
            await Promise.resolve();
          });

          expect(setError).toHaveBeenCalledTimes(1);
        }
      }
    });

    test("loads tag suggestions for a collection-less create form and ignores stale ones", async () => {
      expect.hasAssertions();

      const firstTags = deferred<{ tags: { name: string }[] }>();
      {
        const secondTags = deferred<{ tags: { name: string }[] }>();
        api.getTags
          .mockReturnValueOnce(firstTags.promise)
          .mockReturnValueOnce(secondTags.promise);
        {
          const { result, setSuggestions } = setup({
            selectedCollectionId: undefined,
          });

          act(() => result.current.handleDestinationCollectionChange(2));
          act(() =>
            result.current.handleDestinationCollectionChange(
              THIRD_COLLECTION_ID,
            ),
          );
          await act(async () => {
            secondTags.resolve({ tags: [makeTag({ name: "silver" })] });
            await Promise.resolve();
          });
          await waitFor(() =>
            expect(setSuggestions).toHaveBeenCalledWith(["silver"]),
          );

          await act(async () => {
            firstTags.resolve({ tags: [makeTag({ name: "stale" })] });
            await Promise.resolve();
          });

          expect(setSuggestions).toHaveBeenCalledTimes(1);
        }
      }
    });
  });
}
