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

const { tagsColumnKey } = tableColumnsModule,
  useFilterBarTagState = function useFilterBarTagState({
    actions,
    state,
  }: UseFilterBarTagStateOptions): {
    tagListVisible: boolean;
    tagNavigation: TagNavigation;
    trimmedTagDraft: string;
    visibleTagSuggestionPosition: TagSuggestionPosition | undefined;
  } {
    const tagNavigation = useListboxNavigation({
        closedArrow: "downOnly",
        highlighted: state.tagSuggestionIndex,
        isOpen: state.tagSuggestionOpen,
        onEscape: (event) => {
          event.stopPropagation();
          actions.closeTagSuggestions();
        },
        onOpen: (key) => {
          let value = -1;
          if (key === "ArrowDown" && state.tagMatches.length > 0) {
            value = 0;
          }
          actions.openTagSuggestions(value);
        },
        onPick: (index) => {
          actions.pickTagSuggestion(state.tagMatches[index]);
        },
        optionCount: state.tagMatches.length,
        setHighlighted: state.setTagSuggestionIndex,
      }),
      trimmedTagDraft = state.filterDraft.trim(),
      // The filter only suggests tags that some note already carries. Creating a
      // Tag belongs to the note editor, so the filter list has no create arm.
      tagListVisible =
        state.filterField === tagsColumnKey &&
        state.tagSuggestionOpen &&
        Boolean(state.tagSuggestionPosition),
      visibleTagSuggestionPosition = chooseLazy(
        tagListVisible,
        () => state.tagSuggestionPosition,
        (): undefined => {},
      );

    return {
      tagListVisible,
      tagNavigation,
      trimmedTagDraft,
      visibleTagSuggestionPosition,
    };
  };

export default useFilterBarTagState;
