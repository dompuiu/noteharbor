import listboxChromeModule from "../lib/listbox-chrome";

interface SelectOption {
  readonly ariaLabel?: string;
  readonly label: string;
  readonly value: string | number;
}

type SelectValue = string | number | undefined;

const { highlightedClassName } = listboxChromeModule,
  labelFor = function labelFor(
    options: readonly SelectOption[],
    value: SelectValue,
  ): string {
    const match = options.find(
      (option) => String(option.value) === String(value ?? ""),
    );
    return match?.label ?? "";
  },
  matches = function matches(
    options: readonly SelectOption[],
    query: string,
  ): readonly SelectOption[] {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return options;
    }
    return options.filter((option) =>
      option.label.toLowerCase().includes(needle),
    );
  },
  nextHighlightFor = function nextHighlightFor(count: number): number {
    if (count > 0) {
      return 0;
    }
    return -1;
  },
  applyFreeTextChange = function applyFreeTextChange(options: {
    readonly next: string;
    readonly nextMatches: readonly SelectOption[];
    readonly onChange: ((value: string | number) => void) | undefined;
    readonly setFilter: (value: string) => void;
    readonly setHighlighted: (value: number) => void;
    readonly setIsOpen: (isValue: boolean) => void;
  }): void {
    options.onChange?.(options.next);
    options.setFilter(options.next);
    options.setHighlighted(-1);
    options.setIsOpen(options.nextMatches.length > 0);
  },
  applyTypedChange = function applyTypedChange(options: {
    readonly next: string;
    readonly nextMatches: readonly SelectOption[];
    readonly setFilter: (value: string) => void;
    readonly setHighlighted: (value: number) => void;
    readonly setInput: (value: string) => void;
    readonly setIsOpen: (isValue: boolean) => void;
  }): void {
    options.setInput(options.next);
    options.setFilter(options.next);
    options.setIsOpen(true);
    options.setHighlighted(nextHighlightFor(options.nextMatches.length));
  },
  activeDescendantFor = function activeDescendantFor(
    isOpen: boolean,
    highlighted: number,
    optionId: (index: number) => string,
  ): string | undefined {
    if (isOpen && highlighted >= 0) {
      return optionId(highlighted);
    }
    return undefined;
  },
  placeholderFor = function placeholderFor(
    selectedLabel: string,
    placeholder: string,
  ): string | undefined {
    if (selectedLabel) {
      return undefined;
    }
    return placeholder;
  },
  optionClassNameFor = function optionClassNameFor(
    index: number,
    highlighted: number,
    isSelected: boolean,
  ): string {
    let elementClass = `tags-filter-option${highlightedClassName(index === highlighted)}`;
    if (isSelected) {
      elementClass += " is-selected";
    }
    return elementClass;
  },
  selectFieldHelpersModule = {
    activeDescendantFor,
    applyFreeTextChange,
    applyTypedChange,
    labelFor,
    matches,
    optionClassNameFor,
    placeholderFor,
  };

export default selectFieldHelpersModule;
