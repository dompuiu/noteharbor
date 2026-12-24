import type { Dispatch, SetStateAction } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import useBulkNoteEditing from "../../src/lib/use-bulk-note-editing";

type BulkSetupOptions = Parameters<typeof useBulkNoteEditing>[0];
interface BulkSetupResult {
  readonly options: BulkSetupOptions;
  readonly result: {
    readonly current: {
      readonly applyOwnership: (isOwned: boolean) => Promise<void>;
      readonly applyTags: (change: {
        readonly add: readonly string[];
        readonly remove: readonly string[];
      }) => Promise<void>;
      readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
      readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
      readonly closeOwnershipPanel: () => void;
      readonly closeTagsPanel: () => void;
      readonly handleClearAllTags: (
        tagNames: readonly string[],
      ) => Promise<void>;
      readonly handleMoveStayed: (
        message?: LockedReactNode,
        movedIds?: readonly number[],
      ) => void;
      readonly moveRequest: { noteIds: readonly number[] } | undefined;
      readonly openMoveForNote: (noteId: number) => void;
      readonly openMoveForSelection: () => void;
      readonly openOwnershipPanel: () => void;
      readonly openTagsPanel: () => void;
      readonly ownershipError: string;
      readonly ownershipOpen: boolean;
      readonly ownershipSaving: boolean;
      readonly setMoveRequest: Dispatch<
        SetStateAction<{ noteIds: readonly number[] } | undefined>
      >;
      readonly tagVocabulary: readonly string[];
      readonly tagVocabularyError: string;
      readonly tagVocabularyLoading: boolean;
      readonly tagsError: string;
      readonly tagsOpen: boolean;
      readonly tagsSaving: boolean;
      readonly toggleOwnershipPanel: () => void;
      readonly toggleTagsPanel: () => void;
    };
  };
  readonly selectedIdsRef: { current: number[] };
  readonly unmount: () => void;
}
interface TagsPanelVocabularyResult {
  readonly options: BulkSetupOptions;
  readonly result: BulkSetupResult["result"];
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
  tagsVocabularyFixture = [
    { id: 1, name: "silver" },
    { id: 2, name: "" },
  ],
  makeLoadNotesMock = function makeLoadNotesMock(): () => Promise<
    readonly DomainTypes.Note[]
  > {
    return vi.fn(async () => {
      await Promise.resolve();
      return selectedNotes;
    });
  },
  makeConfirmMock = function makeConfirmMock(): () => Promise<boolean> {
    return vi.fn(async () => {
      await Promise.resolve();
      return true;
    });
  },
  makeBaseOptions = function makeBaseOptions(selectedIdsReference: {
    readonly current: readonly number[];
  }): BulkSetupOptions {
    return {
      canMoveNotes: true,
      clearSelection: vi.fn<() => void>(),
      collectionId: 1,
      loadNotes: makeLoadNotesMock(),
      onNotesRemoved: vi.fn<(noteIds: readonly number[]) => void>(),
      orderedNotes: selectedNotes,
      requestConfirmation: makeConfirmMock(),
      selectedIds: [1, 2],
      selectedIdsRef: selectedIdsReference,
      selectedNotes,
      setActionError: vi.fn<(message: string) => void>(),
      setNotes: vi.fn<BulkSetupOptions["setNotes"]>(),
      showToast: vi.fn<BulkSetupOptions["showToast"]>(),
    };
  },
  makeOptions = function makeOptions(
    overrides: Readonly<Partial<Parameters<typeof useBulkNoteEditing>[0]>>,
    selectedIdsReference: { readonly current: readonly number[] },
  ): BulkSetupOptions {
    return { ...makeBaseOptions(selectedIdsReference), ...overrides };
  },
  setup = function setup(
    overrides: Readonly<Partial<Parameters<typeof useBulkNoteEditing>[0]>> = {},
  ): BulkSetupResult {
    const selectedIdsReference = { current: [1, 2] as number[] },
      options = makeOptions(overrides, selectedIdsReference),
      { result, unmount } = renderHook(() => useBulkNoteEditing(options));
    return {
      options,
      result,
      selectedIdsRef: selectedIdsReference,
      unmount,
    };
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
    async function openTagsPanelWithVocabulary(): Promise<TagsPanelVocabularyResult> {
      api.getTags.mockResolvedValueOnce({ tags: tagsVocabularyFixture });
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
  failingLoadNotesMock = function failingLoadNotesMock(): () => Promise<
    readonly DomainTypes.Note[]
  > {
    return vi
      .fn()
      .mockRejectedValueOnce(new Error("tags repaint failed"))
      .mockRejectedValueOnce(new Error("ownership repaint failed"));
  },
  expectRefreshFailuresReported =
    async function expectRefreshFailuresReported(): Promise<void> {
      const { result, options } = setup({ loadNotes: failingLoadNotesMock() });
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
