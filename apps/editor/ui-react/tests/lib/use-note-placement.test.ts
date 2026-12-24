import { act, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import placementSupport from "./use-note-placement.support";
import runWithSetupModule from "../support/run-with-setup";

var {
  CURRENT_DESTINATION_NOTE_ID,
  STALE_NOTE_ID,
  rejectNotesLoad,
  resolveNotesLoad,
  setup,
  setupStaleNoteRequests,
  setupTest,
} = placementSupport;

interface PlacementView {
  readonly current: {
    readonly destinationNotesError: string;
    readonly otherNotes: readonly { readonly id: number }[];
  };
}

const { api } = vi.hoisted(() => {
    const returnValue = {
      api: {
        getNotes: vi.fn(),
        getTags: vi.fn(),
      },
    };
    return returnValue;
  }),
  exerciseRestoredSourcePosition =
    function exerciseRestoredSourcePosition(): void {
      const { result } = setup();

      act(() => {
        result.current.handleDestinationCollectionChange(1);
      });

      expect(result.current.destinationNotesLoading).toBe(false);
      expect(result.current.destinationNotesError).toBe("");
      expect(result.current.positionMode).toBe("before");
      expect(api.getNotes).not.toHaveBeenCalled();
    },
  expectCurrentOtherNoteList = function expectCurrentOtherNoteList(
    view: PlacementView,
  ): void {
    expect(view.current.otherNotes.map((note) => note.id)).toStrictEqual([
      CURRENT_DESTINATION_NOTE_ID,
    ]);
  },
  expectDestinationLoadError = async function expectDestinationLoadError(
    view: PlacementView,
  ): Promise<void> {
    await waitFor(() => {
      expect(view.current.destinationNotesError).toBe(
        "Could not load this collection’s notes.",
      );
    });
  },
  exerciseStaleLoadReplies =
    async function exerciseStaleLoadReplies(): Promise<void> {
      const { first, result, second, setError } = setupStaleNoteRequests();

      expect(result.current.destinationNotesLoading).toBe(true);

      await resolveNotesLoad(second, CURRENT_DESTINATION_NOTE_ID);
      await waitFor(() => {
        expect(result.current.destinationNotesLoading).toBe(false);
      });

      expectCurrentOtherNoteList(result);

      await resolveNotesLoad(first, STALE_NOTE_ID);

      expectCurrentOtherNoteList(result);

      expect(setError).not.toHaveBeenCalled();
    },
  exerciseStaleRejection =
    async function exerciseStaleRejection(): Promise<void> {
      const {
        first: stale,
        result,
        second: current,
        setError,
      } = setupStaleNoteRequests();

      await rejectNotesLoad(current, "load failed");
      await expectDestinationLoadError(result);

      expect(setError).toHaveBeenCalledWith("load failed");

      await rejectNotesLoad(stale, "stale failure");

      expect(setError).toHaveBeenCalledTimes(1);
    },
  registerRestoredPositionTest = function registerRestoredPositionTest(): void {
    test("switching back to the source collection restores the initial position", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseRestoredSourcePosition);
    });
  },
  registerStaleLoadTest = function registerStaleLoadTest(): void {
    test("loads another collection's notes and ignores stale replies", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseStaleLoadReplies);
    });
  },
  registerStaleRejectionTest = function registerStaleRejectionTest(): void {
    test("reports the current failure and ignores a stale rejection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseStaleRejection);
    });
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useNotePlacement destination changes", () => {
  registerRestoredPositionTest();
  registerStaleLoadTest();
  registerStaleRejectionTest();
});
