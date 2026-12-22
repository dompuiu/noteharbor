import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useBulkNoteEditing from "../../src/lib/use-bulk-note-editing";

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

{
  const { makeNote } = fixturesModule,
    selectedNotes = [makeNote({ id: 1 }), makeNote({ id: 2 })],
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      api.getTags.mockResolvedValue({ tags: [] });
      api.updateNotesOwned.mockResolvedValue({ notes: [] });
      api.updateNotesTags.mockResolvedValue({ notes: [] });
      vi.stubGlobal(
        "requestAnimationFrame",
        (callback: FrameRequestCallback) => {
          callback(0);
          return 1;
        },
      );
    },
    setup = function setup(overrides: Record<string, unknown> = {}) {
      const selectedIdsReference = { current: [1, 2] as number[] };
      {
        const options = {
          canMoveNotes: true,
          clearSelection: vi.fn(),
          collectionId: 1 as number | undefined,
          loadNotes: vi.fn(async () => selectedNotes),
          onNotesRemoved: vi.fn(),
          orderedNotes: selectedNotes,
          requestConfirmation: vi.fn(async () => true),
          selectedIds: [1, 2],
          selectedIdsRef: selectedIdsReference,
          selectedNotes,
          setActionError: vi.fn(),
          setNotes: vi.fn(),
          showToast: vi.fn(),
          ...overrides,
        };
        {
          const { result, unmount } = renderHook(() =>
            useBulkNoteEditing(options as never),
          );
          return {
            options,
            result,
            selectedIdsRef: selectedIdsReference,
            unmount,
          };
        }
      }
    },
    expectMoveDialogRejectsBlockedOpening =
      function expectMoveDialogRejectsBlockedOpening() {
        const blocked = setup({ canMoveNotes: false });
        act(() => blocked.result.current.openMoveForSelection());

        expect(blocked.result.current.moveRequest).toBeUndefined();

        blocked.unmount();
      },
    expectMoveRequestSlicesSelectedIds =
      function expectMoveRequestSlicesSelectedIds() {
        const { result, selectedIdsRef } = setup();
        act(() => result.current.openMoveForNote(1));

        expect(result.current.moveRequest).toStrictEqual({ noteIds: [1] });

        selectedIdsRef.current = [2, 1];
        act(() => result.current.openMoveForSelection());

        expect(result.current.moveRequest).toStrictEqual({ noteIds: [1, 2] });
      },
    openTagsPanelWithVocabulary = async function openTagsPanelWithVocabulary() {
      api.getTags.mockResolvedValueOnce({
        tags: [
          { id: 1, name: "silver" },
          { id: 2, name: "" },
        ],
      });
      const { result, options } = setup();

      act(() => result.current.openTagsPanel());
      await waitFor(() =>
        expect(result.current.tagVocabulary).toStrictEqual(["silver"]),
      );

      expect(api.getTags).toHaveBeenCalledWith(1);

      return { options, result };
    },
    expectNoWriteWithoutCollection =
      async function expectNoWriteWithoutCollection() {
        const noCollection = setup({ collectionId: undefined });
        await act(async () => {
          await noCollection.result.current.applyTags({
            add: ["a"],
            remove: [],
          });
          await noCollection.result.current.applyOwnership(true);
        });

        expect(api.updateNotesTags).not.toHaveBeenCalled();
        expect(api.updateNotesOwned).not.toHaveBeenCalled();

        noCollection.unmount();
      },
    expectNoOwnershipWriteWithoutSelection =
      async function expectNoOwnershipWriteWithoutSelection() {
        const emptySelection = setup({ selectedNotes: [] });
        await act(async () => {
          await emptySelection.result.current.applyOwnership(true);
        });

        expect(api.updateNotesOwned).not.toHaveBeenCalled();

        emptySelection.unmount();
      },
    expectRefreshFailuresReported =
      async function expectRefreshFailuresReported() {
        const { result, options } = setup({
          loadNotes: vi
            .fn()
            .mockRejectedValueOnce(new Error("tags repaint failed"))
            .mockRejectedValueOnce(new Error("ownership repaint failed")),
        });
        await act(async () => {
          await result.current.applyTags({ add: ["a"], remove: [] });
        });

        expect(options.setActionError).toHaveBeenCalledWith(
          "tags repaint failed",
        );
        expect(options.showToast).toHaveBeenCalled();

        await act(async () => {
          await result.current.applyOwnership(true);
        });

        expect(options.setActionError).toHaveBeenCalledWith(
          "ownership repaint failed",
        );
      };

  describe("useBulkNoteEditing panels and move dialog", () => {
    test("guards move dialog opening and slices the selection in table order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        expectMoveDialogRejectsBlockedOpening();
        expectMoveRequestSlicesSelectedIds();
      });
    });

    test("toggles tag and ownership panels closed", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        act(() => result.current.toggleTagsPanel());

        expect(result.current.tagsOpen).toBe(true);

        act(() => result.current.toggleTagsPanel());

        expect(result.current.tagsOpen).toBe(false);

        act(() => result.current.toggleOwnershipPanel());

        expect(result.current.ownershipOpen).toBe(true);

        act(() => result.current.toggleOwnershipPanel());

        expect(result.current.ownershipOpen).toBe(false);
      });
    });

    test("loads tag vocabulary and clears panel state when selection changes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { options, result } = await openTagsPanelWithVocabulary();

        act(() => result.current.openOwnershipPanel());

        expect(result.current.tagsOpen).toBe(false);
        expect(result.current.ownershipOpen).toBe(true);

        options.selectedIds = [1];
        act(() => result.current.openTagsPanel());
        act(() => result.current.closeOwnershipPanel());

        expect(result.current.tagsOpen).toBe(false);
      });
    });
  });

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

      await runWithSetupModule(setupTest, async () => {
        const { result, options } = setup();

        act(() => result.current.handleMoveStayed());

        expect(options.clearSelection).toHaveBeenCalledTimes(1);
        expect(options.showToast).not.toHaveBeenCalled();

        act(() => result.current.handleMoveStayed("Moved.", [1]));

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
}
