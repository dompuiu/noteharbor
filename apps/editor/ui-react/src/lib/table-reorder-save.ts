import type DomainTypes from "../types/domain";
import type { ReorderSession } from "./use-table-reorder-session";
import tableReorderSaverModule from "./table-reorder-saver";

interface ReorderSaverOptions {
  readonly collectionId: number | undefined;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly session: ReorderSession;
}

interface ReorderSaver {
  readonly commitOrder: (
    nextNotes: readonly DomainTypes.Note[],
    movedNoteId: number | undefined,
    options?: {
      readonly positionNoteId?: number;
      readonly offerUndo?: boolean;
    },
  ) => Promise<void>;
  readonly handleUndoReorder: () => void;
  readonly scheduleReorderSave: () => void;
}

const createReorderSaver = function createReorderSaver(
  options: ReorderSaverOptions,
): ReorderSaver {
  return tableReorderSaverModule.createReorderSaver(options);
};

export default createReorderSaver;
