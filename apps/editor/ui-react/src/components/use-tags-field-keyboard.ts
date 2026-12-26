"use no memo";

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

interface TagsFieldKeyboardState {
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handlePaste: (event: TagsClipboardEvent) => void;
  readonly navigation: ReturnType<typeof useListboxNavigation>;
}

const doesHandleBackspaceKey = function doesHandleBackspaceKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    options: TagsFieldKeyboardOptions,
  ): boolean {
    if (
      event.key !== "Backspace" ||
      options.input ||
      options.value.length === 0
    ) {
      return false;
    }
    event.preventDefault();
    options.removeTag(options.value.at(-1) ?? "");
    return true;
  },
  doesHandleArrowDownKey = function doesHandleArrowDownKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    options: TagsFieldKeyboardOptions,
  ): boolean {
    if (
      event.key !== "ArrowDown" ||
      !options.onArrowDown ||
      (options.isOpen && options.navList.length > 0)
    ) {
      return false;
    }
    // Suggestion dropdown is closed (or has nothing to suggest): let the
    // Parent move focus elsewhere (e.g. into table rows) instead of
    // Opening the dropdown. While open with suggestions, ArrowDown keeps
    // Navigating them (handled below).
    options.onArrowDown(event);
    return true;
  },
  doesHandleEscapeKey = function doesHandleEscapeKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    options: TagsFieldKeyboardOptions,
  ): boolean {
    if (event.key !== "Escape" || !options.isOpen) {
      return false;
    }
    // Escape dismisses the list first and must not reach the surface
    // Around the field (the bulk Tag panel), or one key would close both.
    options.closeSuggestions();
    event.stopPropagation();
    return true;
  },
  doesHandleDismissedEnterKey = function doesHandleDismissedEnterKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    options: TagsFieldKeyboardOptions,
  ): boolean {
    const highlightedSuggestion = options.navList[options.highlighted];
    if (
      event.key !== "Enter" ||
      options.isOpen ||
      options.highlighted < 0 ||
      !highlightedSuggestion
    ) {
      return false;
    }
    // A dismissed list can leave a highlight on the suggestion the user
    // Walked to; Enter commits that, not the raw draft.
    event.preventDefault();
    options.pick(highlightedSuggestion);
    return true;
  },
  doesHandleCommitKey = function doesHandleCommitKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    options: TagsFieldKeyboardOptions,
  ): boolean {
    if (event.key !== "Enter" && event.key !== ",") {
      return false;
    }
    event.preventDefault();
    options.pick();
    return true;
  },
  doesHandleTagsEditKey = function doesHandleTagsEditKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    options: TagsFieldKeyboardOptions,
  ): boolean {
    return (
      doesHandleBackspaceKey(event, options) ||
      doesHandleArrowDownKey(event, options) ||
      doesHandleEscapeKey(event, options) ||
      doesHandleDismissedEnterKey(event, options)
    );
  },
  handleKeys = function handleKeys(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    options: TagsFieldKeyboardOptions,
    navigation: ReturnType<typeof useListboxNavigation>,
  ): void {
    if (
      doesHandleTagsEditKey(event, options) ||
      navigation.handleKeyDown(event) ||
      doesHandleCommitKey(event, options)
    ) {
      return;
    }
    // Tab is intentionally not intercepted: it moves focus to the next
    // Element, and the blur handler below closes the dropdown.
  },
  handlePasteEvent = function handlePasteEvent(
    event: TagsClipboardEvent,
    options: TagsFieldKeyboardOptions,
  ): void {
    const text = event.clipboardData.getData("text");
    if (!text.includes(",")) {
      return;
    }

    event.preventDefault();
    options.commitRaw(options.input + text);
    options.setIsOpen(false);
  },
  useKeyboardNavigation = function useKeyboardNavigation(
    options: TagsFieldKeyboardOptions,
  ): ReturnType<typeof useListboxNavigation> {
    return useListboxNavigation({
      closedArrow: "openAndMove",
      highlighted: options.highlighted,
      isOpen: options.isOpen,
      onOpen: (): void => {
        options.setIsOpen(true);
      },
      onPick: (index): void => {
        options.pick(options.navList[index]);
      },
      optionCount: options.navList.length,
      setHighlighted: options.setHighlighted,
    });
  },
  useTagsFieldKeyboard = function useTagsFieldKeyboard(
    options: TagsFieldKeyboardOptions,
  ): TagsFieldKeyboardState {
    const navigation = useKeyboardNavigation(options);
    return {
      handleKeyDown: (event): void => {
        handleKeys(event, options, navigation);
      },
      handlePaste: (event): void => {
        handlePasteEvent(event, options);
      },
      navigation,
    };
  };

export default useTagsFieldKeyboard;
