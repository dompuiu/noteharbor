import type TableFilterBarTypes from "./table-filter-bar.types";
import chooseLazy from "../lib/choose-lazy";
import tableColumnsModule from "../lib/table-columns";
import useListboxNavigation from "../lib/use-listbox-navigation";

type FilterBarBasicActions = TableFilterBarTypes["filterBarBasicActions"];
type FilterBarState = TableFilterBarTypes["filterBarState"];
type TagNavigation = TableFilterBarTypes["tagNavigation"];
type TagSuggestionPosition = TableFilterBarTypes["tagSuggestionPosition"];

interface UseFilterBarTagStateOptions {
  readonly actions: FilterBarBasicActions;
  readonly state: FilterBarState;
}

interface FilterBarTagState {
  readonly tagListVisible: boolean;
  readonly tagNavigation: TagNavigation;
  readonly trimmedTagDraft: string;
  readonly visibleTagSuggestionPosition: TagSuggestionPosition | undefined;
}

const { tagsColumnKey } = tableColumnsModule,
  createTagEscapeHandler = function createTagEscapeHandler(
    actions: FilterBarBasicActions,
  ) {
    return (event: LockedReactKeyboardEvent<LockedHTMLElement>): void => {
      event.stopPropagation();
      actions.closeTagSuggestions();
    };
  },
  createTagOpenHandler = function createTagOpenHandler(
    actions: FilterBarBasicActions,
    state: FilterBarState,
  ) {
    return (key: string): void => {
      let value = -1;
      if (key === "ArrowDown" && state.tagMatches.length > 0) {
        value = 0;
      }
      actions.openTagSuggestions(value);
    };
  },
  createTagPickHandler = function createTagPickHandler(
    actions: FilterBarBasicActions,
    state: FilterBarState,
  ) {
    return (index: number): void => {
      actions.pickTagSuggestion(state.tagMatches[index]);
    };
  },
  useTagNavigation = function useTagNavigation(
    actions: FilterBarBasicActions,
    state: FilterBarState,
  ): TagNavigation {
    return useListboxNavigation({
      closedArrow: "downOnly",
      highlighted: state.tagSuggestionIndex,
      isOpen: state.tagSuggestionOpen,
      onEscape: createTagEscapeHandler(actions),
      onOpen: createTagOpenHandler(actions, state),
      onPick: createTagPickHandler(actions, state),
      optionCount: state.tagMatches.length,
      setHighlighted: state.setTagSuggestionIndex,
    });
  },
  isTagListVisible = function isTagListVisible(state: FilterBarState): boolean {
    return (
      state.filterField === tagsColumnKey &&
      state.tagSuggestionOpen &&
      Boolean(state.tagSuggestionPosition)
    );
  },
  // The filter only suggests tags that some note already carries. Creating a
  // Tag belongs to the note editor, so the filter list has no create arm.
  useFilterBarTagState = function useFilterBarTagState({
    actions,
    state,
  }: UseFilterBarTagStateOptions): FilterBarTagState {
    const tagNavigation = useTagNavigation(actions, state),
      trimmedTagDraft = state.filterDraft.trim(),
      isVisible = isTagListVisible(state),
      visibleTagSuggestionPosition = chooseLazy(
        isVisible,
        () => state.tagSuggestionPosition,
        (): undefined => undefined,
      );
    return {
      tagListVisible: isVisible,
      tagNavigation,
      trimmedTagDraft,
      visibleTagSuggestionPosition,
    };
  };

export default useFilterBarTagState;
