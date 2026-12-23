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
});

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useBulkNoteEditing writes", () => {
  test("ignores empty writes and reports refresh failures after success", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await expectNoWriteWithoutCollection();
      await expectNoOwnershipWriteWithoutSelection();
      await expectRefreshFailuresReported();
    });
  });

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

  test("handles moved rows, clears selection, and announces", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("clears all tags only when confirmation leaves the selection unchanged", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, selectedIdsRef } = setup();

      selectedIdsRef.current = [2];
      await act(async () => {
        await result.current.handleClearAllTags(["silver"]);
      });

      expect(api.updateNotesTags).not.toHaveBeenCalled();

      selectedIdsRef.current = [1, 2];
      await act(async () => {
        await result.current.handleClearAllTags(["silver"]);
      });

      expect(api.updateNotesTags).toHaveBeenCalledWith({
        add: [],
        collectionId: 1,
        noteIds: [1, 2],
        remove: ["silver"],
      });
    });
  });
});
