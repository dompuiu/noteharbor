import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import setupModule from "./use-table-reorder-harness";

const { api, LAST_NOTE_ID, REORDER_SAVE_DEBOUNCE_MS } = vi.hoisted(() => {
    const returnValue = {
      LAST_NOTE_ID: 3,
      REORDER_SAVE_DEBOUNCE_MS: 250,
      api: {
        reorderNotes: vi.fn(),
      },
    };
    return returnValue;
  }),
  advanceTimers = async function advanceTimers(): Promise<void> {
    await act(async () => {
      vi.advanceTimersByTime(REORDER_SAVE_DEBOUNCE_MS);
      await Promise.resolve();
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      reorderNotes: api.reorderNotes,
    },
  };
  return returnValue;
});

{
  const { setup } = setupModule,
    { makeNote } = fixturesModule,
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      api.reorderNotes.mockImplementation(async (ids: readonly number[]) => {
        await Promise.resolve();
        return {
          notes: ids.map((id, index) =>
            makeNote({ display_order: index + 1, id }),
          ),
        };
      });
    },
    verifyKeyboardUnmount = function verifyKeyboardUnmount(): void {
      vi.useFakeTimers();
      const { result, unmount, notesRef } = setup();
      act(() => {
        result.current.handleKeyboardReorder(1);
      });

      expect(notesRef.current.map((note) => note.id)).toStrictEqual([
        2,
        1,
        LAST_NOTE_ID,
      ]);

      unmount();

      expect(api.reorderNotes).toHaveBeenCalledWith([2, 1, LAST_NOTE_ID], 1);
    },
    verifyDebouncedBurst =
      async function verifyDebouncedBurst(): Promise<void> {
        vi.useFakeTimers();
        const { result, options } = setup();
        act(() => {
          result.current.handleKeyboardReorder(1);
        });
        await advanceTimers();

        expect(api.reorderNotes).toHaveBeenCalledWith([2, 1, LAST_NOTE_ID], 1);
        expect(options.setNotes).toHaveBeenCalled();

        act(() => {
          vi.advanceTimersByTime(0);
        });

        expect(result.current.reorderAnnouncement).toBe(
          "Moved to position 2 of 3",
        );
      },
    verifyRollbackBurst = async function verifyRollbackBurst(): Promise<void> {
      vi.useFakeTimers();
      const error = new Error("save failed");
      api.reorderNotes.mockRejectedValueOnce(error);
      {
        const { result, options, notesRef } = setup();
        act(() => {
          result.current.handleKeyboardReorder(1);
        });
        await advanceTimers();

        expect(notesRef.current.map((note) => note.id)).toStrictEqual([
          1,
          2,
          LAST_NOTE_ID,
        ]);

        expect(options.setActionError).toHaveBeenCalledWith("save failed");
      }
    },
    verifyDragCommit = async function verifyDragCommit(): Promise<void> {
      const { result } = setup();
      await act(async () => {
        await result.current.handleReorder(1, LAST_NOTE_ID, "after");
      });

      expect(api.reorderNotes).toHaveBeenCalledWith([2, LAST_NOTE_ID, 1], 1);

      await act(async () => {
        await Promise.resolve();
      });
      await act(async () => {
        await result.current.handleReorder(LAST_NOTE_ID, 1, "after");
      });

      expect(api.reorderNotes).toHaveBeenLastCalledWith(
        [2, 1, LAST_NOTE_ID],
        1,
      );
    },
    verifySelectionReorder = function verifySelectionReorder(): void {
      const { result, selectedIdsRef } = setup();
      selectedIdsRef.current = [1, 2];
      act(() => {
        result.current.handleSelectionReorder(1);
      });

      expect(api.reorderNotes).toHaveBeenCalledWith([LAST_NOTE_ID, 1, 2], 1);

      api.reorderNotes.mockClear();
      selectedIdsRef.current = [1, 2, LAST_NOTE_ID];
      act(() => {
        result.current.handleSelectionReorder(-1);
      });

      expect(api.reorderNotes).not.toHaveBeenCalled();
    };

  describe("useTableReorder persistence 1", () => {
    test("saves a keyboard burst on unmount", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyKeyboardUnmount);
    });

    test("flushes a keyboard burst after the debounce and records undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyDebouncedBurst);
    });

    test("rolls back a failed keyboard save and drops queued moves", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyRollbackBurst);
    });
  });

  describe("useTableReorder persistence 2", () => {
    test("commits a dragged order immediately", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyDragCommit);
    });

    test("moves selection runs and skips blocked runs", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifySelectionReorder);
    });
  });
}
