import type {
  Dispatch,
  KeyboardEvent as ReactKeyboardEvent,
  SetStateAction,
} from "react";
import { scrollIntoViewIfSupported } from "./scrollIntoView";

type ListboxArrowKey = "ArrowDown" | "ArrowUp";

let arrowStep = function arrowStep(key: string): -1 | 1 {
  if (key === "ArrowDown") {
    return 1;
  }
  return -1;
};

interface UseListboxNavigationOptions {
  // Number of options the open list paints.
  optionCount: number;
  highlighted: number;
  setHighlighted: Dispatch<SetStateAction<number>>;
  isOpen: boolean;
  // What a closed list does with an arrow. The Select opens on the current
  // Value, the tag field opens on the arrow's first option, and the Table's
  // Filter opens downward only.
  closedArrow?: "openAtValue" | "openAndMove" | "downOnly";
  // Select opts in; the tag fields leave Home/End alone.
  homeEnd?: boolean;
  onOpen?: (key: ListboxArrowKey) => void;
  onPick?: (index: number) => void;
  // Called after Escape's default is prevented, so each field keeps its own
  // Propagation rule.
  onEscape?: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onTab?: () => void;
}

interface ListboxNavigation {
  handleKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => boolean;
  scrollOptionIntoView: (element: HTMLElement | null | undefined) => void;
}

// The combobox key map the three suggestion lists share: ArrowUp/Down walk
// The options and wrap, a closed list opens on the arrow the caller allows,
// Home/End jump to an end when opted in, Enter picks the highlighted option,
// Escape dismisses the list, and Tab closes it behind the focus move. The
// Caller keeps the keys around the map — the tag field's Backspace and comma,
// The filter's Shift+Enter and its row hand-off — and its own Enter fallback.
export const useListboxNavigation = function useListboxNavigation({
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
  const opensOn = function opensOn(key: ListboxArrowKey): boolean {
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
    handleKeyDown = function handleKeyDown(
      event: ReactKeyboardEvent<HTMLElement>,
    ): boolean {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!isOpen) {
          if (!opensOn(event.key)) {
            return false;
          }

          event.preventDefault();
          onOpen?.(event.key);

          if (closedArrow === "openAndMove") {
            move(arrowStep(event.key));
          }

          return true;
        }

        event.preventDefault();
        move(arrowStep(event.key));
        return true;
      }

      if ((event.key === "Home" || event.key === "End") && isOpen) {
        if (!homeEnd) {
          return false;
        }

        event.preventDefault();

        if (optionCount) {
          let value3;
          if (event.key === "Home") {
            value3 = 0;
          } else {
            value3 = optionCount - 1;
          }
          setHighlighted(value3);
        }

        return true;
      }

      if (event.key === "Enter" && isOpen) {
        if (highlighted < 0 || highlighted >= optionCount) {
          return false;
        }

        event.preventDefault();
        onPick?.(highlighted);
        return true;
      }

      if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        onEscape?.(event);
        return true;
      }

      if (event.key === "Tab" && isOpen && onTab) {
        onTab();
        return true;
      }

      return false;
    };

  return {
    handleKeyDown,
    scrollOptionIntoView: (element) => {
      scrollIntoViewIfSupported(element ?? undefined, { block: "nearest" });
    },
  };
};
