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

const doesHandleDeleteKey = function doesHandleDeleteKey({
    event,
    filtered,
    freeText,
    highlighted,
    isOpen,
    onDeleteOption,
    setHighlighted,
  }: {
    readonly event: LockedReactKeyboardEvent<LockedHTMLInputElement>;
    readonly filtered: readonly SelectOption[];
    readonly freeText: boolean;
    readonly highlighted: number;
    readonly isOpen: boolean;
    readonly onDeleteOption: ((option: SelectOption) => void) | undefined;
    readonly setHighlighted: (value: number) => void;
  }): boolean {
    if (event.key !== "Delete" || !freeText || !isOpen || highlighted < 0) {
      return false;
    }
    const target = filtered.at(highlighted);
    if (target && onDeleteOption) {
      event.preventDefault();
      setHighlighted(-1);
      onDeleteOption(target);
    }
    return true;
  },
  handleEnterKey = function handleEnterKey({
    choose,
    event,
    filtered,
    freeText,
    isOpen,
  }: {
    readonly choose: (option: SelectOption) => void;
    readonly event: LockedReactKeyboardEvent<LockedHTMLInputElement>;
    readonly filtered: readonly SelectOption[];
    readonly freeText: boolean;
    readonly isOpen: boolean;
  }): void {
    if (event.key !== "Enter") {
      return;
    }
    if (isOpen && filtered.length === 1) {
      event.preventDefault();
      choose(filtered[0]);
      return;
    }
    if (!freeText) {
      event.preventDefault();
    }
  },
  selectKeyDown = function selectKeyDown({
    choose,
    event,
    filtered,
    freeText,
    highlighted,
    isOpen,
    navigation,
    onDeleteOption,
    openList,
    setHighlighted,
  }: {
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
  }): void {
    if (!freeText && !isOpen && event.key === "Enter") {
      event.preventDefault();
      openList();
      return;
    }
    if (
      navigation.handleKeyDown(event) ||
      doesHandleDeleteKey({
        event,
        filtered,
        freeText,
        highlighted,
        isOpen,
        onDeleteOption,
        setHighlighted,
      })
    ) {
      return;
    }
    handleEnterKey({ choose, event, filtered, freeText, isOpen });
  },
  selectFieldKeyboardModule = {
    selectKeyDown,
  };

export default selectFieldKeyboardModule;
