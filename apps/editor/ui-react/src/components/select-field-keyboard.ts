interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly ariaLabel?: string;
}

interface ListboxNavigationKeyHandler {
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ) => boolean;
}

interface SelectKeyDownOptions {
  readonly choose: (option: SelectOption) => void;
  readonly event: LockedReactKeyboardEvent<LockedHTMLInputElement>;
  readonly filtered: readonly SelectOption[];
  readonly freeText: boolean;
  readonly highlighted: number;
  readonly isOpen: boolean;
  readonly navigation: ListboxNavigationKeyHandler;
  readonly onDeleteOption: ((option: SelectOption) => void) | undefined;
  readonly openList: () => void;
  readonly setHighlighted: (value: number) => void;
}

const doesHandleDeleteKey = function doesHandleDeleteKey(
    options: SelectKeyDownOptions,
  ): boolean {
    const { event, filtered, freeText, highlighted, isOpen, onDeleteOption } =
        options,
      target = filtered.at(highlighted);
    if (event.key !== "Delete" || !freeText || !isOpen || highlighted < 0) {
      return false;
    }
    if (target && onDeleteOption) {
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
    if (isOpen && filtered.length === 1) {
      event.preventDefault();
      options.choose(filtered[0]);
      return;
    }
    if (!freeText) {
      event.preventDefault();
    }
  },
  selectKeyDown = function selectKeyDown(options: SelectKeyDownOptions): void {
    const { event, freeText, isOpen } = options;
    if (!freeText && !isOpen && event.key === "Enter") {
      event.preventDefault();
      options.openList();
      return;
    }
    if (
      options.navigation.handleKeyDown(event) ||
      doesHandleDeleteKey(options)
    ) {
      return;
    }
    handleEnterKey(options);
  },
  selectFieldKeyboardModule = {
    selectKeyDown,
  };

export default selectFieldKeyboardModule;
