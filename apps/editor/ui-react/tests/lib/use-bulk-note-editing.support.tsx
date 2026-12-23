import type { Dispatch, RefObject, SetStateAction } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import useBulkNoteEditing from "../../src/lib/use-bulk-note-editing";

interface BulkSetupOptions {
  readonly clearSelection: unknown;
  readonly collectionId: number | undefined;
  readonly loadNotes: unknown;
  readonly onNotesRemoved?: unknown;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly requestConfirmation: unknown;
  readonly selectedIds: readonly number[];
  readonly selectedIdsRef: { readonly current: readonly number[] };
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly setActionError: unknown;
  readonly setNotes: unknown;
  readonly showToast: unknown;
}

const api = {
    getTags: vi.mocked(apiModule.getTags),
    updateNotesOwned: vi.mocked(apiModule.updateNotesOwned),
    updateNotesTags: vi.mocked(apiModule.updateNotesTags),
  },
  { makeNote } = fixturesModule,
  selectedNotes = [makeNote({ id: 1 }), makeNote({ id: 2 })],
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    api.getTags.mockResolvedValue({ tags: [] });
    api.updateNotesOwned.mockResolvedValue({ notes: [] });
    api.updateNotesTags.mockResolvedValue({ notes: [] });
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
  },
  setup = function setup(
    overrides: Readonly<Partial<Parameters<typeof useBulkNoteEditing>[0]>> = {},
  ): {
    options: BulkSetupOptions;
    result: {
      current: {
        applyOwnership: (isOwned: boolean) => Promise<void>;
        applyTags: (change: {
          readonly add: readonly string[];
          readonly remove: readonly string[];
        }) => Promise<void>;
        bulkOwnershipButtonRef: RefObject<HTMLButtonElement | null>;
        bulkTagsButtonRef: RefObject<HTMLButtonElement | null>;
        closeOwnershipPanel: () => void;
        closeTagsPanel: () => void;
        handleClearAllTags: (tagNames: readonly string[]) => Promise<void>;
        handleMoveStayed: (
          message?: LockedReactNode,
          movedIds?: readonly number[],
        ) => void;
        moveRequest: { noteIds: readonly number[] } | undefined;
        openMoveForNote: (noteId: number) => void;
        openMoveForSelection: () => void;
        openOwnershipPanel: () => void;
        openTagsPanel: () => void;
        ownershipError: string;
        ownershipOpen: boolean;
        ownershipSaving: boolean;
        setMoveRequest: Dispatch<
          SetStateAction<{ noteIds: readonly number[] } | undefined>
        >;
        tagVocabulary: readonly string[];
        tagVocabularyError: string;
        tagVocabularyLoading: boolean;
        tagsError: string;
        tagsOpen: boolean;
        tagsSaving: boolean;
        toggleOwnershipPanel: () => void;
        toggleTagsPanel: () => void;
      };
    };
    selectedIdsRef: { current: number[] };
    unmount: () => void;
  } {
    const selectedIdsReference = { current: [1, 2] as number[] };
    {
      const options = {
        canMoveNotes: true,
        clearSelection: vi.fn(),
        collectionId: 1 as number | undefined,
        loadNotes: vi.fn(async () => {
          await Promise.resolve();
          return selectedNotes;
        }),
        onNotesRemoved: vi.fn(),
        orderedNotes: selectedNotes,
        requestConfirmation: vi.fn(async () => {
          await Promise.resolve();
          return true;
        }),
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
          useBulkNoteEditing(options),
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
    function expectMoveDialogRejectsBlockedOpening(): void {
      const blocked = setup({ canMoveNotes: false });
      act(() => {
        blocked.result.current.openMoveForSelection();
      });

      expect(blocked.result.current.moveRequest).toBeUndefined();

      blocked.unmount();
    },
  expectMoveRequestSlicesSelectedIds =
    function expectMoveRequestSlicesSelectedIds(): void {
      const { result, selectedIdsRef } = setup();
      act(() => {
        result.current.openMoveForNote(1);
      });

      expect(result.current.moveRequest).toStrictEqual({ noteIds: [1] });

      selectedIdsRef.current = [2, 1];
      act(() => {
        result.current.openMoveForSelection();
      });

      expect(result.current.moveRequest).toStrictEqual({ noteIds: [1, 2] });
    },
  openTagsPanelWithVocabulary =
    async function openTagsPanelWithVocabulary(): Promise<{
      options: BulkSetupOptions;
      result: ReturnType<typeof setup>["result"];
    }> {
      api.getTags.mockResolvedValueOnce({
        tags: [
          { id: 1, name: "silver" },
          { id: 2, name: "" },
        ],
      });
      const { result, options } = setup();

      act(() => {
        result.current.openTagsPanel();
      });
      await waitFor(() => {
        expect(result.current.tagVocabulary).toStrictEqual(["silver"]);
      });

      expect(api.getTags).toHaveBeenCalledWith(1);

      return { options, result };
    },
  expectNoWriteWithoutCollection =
    async function expectNoWriteWithoutCollection(): Promise<void> {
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
    async function expectNoOwnershipWriteWithoutSelection(): Promise<void> {
      const emptySelection = setup({ selectedNotes: [] });
      await act(async () => {
        await emptySelection.result.current.applyOwnership(true);
      });

      expect(api.updateNotesOwned).not.toHaveBeenCalled();

      emptySelection.unmount();
    },
  expectRefreshFailuresReported =
    async function expectRefreshFailuresReported(): Promise<void> {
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
    },
  useBulkNoteEditingSupport = {
    expectMoveDialogRejectsBlockedOpening,
    expectMoveRequestSlicesSelectedIds,
    expectNoOwnershipWriteWithoutSelection,
    expectNoWriteWithoutCollection,
    expectRefreshFailuresReported,
    openTagsPanelWithVocabulary,
    setup,
    setupTest,
  };

export default useBulkNoteEditingSupport;
