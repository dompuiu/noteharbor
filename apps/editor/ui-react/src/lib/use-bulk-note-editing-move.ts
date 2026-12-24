import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import noteRowsModule from "./note-rows";

interface BulkMoveOptions {
  readonly clearSelection: () => void;
  readonly onNotesRemoved?: (noteIds: readonly number[]) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly showToast: (message: LockedReactNode) => void;
}

interface BulkMoveContext {
  readonly options: BulkMoveOptions;
}

const { dropNotesAndRenumber } = noteRowsModule,
  EMPTY_TOAST_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  removeMovedNotes = function removeMovedNotes(
    context: BulkMoveContext,
    movedIds: readonly number[],
  ): void {
    // Renumber like a delete: the backend closes the source gap, so the ID
    // Column must not keep stale values.
    context.options.setNotes((current) =>
      dropNotesAndRenumber(current, movedIds),
    );
    context.options.onNotesRemoved?.(movedIds);
  },
  // A move that stays on this table: the rows are gone, so the selection goes
  // With them, and the toast names the destination. A same-collection no-op
  // Passes no ids, so nothing leaves the table.
  createMoveStayedHandler = function createMoveStayedHandler(
    context: BulkMoveContext,
  ): (message?: LockedReactNode, movedIds?: readonly number[]) => void {
    return function handleMoveStayed(message, movedIds = []): void {
      if (movedIds.length > 0) {
        removeMovedNotes(context, movedIds);
      }
      context.options.clearSelection();
      if (message !== null && !EMPTY_TOAST_VALUES.has(message)) {
        context.options.showToast(message);
      }
    };
  },
  bulkNoteEditingMoveModule = {
    createMoveStayedHandler,
  };

export default bulkNoteEditingMoveModule;
