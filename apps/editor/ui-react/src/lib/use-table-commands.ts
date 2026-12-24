import type DomainTypes from "../types/domain";

interface DeleteFocus {
  readonly rowNoteId: number | undefined;
  readonly emptiesView: boolean;
}

interface FocusCursor {
  readonly requestFocus: (
    noteId: number,
    options: { readonly after?: () => void; readonly selector: string },
  ) => void;
}

interface UseTableCommandsOptions {
  readonly activeNoteId: number | undefined;
  readonly cursor: FocusCursor;
  readonly deferredAnchorFocusRef: LockedReferenceObject<boolean>;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
    readonly reset: () => void;
  } | null>;
  readonly focusTableAnchor: () => void;
  readonly moveCursorFocus: (
    offset: number,
    options: {
      readonly onAfterFocus?: (noteId: number) => void;
      readonly onBeforeFirst: () => void;
    },
  ) => void;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly pageCursor: (
    direction: number,
    options: { readonly onAfterFocus?: (noteId: number) => void },
  ) => void;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
}

interface TableCommandsResult {
  readonly bulkBarExitNoteId: () => number | undefined;
  readonly focusRowActionsButtonByNoteId: (noteId: number | undefined) => void;
  readonly focusRowCheckboxByNoteId: (noteId: number | undefined) => void;
  readonly landFocusAfterDelete: (focus: DeleteFocus) => void;
  readonly moveRowFocus: (
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  readonly pageTable: (
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
}

const landFocusAfterDeleteFor = function landFocusAfterDeleteFor(
    options: UseTableCommandsOptions,
    focus: DeleteFocus,
  ): void {
    if (focus.rowNoteId !== undefined) {
      Reflect.set(
        options.deferredRowFocusNoteIdRef,
        "current",
        focus.rowNoteId,
      );
    } else if (focus.emptiesView) {
      Reflect.set(options.deferredAnchorFocusRef, "current", true);
    }
  },
  // The row a bar exit returns to: the live keyboard cursor when it still
  // Exists, otherwise the row selected most recently (the end of the
  // Selection array, which is also the checkbox the user touched last).
  bulkBarExitNoteIdFor = function bulkBarExitNoteIdFor(
    options: UseTableCommandsOptions,
  ): number | undefined {
    if (
      options.activeNoteId !== undefined &&
      options.orderedNotes.some((note) => note.id === options.activeNoteId)
    ) {
      return options.activeNoteId;
    }
    return options.selectedIdsRef.current.at(-1) ?? undefined;
  },
  focusRowControlByNoteId = function focusRowControlByNoteId(
    options: UseTableCommandsOptions,
    noteId: number | undefined,
    selector: string,
  ): void {
    if (
      noteId === undefined ||
      options.orderedNotes.every((note) => note.id !== noteId)
    ) {
      options.focusTableAnchor();
      return;
    }
    // A mounted row focuses its control at once; a virtualized one scrolls in
    // And lets the row ref callback finish the focus when it mounts.
    options.cursor.requestFocus(noteId, { selector });
  },
  focusRowCheckboxFor = function focusRowCheckboxFor(
    options: UseTableCommandsOptions,
    noteId: number | undefined,
  ): void {
    focusRowControlByNoteId(options, noteId, 'input[type="checkbox"]');
  },
  focusRowActionsFor = function focusRowActionsFor(
    options: UseTableCommandsOptions,
    noteId: number | undefined,
  ): void {
    focusRowControlByNoteId(options, noteId, 'button[aria-haspopup="menu"]');
  },
  moveRowFocusFor = function moveRowFocusFor(
    options: UseTableCommandsOptions,
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ): void {
    options.moveCursorFocus(offset, {
      onAfterFocus,
      onBeforeFirst: () => options.filterBarRef.current?.focus(),
    });
  },
  pageTableFor = function pageTableFor(
    options: UseTableCommandsOptions,
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ): void {
    options.pageCursor(direction, { onAfterFocus });
  },
  // The filter, focus and paging commands the screen's chrome calls. Each one
  // Keeps its existing contract: Reset view leaves the column choice alone, a
  // Delete asks the next list to land the cursor, and a bar exit falls back to
  // The selection when no row cursor is painted.
  buildTableCommandsResult = function buildTableCommandsResult(
    options: UseTableCommandsOptions,
  ): TableCommandsResult {
    return {
      bulkBarExitNoteId: bulkBarExitNoteIdFor.bind(undefined, options),
      focusRowActionsButtonByNoteId: focusRowActionsFor.bind(
        undefined,
        options,
      ),
      focusRowCheckboxByNoteId: focusRowCheckboxFor.bind(undefined, options),
      landFocusAfterDelete: landFocusAfterDeleteFor.bind(undefined, options),
      moveRowFocus: moveRowFocusFor.bind(undefined, options),
      pageTable: pageTableFor.bind(undefined, options),
    };
  },
  useTableCommands = function useTableCommands(
    options: UseTableCommandsOptions,
  ): TableCommandsResult {
    return buildTableCommandsResult(options);
  };

export default useTableCommands;
