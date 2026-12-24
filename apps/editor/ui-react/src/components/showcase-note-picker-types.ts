import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseNotePickerBodyTypes from "./showcase-note-picker-body-types";
import type { TableFilterBarHandle } from "./table-filter-bar";

type PickerListHandle = ShowcaseNotePickerBodyTypes["PickerListState"];

interface ShowcaseNotePickerProperties {
  readonly node: DomainTypes.ShowcaseNode | undefined;
  readonly collections?: readonly DomainTypes.Collection[];
  readonly embedded?: boolean;
  readonly excludeNoteIds?: readonly number[];
  readonly mode?: string;
  readonly notice?: string;
  readonly singleSelect?: boolean;
  readonly onAdd: (
    ids: readonly number[],
    notes: readonly DomainTypes.Note[],
    mode: string,
  ) => Promise<void> | void;
  readonly onClose: () => void;
  readonly onModeChange?: (mode: string) => void;
}

interface PickerReferences {
  readonly filterBarReference: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly listReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly panelReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly selectAllReference: LockedReferenceObject<LockedHTMLInputElement | null>;
}

interface PickerConditionsState {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly onConditionsChange: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
}

interface PickerSortState {
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string;
  readonly toggleSort: (key: string) => void;
}

interface PickerActionsState {
  readonly addError: string;
  readonly busy: boolean;
  readonly setAddError: (message: string) => void;
  readonly setBusy: (isBusy: boolean) => void;
}

interface PickerState {
  readonly actionsState: PickerActionsState;
  readonly conditionsState: PickerConditionsState;
  readonly references: PickerReferences;
  readonly sortState: PickerSortState;
}

interface PickerNotesState {
  readonly data: readonly DomainTypes.Note[];
  readonly error: string;
  readonly loading: boolean;
}

interface PickerSources {
  readonly addedIds: Readonly<Set<number>>;
  readonly notesState: PickerNotesState;
}

interface PickerView {
  readonly availableNotes: readonly DomainTypes.Note[];
  readonly catalogFinder: boolean;
  readonly tagNames: readonly string[];
  readonly visible: readonly DomainTypes.Note[];
}

interface PickerSelection {
  readonly allVisibleSelected: boolean;
  readonly selectableVisible: readonly DomainTypes.Note[];
  readonly selectedIds: Readonly<Set<number>>;
  readonly setSelectedIds: Dispatch<SetStateAction<Set<number>>>;
  readonly toggle: (noteId: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

interface PickerViewResult {
  readonly selection: PickerSelection;
  readonly view: PickerView;
}

interface PickerViewControls {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string;
}

interface PickerListStateOptions {
  readonly addedIds: Readonly<Set<number>>;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly filterBarRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string;
  readonly visible: readonly DomainTypes.Note[];
}

interface PickerAddOptions {
  readonly busy: boolean;
  readonly mode: string;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAdd: ShowcaseNotePickerProperties["onAdd"];
  readonly onClose: () => void;
  readonly selection: PickerSelection;
  readonly setAddError: (message: string) => void;
  readonly setBusy: (isBusy: boolean) => void;
}

interface PickerModel {
  readonly list: PickerListHandle;
  readonly selection: PickerSelection;
  readonly sources: PickerSources;
  readonly state: PickerState;
  readonly view: PickerView;
}

interface PickerMountProperties {
  readonly embedded: boolean;
  readonly filterBarRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly onClose: () => void;
  readonly panelRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

export default interface ShowcaseNotePickerTypes {
  readonly ShowcaseNotePickerProperties: ShowcaseNotePickerProperties;
  readonly PickerReferences: PickerReferences;
  readonly PickerConditionsState: PickerConditionsState;
  readonly PickerSortState: PickerSortState;
  readonly PickerActionsState: PickerActionsState;
  readonly PickerState: PickerState;
  readonly PickerNotesState: PickerNotesState;
  readonly PickerSources: PickerSources;
  readonly PickerView: PickerView;
  readonly PickerSelection: PickerSelection;
  readonly PickerViewResult: PickerViewResult;
  readonly PickerViewControls: PickerViewControls;
  readonly PickerListStateOptions: PickerListStateOptions;
  readonly PickerAddOptions: PickerAddOptions;
  readonly PickerModel: PickerModel;
  readonly PickerMountProperties: PickerMountProperties;
}
