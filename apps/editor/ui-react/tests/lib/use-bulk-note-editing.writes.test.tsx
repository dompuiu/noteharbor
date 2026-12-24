import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useBulkNoteEditingSupport from "./use-bulk-note-editing.support";

var {
  expectNoOwnershipWriteWithoutSelection,
  expectNoWriteWithoutCollection,
  expectRefreshFailuresReported,
  setup,
  setupTest,
} = useBulkNoteEditingSupport;

const { api } = vi.hoisted(() => {
    const returnValue = {
      api: {
        getTags: vi.fn(),
        updateNotesOwned: vi.fn(),
        updateNotesTags: vi.fn(),
      },
    };
    return returnValue;
  }),
  runClearAllTags = async function runClearAllTags(
    result: {
      readonly current: {
        readonly handleClearAllTags: (
          tagNames: readonly string[],
        ) => Promise<void>;
      };
    },
    tagNames: readonly string[],
  ): Promise<void> {
    await act(async () => {
      await result.current.handleClearAllTags(tagNames);
    });
  },
  exerciseMovedRows = function exerciseMovedRows(): void {
    const { result, options } = setup();

    act(() => {
      result.current.handleMoveStayed();
    });

    expect(options.clearSelection).toHaveBeenCalledTimes(1);
    expect(options.showToast).not.toHaveBeenCalled();

    act(() => {
      result.current.handleMoveStayed("Moved.", [1]);
    });

    expect(options.onNotesRemoved).toHaveBeenCalledWith([1]);
    expect(options.setNotes).toHaveBeenCalled();
    expect(options.showToast).toHaveBeenCalledWith("Moved.");
  },
  exerciseClearAllTagsGuard =
    async function exerciseClearAllTagsGuard(): Promise<void> {
      const { result, selectedIdsRef } = setup();

      selectedIdsRef.current = [2];
      await runClearAllTags(result, ["silver"]);

      expect(api.updateNotesTags).not.toHaveBeenCalled();

      selectedIdsRef.current = [1, 2];
      await runClearAllTags(result, ["silver"]);

      expect(api.updateNotesTags).toHaveBeenCalledWith({
        add: [],
        collectionId: 1,
        noteIds: [1, 2],
        remove: ["silver"],
      });
    },
  registerEmptyWriteTest = function registerEmptyWriteTest(): void {
    test("ignores empty writes and reports refresh failures after success", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await expectNoWriteWithoutCollection();
        await expectNoOwnershipWriteWithoutSelection();
        await expectRefreshFailuresReported();
      });
    });
  },
  registerEmptyTagWriteTest = function registerEmptyTagWriteTest(): void {
    test("ignores empty tag writes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();
        await act(async () => {
          await result.current.applyTags({ add: [], remove: [] });
          await result.current.handleClearAllTags([]);
        });

        expect(api.updateNotesTags).not.toHaveBeenCalled();
      });
    });
  },
  registerMovedRowsTest = function registerMovedRowsTest(): void {
    test("handles moved rows, clears selection, and announces", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseMovedRows);
    });
  },
  registerClearAllTagsTest = function registerClearAllTagsTest(): void {
    test("clears all tags only when confirmation leaves the selection unchanged", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseClearAllTagsGuard);
    });
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useBulkNoteEditing writes", () => {
  registerEmptyWriteTest();
  registerEmptyTagWriteTest();
  registerMovedRowsTest();
  registerClearAllTagsTest();
});
