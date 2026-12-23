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
  useListboxNavigation = function useListboxNavigation({
    optionCount,
    highlighted,
    setHighlighted,
    isOpen,
    closedArrow = "openAtValue",
    homeEnd = false,
    onOpen,
    onPick,
    onEscape,
    onTab,
  }: UseListboxNavigationOptions): ListboxNavigation {
    const doesOpenOn = function doesOpenOn(key: ListboxArrowKey): boolean {
        return closedArrow !== "downOnly" || key === "ArrowDown";
      },
      move = function move(step: -1 | 1): void {
        if (!optionCount) {
          return;
        }

        setHighlighted((current) => {
          if (current < 0) {
            if (step > 0) {
              return 0;
            }
            return optionCount - 1;
          }

          return (current + step + optionCount) % optionCount;
        });
      },
      edgeHighlightIndex = function edgeHighlightIndex(key: string): number {
        if (key === "Home") {
          return 0;
        }
        return optionCount - 1;
      },
      doesHandleClosedArrow = function doesHandleClosedArrow(
        key: ListboxArrowKey,
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ): boolean {
        if (!doesOpenOn(key)) {
          return false;
        }

        event.preventDefault();
        onOpen?.(key);

        if (closedArrow === "openAndMove") {
          move(arrowStep(key));
        }

        return true;
      },
      doesHandleArrowKey = function doesHandleArrowKey(
        key: ListboxArrowKey,
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ): boolean {
        if (!isOpen) {
          return doesHandleClosedArrow(key, event);
        }

        event.preventDefault();
        move(arrowStep(key));
        return true;
      },
      doesHandleHomeEndKey = function doesHandleHomeEndKey(
        key: string,
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ): boolean {
        if (!homeEnd) {
          return false;
        }

        event.preventDefault();

        if (optionCount) {
          setHighlighted(edgeHighlightIndex(key));
        }

        return true;
      },
      doesHandleEnterKey = function doesHandleEnterKey(
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ): boolean {
        if (highlighted < 0 || highlighted >= optionCount) {
          return false;
        }

        event.preventDefault();
        onPick?.(highlighted);
        return true;
      },
      doesHandleEscapeOrTab = function doesHandleEscapeOrTab(
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ): boolean {
        if (event.key === "Escape") {
          event.preventDefault();
          onEscape?.(event);
          return true;
        }

        if (event.key === "Tab" && onTab) {
          onTab();
          return true;
        }

        return false;
      },
      doesHandleKeyDown = function doesHandleKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ): boolean {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          return doesHandleArrowKey(event.key, event);
        }

        if ((event.key === "Home" || event.key === "End") && isOpen) {
          return doesHandleHomeEndKey(event.key, event);
        }

        if (event.key === "Enter" && isOpen) {
          return doesHandleEnterKey(event);
        }

        if (isOpen && (event.key === "Escape" || event.key === "Tab")) {
          return doesHandleEscapeOrTab(event);
        }

        return false;
      };

    return {
      handleKeyDown: doesHandleKeyDown,
      scrollOptionIntoView: (element): void => {
        scrollIntoViewIfSupported(element ?? undefined, { block: "nearest" });
      },
    };
  };

export default useListboxNavigation;
