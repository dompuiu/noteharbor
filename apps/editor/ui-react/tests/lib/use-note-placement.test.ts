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

const { api } = vi.hoisted(() => {
  const returnValue = {
    api: {
      getNotes: vi.fn(),
      getTags: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/api", () => ({ default: api }));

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
});
