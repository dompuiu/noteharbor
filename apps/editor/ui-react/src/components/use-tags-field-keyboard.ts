import type { Dispatch, SetStateAction } from "react";
import useListboxNavigation from "../lib/use-listbox-navigation";

interface TagsClipboardEvent {
  readonly clipboardData: { readonly getData: (format: string) => string };
  readonly preventDefault: () => void;
}

interface TagsFieldKeyboardOptions {
  readonly closeSuggestions: () => void;
  readonly commitRaw: (raw: string) => void;
  readonly highlighted: number;
  readonly input: string;
  readonly isOpen: boolean;
  readonly navList: readonly string[];
  readonly onArrowDown:
    | ((event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void)
    | undefined;
  readonly pick: (entry?: string) => void;
  readonly removeTag: (tag: string) => void;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly value: readonly string[];
}

const useTagsFieldKeyboard = function useTagsFieldKeyboard({
  closeSuggestions,
  commitRaw,
  highlighted,
  input,
  isOpen,
  navList,
  onArrowDown,
  pick,
  removeTag,
  setHighlighted,
  setIsOpen,
  value,
}: TagsFieldKeyboardOptions): {
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handlePaste: (event: TagsClipboardEvent) => void;
  readonly navigation: {
    readonly handleKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLElement>,
    ) => boolean;
    readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  };
} {
  const navigation = useListboxNavigation({
      closedArrow: "openAndMove",
      highlighted,
      isOpen,
      onOpen: () => {
        setIsOpen(true);
      },
      onPick: (index) => {
        pick(navList[index]);
      },
      optionCount: navList.length,
      setHighlighted,
    }),
    doesHandleBackspaceKey = function doesHandleBackspaceKey(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): boolean {
      if (event.key !== "Backspace" || input || value.length === 0) {
        return false;
      }
      event.preventDefault();
      removeTag(value.at(-1) ?? "");
      return true;
    },
    doesHandleArrowDownKey = function doesHandleArrowDownKey(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): boolean {
      if (
        event.key !== "ArrowDown" ||
        !onArrowDown ||
        (isOpen && navList.length > 0)
      ) {
        return false;
      }
      // Suggestion dropdown is closed (or has nothing to suggest): let the
      // Parent move focus elsewhere (e.g. into table rows) instead of
      // Opening the dropdown. While open with suggestions, ArrowDown keeps
      // Navigating them (handled below).
      onArrowDown(event);
      return true;
    },
    doesHandleEscapeKey = function doesHandleEscapeKey(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): boolean {
      if (event.key !== "Escape" || !isOpen) {
        return false;
      }
      // Escape dismisses the list first and must not reach the surface
      // Around the field (the bulk Tag panel), or one key would close both.
      closeSuggestions();
      event.stopPropagation();
      return true;
    },
    doesHandleDismissedEnterKey = function doesHandleDismissedEnterKey(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): boolean {
      const highlightedSuggestion = navList[highlighted];
      if (
        event.key !== "Enter" ||
        isOpen ||
        highlighted < 0 ||
        !highlightedSuggestion
      ) {
        return false;
      }
      // A dismissed list can leave a highlight on the suggestion the user
      // Walked to; Enter commits that, not the raw draft.
      event.preventDefault();
      pick(highlightedSuggestion);
      return true;
    },
    doesHandleCommitKey = function doesHandleCommitKey(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): boolean {
      if (event.key !== "Enter" && event.key !== ",") {
        return false;
      }
      event.preventDefault();
      pick();
      return true;
    },
    doesHandleTagsEditKey = function doesHandleTagsEditKey(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): boolean {
      return (
        doesHandleBackspaceKey(event) ||
        doesHandleArrowDownKey(event) ||
        doesHandleEscapeKey(event) ||
        doesHandleDismissedEnterKey(event)
      );
    },
    handleKeyDown = function handleKeyDown(
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ): void {
      if (
        doesHandleTagsEditKey(event) ||
        navigation.handleKeyDown(event) ||
        doesHandleCommitKey(event)
      ) {
        return;
      }
      // Tab is intentionally not intercepted: it moves focus to the next
      // Element, and the blur handler below closes the dropdown.
    },
    handlePaste = function handlePaste(event: TagsClipboardEvent): void {
      const text = event.clipboardData.getData("text");
      if (!text.includes(",")) {
        return;
      }

      event.preventDefault();
      commitRaw(input + text);
      setIsOpen(false);
    };

  return { handleKeyDown, handlePaste, navigation };
};

export default useTagsFieldKeyboard;
