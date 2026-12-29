import type DomainTypes from "../types/domain";
import textValue from "./text";

const noteTextSolid = function noteTextSolid(valueSolid: unknown): string {
    return textValue(valueSolid ?? "").trim();
  },
  getNoteDisplayLabelSolid = function getNoteDisplayLabelSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    const denominationSolid = noteTextSolid(noteSolid?.denomination),
      catalogNumberSolid = noteTextSolid(noteSolid?.catalog_number);

    if (denominationSolid && catalogNumberSolid) {
      return `${denominationSolid} - ${catalogNumberSolid}`;
    }

    return denominationSolid || catalogNumberSolid || "Untitled note";
  },
  getNoteTitleSolid = function getNoteTitleSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    return noteTextSolid(noteSolid?.denomination) || "Untitled note";
  },
  getNeighbourLabelSolid = function getNeighbourLabelSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    const denominationSolid = noteTextSolid(noteSolid?.denomination),
      issueDateSolid = noteTextSolid(noteSolid?.issue_date);

    if (denominationSolid && issueDateSolid) {
      return `${denominationSolid} ${issueDateSolid}`;
    }

    return denominationSolid || issueDateSolid || "Untitled note";
  },
  noteLabelsModuleSolid = {
    getNeighbourLabel: getNeighbourLabelSolid,
    getNoteDisplayLabel: getNoteDisplayLabelSolid,
    getNoteTitle: getNoteTitleSolid,
  };

export default noteLabelsModuleSolid;
