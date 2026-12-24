import type { Dispatch, SetStateAction } from "react";
import scrollIntoViewIfSupported from "./scroll-into-view";

type ListboxArrowKey = "ArrowDown" | "ArrowUp";

interface UseListboxNavigationOptions {
  // Number of options the open list paints.
  readonly optionCount: number;
  readonly highlighted: number;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly isOpen: boolean;
  // What a closed list does with an arrow. The Select opens on the current
  // Value, the tag field opens on the arrow's first option, and the Table's
  // Filter opens downward only.
  readonly closedArrow?: "openAtValue" | "openAndMove" | "downOnly";
  // Select opts in; the tag fields leave Home/End alone.
  readonly homeEnd?: boolean;
  readonly onOpen?: (key: ListboxArrowKey) => void;
  readonly onPick?: (index: number) => void;
  // Called after Escape's default is prevented, so each field keeps its own
  // Propagation rule.
  readonly onEscape?: (
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ) => void;
  readonly onTab?: () => void;
}

interface ListboxNavigationState {
  readonly closedArrow: "openAtValue" | "openAndMove" | "downOnly";
  readonly highlighted: number;
  readonly homeEnd: boolean;
  readonly isOpen: boolean;
  readonly onEscape?: (
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ) => void;
  readonly onOpen?: (key: ListboxArrowKey) => void;
  readonly onPick?: (index: number) => void;
  readonly onTab?: () => void;
  readonly optionCount: number;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
}

interface ListboxNavigation {
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ) => boolean;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
}

// The combobox key map the three suggestion lists share: ArrowUp/Down walk
// The options and wrap, a closed list opens on the arrow the caller allows,
// Home/End jump to an end when opted in, Enter picks the highlighted option,
// Escape dismisses the list, and Tab closes it behind the focus move. The
// Caller keeps the keys around the map — the tag field's Backspace and comma,
// The filter's Shift+Enter and its row hand-off — and its own Enter fallback.
const arrowStep = function arrowStep(key: string): -1 | 1 {
    if (key === "ArrowDown") {
      return 1;
    }
    return -1;
  },
  doesOpenOn = function doesOpenOn(
    state: ListboxNavigationState,
    key: ListboxArrowKey,
  ): boolean {
    return state.closedArrow !== "downOnly" || key === "ArrowDown";
  },
  moveListboxHighlight = function moveListboxHighlight(
    state: ListboxNavigationState,
    step: -1 | 1,
  ): void {
    if (!state.optionCount) {
      return;
    }
    state.setHighlighted((current) => {
      if (current < 0) {
        if (step > 0) {
          return 0;
        }
        return state.optionCount - 1;
      }
      return (current + step + state.optionCount) % state.optionCount;
    });
  },
  edgeHighlightIndex = function edgeHighlightIndex(
    key: string,
    optionCount: number,
  ): number {
    if (key === "Home") {
      return 0;
    }
    return optionCount - 1;
  },
  doesHandleClosedArrow = function doesHandleClosedArrow(
    state: ListboxNavigationState,
    key: ListboxArrowKey,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    if (!doesOpenOn(state, key)) {
      return false;
    }
    event.preventDefault();
    state.onOpen?.(key);
    if (state.closedArrow === "openAndMove") {
      moveListboxHighlight(state, arrowStep(key));
    }
    return true;
  },
  doesHandleArrowKey = function doesHandleArrowKey(
    state: ListboxNavigationState,
    key: ListboxArrowKey,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    if (!state.isOpen) {
      return doesHandleClosedArrow(state, key, event);
    }
    event.preventDefault();
    moveListboxHighlight(state, arrowStep(key));
    return true;
  },
  doesHandleHomeEndKey = function doesHandleHomeEndKey(
    state: ListboxNavigationState,
    key: string,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    if (!state.homeEnd) {
      return false;
    }
    event.preventDefault();
    if (state.optionCount) {
      state.setHighlighted(edgeHighlightIndex(key, state.optionCount));
    }
    return true;
  },
  doesHandleEnterKey = function doesHandleEnterKey(
    state: ListboxNavigationState,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    if (state.highlighted < 0 || state.highlighted >= state.optionCount) {
      return false;
    }
    event.preventDefault();
    state.onPick?.(state.highlighted);
    return true;
  },
  doesHandleEscapeOrTab = function doesHandleEscapeOrTab(
    state: ListboxNavigationState,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    if (event.key === "Escape") {
      event.preventDefault();
      state.onEscape?.(event);
      return true;
    }
    if (event.key === "Tab" && state.onTab) {
      state.onTab();
      return true;
    }
    return false;
  },
  doesHandleListboxKeyDown = function doesHandleListboxKeyDown(
    state: ListboxNavigationState,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      return doesHandleArrowKey(state, event.key, event);
    }
    if ((event.key === "Home" || event.key === "End") && state.isOpen) {
      return doesHandleHomeEndKey(state, event.key, event);
    }
    if (event.key === "Enter" && state.isOpen) {
      return doesHandleEnterKey(state, event);
    }
    if (state.isOpen && (event.key === "Escape" || event.key === "Tab")) {
      return doesHandleEscapeOrTab(state, event);
    }
    return false;
  },
  makeListboxNavigationState = function makeListboxNavigationState(
    options: UseListboxNavigationOptions,
  ): ListboxNavigationState {
    return {
      closedArrow: options.closedArrow ?? "openAtValue",
      highlighted: options.highlighted,
      homeEnd: options.homeEnd ?? false,
      isOpen: options.isOpen,
      onEscape: options.onEscape,
      onOpen: options.onOpen,
      onPick: options.onPick,
      onTab: options.onTab,
      optionCount: options.optionCount,
      setHighlighted: options.setHighlighted,
    };
  },
  createListboxNavigation = function createListboxNavigation(
    state: ListboxNavigationState,
  ): ListboxNavigation {
    return {
      handleKeyDown: (event): boolean => doesHandleListboxKeyDown(state, event),
      scrollOptionIntoView: (element): void => {
        scrollIntoViewIfSupported(element ?? undefined, { block: "nearest" });
      },
    };
  },
  useListboxNavigation = function useListboxNavigation(
    options: UseListboxNavigationOptions,
  ): ListboxNavigation {
    return createListboxNavigation(makeListboxNavigationState(options));
  };

export default useListboxNavigation;
