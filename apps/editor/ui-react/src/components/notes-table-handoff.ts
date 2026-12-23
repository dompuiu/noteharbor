import type { NotesTableController } from "./notes-table-view";
import type { ReactNode } from "react";

interface NotesTableHandoffState {
  readonly highlightNoteIds?: number[];
  readonly toast?: ReactNode;
}

const isNotesTableHandoffState = function isNotesTableHandoffState(
    value: unknown,
  ): value is NotesTableHandoffState {
    if (value === null || value === undefined || typeof value !== "object") {
      return false;
    }
    if (
      !("highlightNoteIds" in value) ||
      value.highlightNoteIds === null ||
      value.highlightNoteIds === undefined
    ) {
      return true;
    }
    return (
      Array.isArray(value.highlightNoteIds) &&
      value.highlightNoteIds.every((id: unknown) => typeof id === "number")
    );
  },
  handoffStateFor = function handoffStateFor(
    value: unknown,
  ): NotesTableHandoffState | undefined {
    if (isNotesTableHandoffState(value)) {
      return value;
    }
    return undefined;
  },
  clearCursorSelection = function clearCursorSelection(
    focusedRowIdReference: LockedReferenceObject<number | undefined>,
    setActiveNoteId: NotesTableController["cursor"]["setActiveNoteId"],
  ): void {
    Reflect.set(focusedRowIdReference, "current", undefined);
    setActiveNoteId(undefined);
  },
  notesTableHandoffModule = {
    clearCursorSelection,
    handoffStateFor,
    isNotesTableHandoffState,
  };

export default notesTableHandoffModule;
