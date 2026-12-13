import type { Note } from "../types/domain";
import { textValue } from "./text";

function noteText(value: unknown): string {
  return textValue(value ?? "").trim();
}

export function getNoteDisplayLabel(note: Note | null | undefined): string {
  const denomination = noteText(note?.denomination);
  const catalogNumber = noteText(note?.catalog_number);

  if (denomination && catalogNumber) {
    return `${denomination} - ${catalogNumber}`;
  }

  return denomination || catalogNumber || "Untitled note";
}

export function getNoteTitle(note: Note | null | undefined): string {
  return noteText(note?.denomination) || "Untitled note";
}

// A neighbour turn names the note the way a catalogue page does: the
// denomination and its issue year, not the internal index or the catalog
// number the entry column already carries.
export function getNeighbourLabel(note: Note | null | undefined): string {
  const denomination = noteText(note?.denomination);
  const issueDate = noteText(note?.issue_date);

  if (denomination && issueDate) {
    return `${denomination} ${issueDate}`;
  }

  return denomination || issueDate || "Untitled note";
}
