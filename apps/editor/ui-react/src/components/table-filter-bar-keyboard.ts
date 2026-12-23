import type TableFilterBarTypes from "./table-filter-bar.types";

type TagNavigation = TableFilterBarTypes["tagNavigation"];

interface SearchKeyDownContext {
  readonly commitFilterDraft: () => void;
  readonly handOffToRows: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onEscape?: () => void;
  readonly tagListOpen: boolean;
  readonly tagNavigation: TagNavigation;
  readonly tagsField: boolean;
  readonly toggleCommitMode: () => void;
}

const doesHandleTagFieldArrow = function doesHandleTagFieldArrow(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): boolean {
    if (
      !context.tagsField ||
      event.shiftKey ||
      (event.key !== "ArrowDown" && event.key !== "ArrowUp")
    ) {
      return false;
    }

    if (!context.tagNavigation.handleKeyDown(event)) {
      // A closed list only opens downward; the upward press still stays in
      // The field.
      event.preventDefault();
    }
    return true;
  },
  doesHandleShiftEnter = function doesHandleShiftEnter(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    toggleCommitMode: () => void,
  ): boolean {
    if (event.key !== "Enter" || !event.shiftKey) {
      return false;
    }

    event.preventDefault();
    if (!event.repeat) {
      toggleCommitMode();
    }
    return true;
  },
  doesHandleEnterKey = function doesHandleEnterKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): boolean {
    if (event.key !== "Enter") {
      return false;
    }

    if (context.tagNavigation.handleKeyDown(event)) {
      return true;
    }

    event.preventDefault();
    context.commitFilterDraft();
    return true;
  },
  doesHandleTagEscapeKey = function doesHandleTagEscapeKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): boolean {
    if (!context.tagListOpen || event.key !== "Escape") {
      return false;
    }
    return context.tagNavigation.handleKeyDown(event);
  },
  doesHandleArrowDownKey = function doesHandleArrowDownKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    handOffToRows: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void,
  ): boolean {
    if (event.key !== "ArrowDown" || event.shiftKey) {
      return false;
    }

    // Plain Down hands off to the first row; Shift+Down stays in the field.
    handOffToRows(event);
    return true;
  },
  handleEscapeKey = function handleEscapeKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    onEscape: (() => void) | undefined,
    handOffToRows: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void,
  ): void {
    if (event.key !== "Escape") {
      return;
    }

    // A dialog-owned bar dismisses the dialog from its own field; the Table
    // Hands the cursor to the first row instead.
    if (onEscape) {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    }

    // Escape leaves the field without clearing the draft or reaching the
    // Table's row/anchor Escape handling. Like ArrowDown, it lands on the
    // First row so the table has a visible cursor to continue from.
    event.stopPropagation();
    handOffToRows(event);
  },
  handleSearchKeyInput = function handleSearchKeyInput(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): void {
    const isHandled =
      doesHandleTagFieldArrow(event, context) ||
      doesHandleShiftEnter(event, context.toggleCommitMode) ||
      doesHandleEnterKey(event, context) ||
      doesHandleTagEscapeKey(event, context) ||
      doesHandleArrowDownKey(event, context.handOffToRows);

    if (isHandled) {
      return;
    }

    handleEscapeKey(event, context.onEscape, context.handOffToRows);
  };

export default handleSearchKeyInput;
