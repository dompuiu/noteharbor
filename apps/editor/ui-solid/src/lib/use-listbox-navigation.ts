import scrollIntoViewIfSupported from "./scroll-into-view";

type ListboxArrowKey = "ArrowDown" | "ArrowUp";

interface UseListboxNavigationOptions {
  // Number of options the open list paints.
  readonly optionCount: () => number;
  readonly highlighted: () => number;
  readonly setHighlighted: (
    update: number | ((current: number) => number),
  ) => void;
  readonly isOpen: () => boolean;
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
  readonly onEscape?: (event: LockedDOMKeyboardEvent) => void;
  readonly onTab?: () => void;
}

interface ListboxNavigation {
  readonly handleKeyDown: (event: LockedDOMKeyboardEvent) => boolean;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
}

// The combobox key map the three suggestion lists share: ArrowUp/Down walk
// The options and wrap, a closed list opens on the arrow the caller allows,
// Home/End jump to an end when opted in, Enter picks the highlighted option,
// Escape dismisses the list, and Tab closes it behind the focus move.
const arrowStep = function arrowStep(key: string): -1 | 1 {
    if (key === "ArrowDown") {
      return 1;
    }
    return -1;
  },
  doesOpenOn = function doesOpenOn(
    options: UseListboxNavigationOptions,
    key: ListboxArrowKey,
  ): boolean {
    const closedArrow = options.closedArrow ?? "openAtValue";
    return closedArrow !== "downOnly" || key === "ArrowDown";
  },
  moveListboxHighlight = function moveListboxHighlight(
    options: UseListboxNavigationOptions,
    step: -1 | 1,
  ): void {
    const optionCount = options.optionCount();
    if (optionCount === 0) {
      return;
    }
    options.setHighlighted((current) => {
      if (current < 0) {
        if (step > 0) {
          return 0;
        }
        return optionCount - 1;
      }
      return (current + step + optionCount) % optionCount;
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
    options: UseListboxNavigationOptions,
    key: ListboxArrowKey,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (!doesOpenOn(options, key)) {
      return false;
    }
    event.preventDefault();
    options.onOpen?.(key);
    if ((options.closedArrow ?? "openAtValue") === "openAndMove") {
      moveListboxHighlight(options, arrowStep(key));
    }
    return true;
  },
  doesHandleArrowKey = function doesHandleArrowKey(
    options: UseListboxNavigationOptions,
    key: ListboxArrowKey,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (!options.isOpen()) {
      return doesHandleClosedArrow(options, key, event);
    }
    event.preventDefault();
    moveListboxHighlight(options, arrowStep(key));
    return true;
  },
  doesHandleHomeEndKey = function doesHandleHomeEndKey(
    options: UseListboxNavigationOptions,
    key: string,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (options.homeEnd !== true) {
      return false;
    }
    event.preventDefault();
    const optionCount = options.optionCount();
    if (optionCount > 0) {
      options.setHighlighted(edgeHighlightIndex(key, optionCount));
    }
    return true;
  },
  doesHandleEnterKey = function doesHandleEnterKey(
    options: UseListboxNavigationOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    const highlighted = options.highlighted(),
      optionCount = options.optionCount();
    if (highlighted < 0 || highlighted >= optionCount) {
      return false;
    }
    event.preventDefault();
    options.onPick?.(highlighted);
    return true;
  },
  doesHandleEscapeOrTab = function doesHandleEscapeOrTab(
    options: UseListboxNavigationOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (event.key === "Escape") {
      event.preventDefault();
      options.onEscape?.(event);
      return true;
    }
    if (event.key === "Tab" && options.onTab) {
      options.onTab();
      return true;
    }
    return false;
  },
  doesHandleListboxKeyDown = function doesHandleListboxKeyDown(
    options: UseListboxNavigationOptions,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      return doesHandleArrowKey(options, event.key, event);
    }
    if ((event.key === "Home" || event.key === "End") && options.isOpen()) {
      return doesHandleHomeEndKey(options, event.key, event);
    }
    if (event.key === "Enter" && options.isOpen()) {
      return doesHandleEnterKey(options, event);
    }
    if (options.isOpen() && (event.key === "Escape" || event.key === "Tab")) {
      return doesHandleEscapeOrTab(options, event);
    }
    return false;
  },
  useListboxNavigation = function useListboxNavigation(
    options: UseListboxNavigationOptions,
  ): ListboxNavigation {
    return {
      handleKeyDown: (event): boolean =>
        doesHandleListboxKeyDown(options, event),
      scrollOptionIntoView: (element): void => {
        scrollIntoViewIfSupported(element ?? undefined, { block: "nearest" });
      },
    };
  };

export default useListboxNavigation;
