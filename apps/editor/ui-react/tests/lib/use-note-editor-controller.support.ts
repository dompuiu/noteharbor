import { type Mock, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "../../src/lib/table-route";
import type DomainTypes from "../../src/types/domain";
import type { RefObject } from "react";
import type { SaveSuccessResult } from "../../src/lib/note-form";
import fixturesModule from "../support/fixtures";
import useNoteEditorController from "../../src/lib/use-note-editor-controller";

interface ControllerBaseOptions {
  confirmOpenRef: { current: boolean };
  currentRoute: TableRoute;
  deferredRowFocusNoteIdRef: { current: undefined };
  editorCloseFocusRef: { current: undefined };
  editorOverlayRef: { current: HTMLElement };
  handleDeleteNote: Mock<() => Promise<boolean>>;
  isNewCollection: boolean;
  lastRowFocusNoteIdRef: { current: undefined };
  navigateToTableRoute: Mock;
  notes: readonly DomainTypes.Note[];
  orderedNotes: readonly DomainTypes.Note[];
  requestConfirmation: Mock<() => Promise<boolean>>;
}

interface ControllerOptions extends ControllerBaseOptions {
  setActionError: Mock;
  setNotes: Mock;
  setSelectedIds: Mock;
  showToast: Mock;
  slideshowNotes: never[];
  slideshowRoute: Mock<
    (
      noteId: number | undefined,
      overrides?: Readonly<Partial<TableRoute>>,
    ) => TableRouteInput
  >;
  slideshowRouteActive: boolean;
}

interface ControllerResult {
  current: {
    closeEditor: () => void;
    closeEditorRef: RefObject<(() => void) | undefined>;
    createPositionMode: "before" | "end" | "after";
    createPositionReferenceId: number | undefined;
    creatingNote: boolean;
    currentEditingNotePosition: number | undefined;
    editingNoteId: number | undefined;
    editorOverlayOpen: boolean;
    guardEditorExit: (action: () => void) => void;
    handleAddBeforeEditingNote: () => void;
    handleDeleteEditingNote: () => Promise<void>;
    handleEditorDirtyChange: (isDirty: boolean) => void;
    handleEditorImagePreviewChange: (isOpen: boolean) => void;
    handleSaveEditedNote: (result: SaveSuccessResult) => void;
    jumpEditorToPosition: (position: number) => void;
    navigateToAdjacentEdit: (nextNoteId?: number) => void;
    nextEditingNoteId: number | undefined;
    openCreateNote: () => void;
    openCreateNoteAfter: (referenceNoteId: number) => void;
    openCreateNoteBefore: (referenceNoteId: number) => void;
    openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
    openEditor: (noteId: number) => void;
    previousEditingNoteId: number | undefined;
    resetEditorOverlayScroll: () => void;
    totalNotesInEditorList: number;
  };
}

interface ControllerSetup {
  note: DomainTypes.Note;
  options: ControllerOptions;
  result: ControllerResult;
  unmount: () => void;
}

interface SaveEditedNoteArguments {
  readonly collection: DomainTypes.Collection | undefined;
  readonly note: DomainTypes.Note;
  readonly reordered: readonly DomainTypes.Note[] | undefined;
  readonly result: {
    readonly current: {
      readonly handleSaveEditedNote: (result: SaveSuccessResult) => void;
    };
  };
}

const { makeCollection, makeNote } = fixturesModule,
  { emptyTableRoute } = tableRouteModule,
  OUT_OF_RANGE_EDITOR_POSITION = 99,
  route = function route(
    overrides: Readonly<Partial<TableRoute>> = {},
  ): TableRoute {
    return { ...emptyTableRoute(), ...overrides };
  },
  makeTrueAsyncMock = function makeTrueAsyncMock(): Mock<
    () => Promise<boolean>
  > {
    return vi.fn(async () => {
      await Promise.resolve();
      return true;
    });
  },
  makeSlideshowRoute = function makeSlideshowRoute(
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ): TableRouteInput {
    const returnValue: TableRouteInput = {
      kind: "slideshow",
      noteId,
      ...overrides,
    };
    return returnValue;
  },
  makeRouteOptions = function makeRouteOptions(
    currentRoute: TableRoute,
    notes: readonly DomainTypes.Note[],
  ): ControllerBaseOptions {
    return {
      confirmOpenRef: { current: false },
      currentRoute,
      deferredRowFocusNoteIdRef: { current: undefined },
      editorCloseFocusRef: { current: undefined },
      editorOverlayRef: { current: document.createElement("section") },
      handleDeleteNote: makeTrueAsyncMock(),
      isNewCollection: false,
      lastRowFocusNoteIdRef: { current: undefined },
      navigateToTableRoute: vi.fn(),
      notes,
      orderedNotes: notes,
      requestConfirmation: makeTrueAsyncMock(),
    };
  },
  makeOptions = function makeOptions(
    currentRoute: TableRoute,
    notes: readonly DomainTypes.Note[],
    overrides: Readonly<Record<string, unknown>>,
  ): ControllerOptions {
    return {
      ...makeRouteOptions(currentRoute, notes),
      setActionError: vi.fn(),
      setNotes: vi.fn(),
      setSelectedIds: vi.fn(),
      showToast: vi.fn(),
      slideshowNotes: [],
      slideshowRoute: vi.fn(makeSlideshowRoute),
      slideshowRouteActive: false,
      ...overrides,
    };
  },
  setup = function setup(
    currentRoute: TableRoute,
    overrides: Readonly<Record<string, unknown>> = {},
  ): ControllerSetup {
    const note = makeNote({ collection_id: 1, id: 1 }),
      notes = [note],
      options = makeOptions(currentRoute, notes, overrides),
      { result, unmount } = renderHook(() => useNoteEditorController(options));
    return { note, options, result, unmount };
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
  },
  saveEditedNote = function saveEditedNote({
    collection,
    note,
    reordered,
    result,
  }: SaveEditedNoteArguments): void {
    act(() => {
      result.current.handleSaveEditedNote({
        collection,
        intent: "return",
        note,
        reorderedNotes: reordered,
      });
    });
  },
  expectFilterSelectionApplied =
    function expectFilterSelectionApplied(options: {
      readonly setSelectedIds: {
        readonly mock: {
          readonly calls: readonly (readonly unknown[])[];
        };
      };
    }): void {
      const filterSelection = options.setSelectedIds.mock.calls[0]?.[0];

      if (typeof filterSelection === "function") {
        expect(
          Reflect.apply(filterSelection, undefined, [[1, 2]]),
        ).toStrictEqual([2]);
      }
    },
  expectAppendedNotes = function expectAppendedNotes(
    options: {
      readonly setNotes: {
        readonly mock: {
          readonly calls: readonly (readonly unknown[])[];
        };
      };
    },
    reordered: DomainTypes.Note,
  ): void {
    const appendNotes = options.setNotes.mock.calls.at(-1)?.[0];

    if (typeof appendNotes === "function") {
      expect(
        Reflect.apply(appendNotes, undefined, [[makeNote({ id: 9 })]]),
      ).toStrictEqual([makeNote({ id: 9 }), reordered]);
    }
  },
  useNoteEditorControllerSupport = {
    OUT_OF_RANGE_EDITOR_POSITION,
    expectAppendedNotes,
    expectFilterSelectionApplied,
    makeCollection,
    makeNote,
    route,
    saveEditedNote,
    setup,
    setupTest,
  };

export default useNoteEditorControllerSupport;
