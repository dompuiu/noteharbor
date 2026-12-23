import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

interface TagSuggestionPosition {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

interface FilterChipUnit {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.FilterField;
  readonly groupIndex: number;
  readonly index: number;
  readonly label: string;
}

type ConditionsUpdater =
  | readonly DomainTypes.FilterCondition[]
  | ((
      current: readonly DomainTypes.FilterCondition[],
    ) => readonly DomainTypes.FilterCondition[]);

interface FilterBarState {
  readonly commitMode: "replace" | "add";
  readonly conditionDraft: string;
  readonly editingConditionId: string | undefined;
  readonly fieldRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly filterDraft: string;
  readonly filterField: DomainTypes.FilterField;
  readonly filterInputId: string;
  readonly modeAnnouncement: string;
  readonly rangeRefused: boolean;
  readonly searchInputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly setCommitMode: Dispatch<SetStateAction<"replace" | "add">>;
  readonly setConditionDraft: Dispatch<SetStateAction<string>>;
  readonly setEditingConditionId: Dispatch<SetStateAction<string | undefined>>;
  readonly setFilterDraft: Dispatch<SetStateAction<string>>;
  readonly setFilterField: Dispatch<SetStateAction<DomainTypes.FilterField>>;
  readonly setModeAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setRangeRefused: Dispatch<SetStateAction<boolean>>;
  readonly setTagSuggestionIndex: Dispatch<SetStateAction<number>>;
  readonly setTagSuggestionOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagSuggestionPosition: Dispatch<
    SetStateAction<TagSuggestionPosition | undefined>
  >;
  readonly tagMatches: readonly string[];
  readonly tagSuggestionIndex: number;
  readonly tagSuggestionListRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly tagSuggestionOpen: boolean;
  readonly tagSuggestionPosition: TagSuggestionPosition | undefined;
}

interface FilterBarBasicActions {
  readonly closeTagSuggestions: () => void;
  readonly commitFilterDraft: (raw?: string) => void;
  readonly openTagSuggestions: (index?: number) => void;
  readonly pickTagSuggestion: (tag: string) => void;
  readonly toggleCommitMode: () => void;
}

interface TagNavigation {
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ) => boolean;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
}

interface TableFilterBarHandle {
  readonly focus: () => void;
  readonly reset: () => void;
}

export default interface TableFilterBarTypes {
  readonly conditionsUpdater: ConditionsUpdater;
  readonly filterBarBasicActions: FilterBarBasicActions;
  readonly filterBarState: FilterBarState;
  readonly filterChipUnit: FilterChipUnit;
  readonly tableFilterBarHandle: TableFilterBarHandle;
  readonly tagNavigation: TagNavigation;
  readonly tagSuggestionPosition: TagSuggestionPosition;
}
