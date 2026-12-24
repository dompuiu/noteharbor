import { type Mock, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import { renderHook } from "@testing-library/react";
import useTableReorder from "../../src/lib/use-table-reorder";

type ReorderNext =
  | readonly DomainTypes.Note[]
  | ((current: readonly DomainTypes.Note[]) => readonly DomainTypes.Note[]);

interface PanelReferences {
  readonly focusedRowIdRef: { current: number | undefined };
  readonly notesCollectionIdRef: { current: number | undefined };
  readonly notesRef: { current: readonly DomainTypes.Note[] };
  readonly selectedIdsRef: { current: number[] };
}

interface ReorderOptionsFixture {
  collectionId: number | undefined;
  focusRowByNoteId: Mock;
  focusedRowIdRef: { current: number | undefined };
  notes: readonly DomainTypes.Note[];
  notesCollectionIdRef: { current: number | undefined };
  notesRef: { current: readonly DomainTypes.Note[] };
  reorderRail: boolean;
  selectedIdsRef: { current: number[] };
  setActionError: Mock;
  setNotes: Mock<(next: ReorderNext) => void>;
}

interface ReorderOptionsBundle extends PanelReferences {
  options: ReorderOptionsFixture;
}

interface ReorderSetupResult extends PanelReferences {
  options: ReorderOptionsFixture;
  result: { readonly current: ReturnType<typeof useTableReorder> };
  unmount: () => void;
}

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
  ): PanelReferences {
    return {
      focusedRowIdRef: { current: 1 },
      notesCollectionIdRef: { current: 1 },
      notesRef: { current: initial },
      selectedIdsRef: { current: [] as number[] },
    };
  },
  createNotesSetter = function createNotesSetter(
    notesReference: Readonly<{ current: readonly DomainTypes.Note[] }>,
  ): Mock<(next: ReorderNext) => void> {
    return vi.fn((next: ReorderNext) => {
      if (typeof next === "function") {
        Reflect.set(notesReference, "current", next(notesReference.current));
      } else {
        Reflect.set(notesReference, "current", next);
      }
    });
  },
  createReorderOptions = function createReorderOptions(
    initial: readonly DomainTypes.Note[],
    overrides: Readonly<Record<string, unknown>>,
  ): ReorderOptionsBundle {
    const references = createPanelReferences(initial),
      options: ReorderOptionsFixture = {
        collectionId: 1,
        focusRowByNoteId: vi.fn(),
        focusedRowIdRef: references.focusedRowIdRef,
        notes: initial,
        notesCollectionIdRef: references.notesCollectionIdRef,
        notesRef: references.notesRef,
        reorderRail: true,
        selectedIdsRef: references.selectedIdsRef,
        setActionError: vi.fn(),
        setNotes: createNotesSetter(references.notesRef),
        ...overrides,
      };
    return { ...references, options };
  },
  setup = function setup(
    overrides: Readonly<Record<string, unknown>> = {},
  ): ReorderSetupResult {
    const initial = notes(),
      { options, ...references } = createReorderOptions(initial, overrides),
      { result, unmount } = renderHook(() => useTableReorder(options));
    return { ...references, options, result, unmount };
  },
  harness = { setup };

export default harness;
