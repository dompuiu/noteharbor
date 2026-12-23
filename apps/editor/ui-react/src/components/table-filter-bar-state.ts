import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type TableFilterBarTypes from "./table-filter-bar.types";
import filterCommitModeModule from "../lib/filter-commit-mode";
import tableFiltersModule from "../lib/table-filters";
import tagsFieldModule from "./tags-field";

type ConditionsUpdater = TableFilterBarTypes["conditionsUpdater"];
type FilterBarBasicActions = TableFilterBarTypes["filterBarBasicActions"];
type FilterBarState = TableFilterBarTypes["filterBarState"];
type TagSuggestionPosition = TableFilterBarTypes["tagSuggestionPosition"];

interface UseFilterBarStateOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly tagNames: readonly string[];
}

interface CreateFilterBarBasicActionsOptions {
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly state: FilterBarState;
}

const { rankTagSuggestions } = tagsFieldModule,
  { commitConditions, parseFilterInput } = tableFiltersModule,
  {
    commitModeLabel,
    loadFilterCommitMode,
    otherCommitMode,
    saveFilterCommitMode,
  } = filterCommitModeModule,
  useFilterBarState = function useFilterBarState({
    defaultField,
    tagNames,
  }: UseFilterBarStateOptions): {
    commitMode: "replace" | "add";
    conditionDraft: string;
    editingConditionId: string | undefined;
    fieldRef: RefObject<HTMLDivElement | null>;
    filterDraft: string;
    filterField: DomainTypes.FilterField;
    filterInputId: string;
    modeAnnouncement: string;
    rangeRefused: boolean;
    searchInputRef: RefObject<HTMLInputElement | null>;
    setCommitMode: Dispatch<SetStateAction<"replace" | "add">>;
    setConditionDraft: Dispatch<SetStateAction<string>>;
    setEditingConditionId: Dispatch<SetStateAction<string | undefined>>;
    setFilterDraft: Dispatch<SetStateAction<string>>;
    setFilterField: Dispatch<SetStateAction<DomainTypes.FilterField>>;
    setModeAnnouncement: Dispatch<SetStateAction<string>>;
    setRangeRefused: Dispatch<SetStateAction<boolean>>;
    setTagSuggestionIndex: Dispatch<SetStateAction<number>>;
    setTagSuggestionOpen: Dispatch<SetStateAction<boolean>>;
    setTagSuggestionPosition: Dispatch<
      SetStateAction<TagSuggestionPosition | undefined>
    >;
    tagMatches: readonly string[];
    tagSuggestionIndex: number;
    tagSuggestionListRef: RefObject<HTMLDivElement | null>;
    tagSuggestionOpen: boolean;
    tagSuggestionPosition: TagSuggestionPosition | undefined;
  } {
    const [filterField, setFilterField] =
        useState<DomainTypes.FilterField>(defaultField),
      [filterDraft, setFilterDraft] = useState(""),
      [rangeRefused, setRangeRefused] = useState(false),
      [tagSuggestionOpen, setTagSuggestionOpen] = useState(false),
      [tagSuggestionIndex, setTagSuggestionIndex] = useState(-1),
      [tagSuggestionPosition, setTagSuggestionPosition] = useState<
        TagSuggestionPosition | undefined
      >(),
      [editingConditionId, setEditingConditionId] = useState<
        string | undefined
      >(),
      [conditionDraft, setConditionDraft] = useState(""),
      [commitMode, setCommitMode] = useState(loadFilterCommitMode),
      [modeAnnouncement, setModeAnnouncement] = useState(""),
      searchInputReference = useRef<HTMLInputElement | null>(null),
      fieldReference = useRef<HTMLDivElement | null>(null),
      tagSuggestionListReference = useRef<HTMLDivElement | null>(null),
      // Browsers (and their autofill heuristics) want a field to carry an id or a
      // Name; two filter bars can be mounted at once — the table's and the
      // Showcase picker's — so the id has to be per instance.
      filterInputId = useId(),
      tagMatches = useMemo(() => {
        const returnValue = rankTagSuggestions({
          query: filterDraft,
          selectedKeys: new Set(),
          vocabulary: tagNames,
        });
        return returnValue;
      }, [filterDraft, tagNames]);

    return {
      commitMode,
      conditionDraft,
      editingConditionId,
      fieldRef: fieldReference,
      filterDraft,
      filterField,
      filterInputId,
      modeAnnouncement,
      rangeRefused,
      searchInputRef: searchInputReference,
      setCommitMode,
      setConditionDraft,
      setEditingConditionId,
      setFilterDraft,
      setFilterField,
      setModeAnnouncement,
      setRangeRefused,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
      setTagSuggestionPosition,
      tagMatches,
      tagSuggestionIndex,
      tagSuggestionListRef: tagSuggestionListReference,
      tagSuggestionOpen,
      tagSuggestionPosition,
    };
  },
  createFilterBarBasicActions = function createFilterBarBasicActions({
    onConditionsChange,
    state,
  }: CreateFilterBarBasicActionsOptions): FilterBarBasicActions {
    const closeTagSuggestions = function closeTagSuggestions(): void {
        state.setTagSuggestionOpen(false);
        state.setTagSuggestionIndex(-1);
      },
      commitFilterDraft = function commitFilterDraft(
        raw: string = state.filterDraft,
      ): void {
        // Commit is explicit: Enter turns the field text into chips through the
        // Latched mode. Replace (the default) clears every existing chip and commits
        // Only the new values; Add widens the same-field OR and keeps the other
        // Fields. A range wider than the cap refuses the commit and keeps the draft,
        // So the reader can shorten it instead of losing it.
        const { conditions: parsed, tooWide } = parseFilterInput(
          state.filterField,
          raw,
        );

        if (tooWide) {
          state.setRangeRefused(true);
          return;
        }

        state.setRangeRefused(false);

        if (parsed.length === 0) {
          return;
        }

        onConditionsChange((current) =>
          commitConditions(current, parsed, state.commitMode),
        );
        state.setFilterDraft("");
        closeTagSuggestions();
      },
      // Flipping is sticky and does not commit: the draft and the tag list stay,
      // And focus returns to the input so typing can continue without a click.
      toggleCommitMode = function toggleCommitMode(): void {
        const nextMode = otherCommitMode(state.commitMode);
        state.setCommitMode(nextMode);
        saveFilterCommitMode(nextMode);
        state.setModeAnnouncement(`Commit mode: ${commitModeLabel(nextMode)}`);
        state.searchInputRef.current?.focus();
      },
      openTagSuggestions = function openTagSuggestions(index = -1): void {
        state.setTagSuggestionOpen(true);
        state.setTagSuggestionIndex(index);
      },
      // A suggestion fills the Tags chip directly. Unknown tags are not offered
      // Here: creating one is the note editor's job.
      pickTagSuggestion = function pickTagSuggestion(tag: string): void {
        commitFilterDraft(tag);
        // The option that was clicked unmounts with the list, so focus falls to
        // The body; hand it back to the field. If the click already moved focus
        // To another control (the field menu, say), leave it there.
        requestAnimationFrame(() => {
          const active = document.activeElement;

          if (!active || active === document.body) {
            state.searchInputRef.current?.focus();
          }
        });
      };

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
