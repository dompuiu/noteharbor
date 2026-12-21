import type DomainTypes from "../types/domain";
import textValue from "./text";

const noteText = function noteText(value: unknown): string {
    return textValue(value ?? "").trim();
  },
  getNoteDisplayLabel = function getNoteDisplayLabel(
    note: DomainTypes.Note | undefined,
  ): string {
    const denomination = noteText(note?.denomination),
      catalogNumber = noteText(note?.catalog_number);

    if (denomination && catalogNumber) {
      return `${denomination} - ${catalogNumber}`;
    }

    return denomination || catalogNumber || "Untitled note";
  },
  getNoteTitle = function getNoteTitle(
    note: DomainTypes.Note | undefined,
  ): string {
    return noteText(note?.denomination) || "Untitled note";
  },
  // A neighbour turn names the note the way a catalogue page does: the
  // Denomination and its issue year, not the internal index or the catalog
  // Number the entry column already carries.
  getNeighbourLabel = function getNeighbourLabel(
    note: DomainTypes.Note | undefined,
  ): string {
    const denomination = noteText(note?.denomination),
      issueDate = noteText(note?.issue_date);

    if (denomination && issueDate) {
      return `${denomination} ${issueDate}`;
    }

    return denomination || issueDate || "Untitled note";
  },
  noteLabelsModule = {
    getNeighbourLabel,
    getNoteDisplayLabel,
    getNoteTitle,
  };

export default noteLabelsModule;
