/* oxlint-disable eslint/sort-imports -- The showcase-note-picker-helpers module keeps the ported React structure and co-located handlers. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";

interface PickerSelection {
  readonly allVisibleSelected: boolean;
  readonly selectableVisible: readonly DomainTypes.Note[];
  readonly selectedIds: Readonly<Set<number>>;
  readonly setSelectedIds: Setter<Set<number>>;
  readonly toggle: (noteId: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

const pickerAddErrorMessageSolid = function pickerAddErrorMessageSolid(
    errorSolid: unknown,
  ): string {
    if (Error.isError(errorSolid) && errorSolid.message) {
      return errorSolid.message;
    }
    return "Could not add the notes.";
  },
  beginPickerAddSolid = function beginPickerAddSolid(
    setBusySolid: (isBusy: boolean) => void,
    setErrorSolid: (message: string) => void,
  ): void {
    setBusySolid(true);
    setErrorSolid("");
  },
  finishPickerAddSolid = function finishPickerAddSolid({
    closeAfter: closeAfterSolid,
    onClose: onCloseSolid,
    selection: selectionSolid,
    setBusy: setBusySolid,
  }: {
    readonly closeAfter: boolean;
    readonly onClose: () => void;
    readonly selection: PickerSelection;
    readonly setBusy: (isBusy: boolean) => void;
  }): void {
    selectionSolid.setSelectedIds(new Set<number>());
    setBusySolid(false);
    if (closeAfterSolid) {
      onCloseSolid();
    }
  },
  failPickerAddSolid = function failPickerAddSolid(
    errorSolid: unknown,
    setBusySolid: (isBusy: boolean) => void,
    setErrorSolid: (message: string) => void,
  ): void {
    setErrorSolid(pickerAddErrorMessageSolid(errorSolid));
    setBusySolid(false);
  },
  pickerTitleTextSolid = function pickerTitleTextSolid(
    isSingleSelectSolid: boolean,
    nodeLabelSolid: string,
  ): string {
    if (isSingleSelectSolid) {
      return `Replace “${nodeLabelSolid}” with a note`;
    }
    return `Add notes to “${nodeLabelSolid}”`;
  },
  pickerSubtitleTextSolid = function pickerSubtitleTextSolid(
    isSingleSelectSolid: boolean,
  ): string {
    if (isSingleSelectSolid) {
      return "Pick a library note to take this card's place. The card keeps its position.";
    }
    return "Pick library notes to add to this card.";
  },
  pickerCatalogRuleSolid = function pickerCatalogRuleSolid(
    modeSolid: string,
    conditionsSolid: readonly DomainTypes.FilterCondition[],
  ): string {
    if (modeSolid === "catalog") {
      return "A note joins the entry with the same catalog value in this block; a note without one is skipped.";
    }
    if (
      conditionsSolid.some(
        (conditionSolid) => conditionSolid.field === "catalog_number",
      )
    ) {
      return "The catalog filter keeps the family rule: 22 matches 22a, 22b, and 22s — never 220. A letters-only catalog base is a prefix, so M matches M1 and MA.";
    }
    return "";
  },
  pickerSortDirectionSolid = function pickerSortDirectionSolid(
    sortDirectionSolid: DomainTypes.SortDirection,
  ): "asc" | "desc" {
    if (sortDirectionSolid === "desc") {
      return "desc";
    }
    return "asc";
  },
  pickerAriaLabelSolid = function pickerAriaLabelSolid(
    isSingleSelectSolid: boolean,
  ): string {
    if (isSingleSelectSolid) {
      return "Replace note";
    }
    return "Add notes";
  },
  showcaseNotePickerHelpersSolid = {
    beginPickerAdd: beginPickerAddSolid,
    failPickerAdd: failPickerAddSolid,
    finishPickerAdd: finishPickerAddSolid,
    pickerAriaLabel: pickerAriaLabelSolid,
    pickerCatalogRule: pickerCatalogRuleSolid,
    pickerSortDirection: pickerSortDirectionSolid,
    pickerSubtitleText: pickerSubtitleTextSolid,
    pickerTitleText: pickerTitleTextSolid,
  };

export default showcaseNotePickerHelpersSolid;
