import { useId, useMemo, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import type TableFilterBarTypes from "./table-filter-bar.types";
import filterCommitModeModule from "../lib/filter-commit-mode";
import tableColumnModelModule from "../lib/table-column-model";
import tableFiltersModule from "../lib/table-filters";
import tagsFieldModule from "./tags-field";

type ConditionsUpdater = TableFilterBarTypes["conditionsUpdater"];
type FilterBarBasicActions = TableFilterBarTypes["filterBarBasicActions"];
type FilterBarState = TableFilterBarTypes["filterBarState"];

interface UseFilterBarStateOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly tagNames: readonly string[];
}

interface CreateFilterBarBasicActionsOptions {
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly state: FilterBarState;
}

type DraftFields = Pick<
  FilterBarState,
  | "filterDraft"
  | "filterField"
  | "rangeRefused"
  | "setFilterDraft"
  | "setFilterField"
  | "setRangeRefused"
>;
type ConditionFields = Pick<
  FilterBarState,
  | "conditionDraft"
  | "editingConditionId"
  | "setConditionDraft"
  | "setEditingConditionId"
>;
type CommitFields = Pick<
  FilterBarState,
  "commitMode" | "modeAnnouncement" | "setCommitMode" | "setModeAnnouncement"
>;
type TagFields = Pick<
  FilterBarState,
  | "setTagSuggestionIndex"
  | "setTagSuggestionOpen"
  | "setTagSuggestionPosition"
  | "tagSuggestionIndex"
  | "tagSuggestionOpen"
  | "tagSuggestionPosition"
>;
type ReferenceFields = Pick<
  FilterBarState,
  "fieldRef" | "filterInputId" | "searchInputRef" | "tagSuggestionListRef"
>;

const { rankTagSuggestions } = tagsFieldModule,
  { tagsColumnKey } = tableColumnModelModule,
  { commitConditions, parseFilterInput } = tableFiltersModule,
  {
    commitModeLabel,
    loadFilterCommitMode,
    otherCommitMode,
    saveFilterCommitMode,
  } = filterCommitModeModule,
  useDraftFields = function useDraftFields(
    defaultField: DomainTypes.FilterField,
  ): DraftFields {
    const [filterField, setFilterField] =
        useState<DomainTypes.FilterField>(defaultField),
      [filterDraft, setFilterDraft] = useState(""),
      [rangeRefused, setRangeRefused] = useState(false);
    return {
      filterDraft,
      filterField,
      rangeRefused,
      setFilterDraft,
      setFilterField,
      setRangeRefused,
    };
  },
  useConditionFields = function useConditionFields(): ConditionFields {
    const [editingConditionId, setEditingConditionId] = useState<
        string | undefined
      >(),
      [conditionDraft, setConditionDraft] = useState("");
    return {
      conditionDraft,
      editingConditionId,
      setConditionDraft,
      setEditingConditionId,
    };
  },
  useCommitModeFields = function useCommitModeFields(): CommitFields {
    const [commitMode, setCommitMode] = useState(loadFilterCommitMode),
      [modeAnnouncement, setModeAnnouncement] = useState("");
    return {
      commitMode,
      modeAnnouncement,
      setCommitMode,
      setModeAnnouncement,
    };
  },
  useTagFields = function useTagFields(): TagFields {
    const [tagSuggestionOpen, setTagSuggestionOpen] = useState(false),
      [tagSuggestionIndex, setTagSuggestionIndex] = useState(-1),
      [tagSuggestionPosition, setTagSuggestionPosition] = useState<
        TableFilterBarTypes["tagSuggestionPosition"] | undefined
      >();
    return {
      setTagSuggestionIndex,
      setTagSuggestionOpen,
      setTagSuggestionPosition,
      tagSuggestionIndex,
      tagSuggestionOpen,
      tagSuggestionPosition,
    };
  },
  useFilterBarReferences = function useFilterBarReferences(): ReferenceFields {
    const searchInputReference = useRef<HTMLInputElement | null>(null),
      fieldReference = useRef<HTMLDivElement | null>(null),
      tagSuggestionListReference = useRef<HTMLDivElement | null>(null),
      filterInputId = useId();
    return {
      fieldRef: fieldReference,
      filterInputId,
      searchInputRef: searchInputReference,
      tagSuggestionListRef: tagSuggestionListReference,
    };
  },
  useTagMatches = function useTagMatches(
    filterDraft: string,
    filterField: DomainTypes.FilterField,
    tagNames: readonly string[],
  ): readonly string[] {
    return useMemo(() => {
      if (filterField !== tagsColumnKey) {
        return [];
      }
      return rankTagSuggestions({
        query: filterDraft,
        selectedKeys: new Set(),
        vocabulary: tagNames,
      });
    }, [filterDraft, filterField, tagNames]);
  },
  // oxlint-disable-next-line max-lines-per-function -- composes existing filter bar state slices
  useFilterBarState = function useFilterBarState(
    options: UseFilterBarStateOptions,
  ): FilterBarState {
    const draftFields = useDraftFields(options.defaultField),
      conditionFields = useConditionFields(),
      commitFields = useCommitModeFields(),
      tagFields = useTagFields(),
      references = useFilterBarReferences(),
      tagMatches = useTagMatches(
        draftFields.filterDraft,
        draftFields.filterField,
        options.tagNames,
      );
    return {
      ...commitFields,
      ...conditionFields,
      ...draftFields,
      ...references,
      ...tagFields,
      tagMatches,
    };
  },
  closeTagSuggestionsHandler = function closeTagSuggestionsHandler(
    state: FilterBarState,
  ): () => void {
    return (): void => {
      state.setTagSuggestionOpen(false);
      state.setTagSuggestionIndex(-1);
    };
  },
  focusFilterInputSoon = function focusFilterInputSoon(
    state: FilterBarState,
  ): void {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body) {
        state.searchInputRef.current?.focus();
      }
    });
  },
  commitParsedFilter = function commitParsedFilter(
    options: CreateFilterBarBasicActionsOptions,
    parsed: readonly DomainTypes.FilterCondition[],
    closeTagSuggestions: () => void,
  ): void {
    options.onConditionsChange((current) =>
      commitConditions(current, parsed, options.state.commitMode),
    );
    options.state.setFilterDraft("");
    closeTagSuggestions();
  },
  commitDraftHandler = function commitDraftHandler(
    options: CreateFilterBarBasicActionsOptions,
    closeTagSuggestions: () => void,
  ): (raw?: string) => void {
    return (raw = options.state.filterDraft): void => {
      const { conditions: parsed, tooWide } = parseFilterInput(
        options.state.filterField,
        raw,
      );
      if (tooWide) {
        options.state.setRangeRefused(true);
        return;
      }
      options.state.setRangeRefused(false);
      if (parsed.length === 0) {
        return;
      }
      commitParsedFilter(options, parsed, closeTagSuggestions);
    };
  },
  toggleCommitModeHandler = function toggleCommitModeHandler(
    state: FilterBarState,
  ): () => void {
    return (): void => {
      const nextMode = otherCommitMode(state.commitMode);
      state.setCommitMode(nextMode);
      saveFilterCommitMode(nextMode);
      state.setModeAnnouncement(`Commit mode: ${commitModeLabel(nextMode)}`);
      state.searchInputRef.current?.focus();
    };
  },
  openTagSuggestionsHandler = function openTagSuggestionsHandler(
    state: FilterBarState,
  ): (index?: number) => void {
    return (index = -1): void => {
      state.setTagSuggestionOpen(true);
      state.setTagSuggestionIndex(index);
    };
  },
  pickTagSuggestionHandler = function pickTagSuggestionHandler(
    state: FilterBarState,
    commitFilterDraft: (raw?: string) => void,
  ): (tag: string) => void {
    return (tag): void => {
      commitFilterDraft(tag);
      focusFilterInputSoon(state);
    };
  },
  createFilterBarBasicActions = function createFilterBarBasicActions(
    options: CreateFilterBarBasicActionsOptions,
  ): FilterBarBasicActions {
    const closeTagSuggestions = closeTagSuggestionsHandler(options.state),
      commitFilterDraft = commitDraftHandler(options, closeTagSuggestions),
      toggleCommitMode = toggleCommitModeHandler(options.state),
      openTagSuggestions = openTagSuggestionsHandler(options.state),
      pickTagSuggestion = pickTagSuggestionHandler(
        options.state,
        commitFilterDraft,
      );
    return {
      closeTagSuggestions,
      commitFilterDraft,
      openTagSuggestions,
      pickTagSuggestion,
      toggleCommitMode,
    };
  },
  tableFilterBarStateModule = {
    createFilterBarBasicActions,
    useFilterBarState,
  };

export default tableFilterBarStateModule;
