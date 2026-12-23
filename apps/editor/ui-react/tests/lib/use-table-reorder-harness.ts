import { type Mock, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import type { RefObject } from "react";
import fixturesModule from "../support/fixtures";
import { renderHook } from "@testing-library/react";
import useTableReorder from "../../src/lib/use-table-reorder";

const { makeNote } = fixturesModule,
  notes = function notes(): DomainTypes.Note[] {
    return [
      makeNote({ display_order: 1, id: 1 }),
      makeNote({ display_order: 2, id: 2 }),
      makeNote({ display_order: 3, id: 3 }),
    ];
  },
  createPanelReferences = function createPanelReferences(
    initial: readonly DomainTypes.Note[],
  ): {
    focusedRowIdRef: { current: number | undefined };
    notesCollectionIdRef: { current: number | undefined };
    notesRef: { current: readonly DomainTypes.Note[] };
    selectedIdsRef: { current: number[] };
  } {
    return {
      focusedRowIdRef: { current: 1 },
      notesCollectionIdRef: { current: 1 },
      notesRef: { current: initial },
      selectedIdsRef: { current: [] as number[] },
    };
  },
  createReorderOptions = function createReorderOptions(
    initial: readonly DomainTypes.Note[],
    overrides: Readonly<Record<string, unknown>>,
  ): {
    focusedRowIdRef: { current: number | undefined };
    notesCollectionIdRef: { current: number | undefined };
    notesRef: { current: readonly DomainTypes.Note[] };
    options: {
      collectionId: number | undefined;
      focusRowByNoteId: Mock;
      focusedRowIdRef: { current: number | undefined };
      notes: readonly DomainTypes.Note[];
      notesCollectionIdRef: { current: number | undefined };
      notesRef: { current: readonly DomainTypes.Note[] };
      reorderRail: boolean;
      selectedIdsRef: { current: number[] };
      setActionError: Mock;
      setNotes: Mock<
        (
          next:
            | readonly DomainTypes.Note[]
            | ((
                current: readonly DomainTypes.Note[],
              ) => readonly DomainTypes.Note[]),
        ) => void
      >;
    };
    selectedIdsRef: { current: number[] };
  } {
    const { focusedRowIdRef, notesCollectionIdRef, notesRef, selectedIdsRef } =
        createPanelReferences(initial),
      options = {
        collectionId: 1 as number | undefined,
        focusRowByNoteId: vi.fn(),
        focusedRowIdRef,
        notes: initial,
        notesCollectionIdRef,
        notesRef,
        reorderRail: true,
        selectedIdsRef,
        setActionError: vi.fn(),
        setNotes: vi.fn(
          (
            next:
              | readonly DomainTypes.Note[]
              | ((
                  current: readonly DomainTypes.Note[],
                ) => readonly DomainTypes.Note[]),
          ) => {
            if (typeof next === "function") {
              notesRef.current = next(notesRef.current);
            } else {
              notesRef.current = next;
            }
          },
        ),
        ...overrides,
      };

    return {
      focusedRowIdRef,
      notesCollectionIdRef,
      notesRef,
      options,
      selectedIdsRef,
    };
  },
  setup = function setup(overrides: Readonly<Record<string, unknown>> = {}): {
    focusedRowIdRef: { current: number | undefined };
    notesCollectionIdRef: { current: number | undefined };
    notesRef: { current: readonly DomainTypes.Note[] };
    options: {
      collectionId: number | undefined;
      focusRowByNoteId: Mock;
      focusedRowIdRef: { current: number | undefined };
      notes: readonly DomainTypes.Note[];
      notesCollectionIdRef: { current: number | undefined };
      notesRef: { current: readonly DomainTypes.Note[] };
      reorderRail: boolean;
      selectedIdsRef: { current: number[] };
      setActionError: Mock;
      setNotes: Mock<
        (
          next:
            | readonly DomainTypes.Note[]
            | ((
                current: readonly DomainTypes.Note[],
              ) => readonly DomainTypes.Note[]),
        ) => void
      >;
    };
    result: {
      current: {
        announceReorderBlock: (message: string | undefined) => void;
        canReorder: boolean;
        handleKeyboardReorder: (direction: number) => void;
        handleReorder: (
          draggedNoteId: number | undefined,
          targetNoteId: number | undefined,
          placement: "before" | "after",
        ) => Promise<void>;
        handleRowReorder: (noteId: number, direction: number) => void;
        handleSelectionReorder: (direction: number) => void;
        handleUndoReorder: () => void;
        reorderAnnouncement: string;
        reorderLoading: boolean;
        reorderSaveInFlightRef: RefObject<boolean>;
        reorderUndo:
          | {
              readonly committedIds: readonly number[];
              readonly noteId: number;
              readonly position: number;
              readonly previousNotes: readonly DomainTypes.Note[];
            }
          | undefined;
        reorderUndoAvailable: boolean;
      };
    };
    selectedIdsRef: { current: number[] };
    unmount: () => void;
  } {
    const initial = notes(),
      {
        focusedRowIdRef,
        notesCollectionIdRef,
        notesRef,
        options,
        selectedIdsRef,
      } = createReorderOptions(initial, overrides),
      { result, unmount } = renderHook(() => useTableReorder(options));

    return {
      focusedRowIdRef,
      notesCollectionIdRef,
      notesRef,
      options,
      result,
      selectedIdsRef,
      unmount,
    };
  },
  harness = { setup };

export default harness;
