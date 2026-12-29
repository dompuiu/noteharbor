interface SelectOption {
  readonly ariaLabel?: string;
  readonly label: string;
  readonly value: string | number;
}

interface ListboxNavigationKeyHandler {
  readonly handleKeyDown: (event: LockedDOMKeyboardEvent) => boolean;
}

interface SelectKeyDownOptions {
  readonly choose: (option: SelectOption) => void;
  readonly filtered: readonly SelectOption[];
  readonly freeText: boolean;
  readonly highlighted: number;
  readonly isOpen: boolean;
  readonly navigation: ListboxNavigationKeyHandler;
  readonly onDeleteOption: ((option: SelectOption) => void) | undefined;
  readonly openList: () => void;
  readonly setHighlighted: (value: number) => void;
  readonly event: LockedDOMKeyboardEvent;
}

const doesHandleDeleteKey = function doesHandleDeleteKey(
    options: SelectKeyDownOptions,
  ): boolean {
    const { event, filtered, freeText, highlighted, isOpen, onDeleteOption } =
        options,
      target = filtered.at(highlighted),
      isDelete = event.key === "Delete";
    if (!isDelete || !freeText || !isOpen || highlighted < 0) {
      return false;
    }
    if (target !== undefined && onDeleteOption !== undefined) {
      event.preventDefault();
      options.setHighlighted(-1);
      onDeleteOption(target);
    }
    return true;
  },
  handleEnterKey = function handleEnterKey(
    options: SelectKeyDownOptions,
  ): void {
    const { event, filtered, freeText, isOpen } = options;
    if (event.key !== "Enter") {
      return;
    }
    if (!isOpen || filtered.length !== 1) {
      if (!freeText) {
        event.preventDefault();
      }
      return;
    }
    event.preventDefault();
    options.choose(filtered[0]);
  },
  selectKeyDown = function selectKeyDown(options: SelectKeyDownOptions): void {
    const { event, freeText, isOpen } = options,
      isClosedEnter = !freeText && !isOpen && event.key === "Enter";
    if (isClosedEnter) {
      event.preventDefault();
      options.openList();
      return;
    }
    if (
      doesHandleDeleteKey(options) ||
      options.navigation.handleKeyDown(event)
    ) {
      return;
    }
    handleEnterKey(options);
  },
  selectFieldKeyboardModule = {
    selectKeyDown,
  };

export default selectFieldKeyboardModule;
