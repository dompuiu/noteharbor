import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

interface PickerSelection {
  readonly allVisibleSelected: boolean;
  readonly selectableVisible: readonly DomainTypes.Note[];
  readonly selectedIds: Readonly<Set<number>>;
  readonly setSelectedIds: Dispatch<SetStateAction<Set<number>>>;
  readonly toggle: (noteId: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

const pickerAddErrorMessage = function pickerAddErrorMessage(
    error: unknown,
  ): string {
    if (Error.isError(error) && error.message) {
      return error.message;
    }
    return "Could not add the notes.";
  },
  beginPickerAdd = function beginPickerAdd(
    setBusy: (isBusy: boolean) => void,
    setError: (message: string) => void,
  ): void {
    setBusy(true);
    setError("");
  },
  finishPickerAdd = function finishPickerAdd({
    closeAfter,
    onClose,
    selection,
    setBusy,
  }: {
    readonly closeAfter: boolean;
    readonly onClose: () => void;
    readonly selection: PickerSelection;
    readonly setBusy: (isBusy: boolean) => void;
  }): void {
    selection.setSelectedIds(new Set());
    setBusy(false);
    if (closeAfter) {
      onClose();
    }
  },
  failPickerAdd = function failPickerAdd(
    error: unknown,
    setBusy: (isBusy: boolean) => void,
    setError: (message: string) => void,
  ): void {
    setError(pickerAddErrorMessage(error));
    setBusy(false);
  },
  pickerTitleText = function pickerTitleText(
    isSingleSelect: boolean,
    nodeLabel: string,
  ): string {
    if (isSingleSelect) {
      return `Replace “${nodeLabel}” with a note`;
    }
    return `Add notes to “${nodeLabel}”`;
  },
  pickerSubtitleText = function pickerSubtitleText(
    isSingleSelect: boolean,
  ): string {
    if (isSingleSelect) {
      return "Pick a library note to take this card's place. The card keeps its position.";
    }
    return "Pick library notes to add to this card.";
  },
  pickerCatalogRule = function pickerCatalogRule(
    mode: string,
    conditions: readonly DomainTypes.FilterCondition[],
  ): string {
    if (mode === "catalog") {
      return "A note joins the entry with the same catalog value in this block; a note without one is skipped.";
    }
    if (conditions.some((condition) => condition.field === "catalog_number")) {
      return "The catalog filter keeps the family rule: 22 matches 22a, 22b, and 22s — never 220. A letters-only catalog base is a prefix, so M matches M1 and MA.";
    }
    return "";
  },
  pickerSortDirection = function pickerSortDirection(
    sortDirection: DomainTypes.SortDirection,
  ): "asc" | "desc" {
    if (sortDirection === "desc") {
      return "desc";
    }
    return "asc";
  },
  pickerAriaLabel = function pickerAriaLabel(isSingleSelect: boolean): string {
    if (isSingleSelect) {
      return "Replace note";
    }
    return "Add notes";
  },
  showcaseNotePickerHelpers = {
    beginPickerAdd,
    failPickerAdd,
    finishPickerAdd,
    pickerAriaLabel,
    pickerCatalogRule,
    pickerSortDirection,
    pickerSubtitleText,
    pickerTitleText,
  };

export default showcaseNotePickerHelpers;
