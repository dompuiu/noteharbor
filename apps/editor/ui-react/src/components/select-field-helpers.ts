import listboxChromeModule from "../lib/listbox-chrome";
import { useState } from "react";

interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly ariaLabel?: string;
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
  applyFreeTextChange = function applyFreeTextChange({
    next,
    nextMatches,
    onChange,
    setFilter,
    setHighlighted,
    setIsOpen,
  }: {
    readonly next: string;
    readonly nextMatches: readonly SelectOption[];
    readonly onChange: ((value: string | number) => void) | undefined;
    readonly setFilter: (value: string) => void;
    readonly setHighlighted: (value: number) => void;
    readonly setIsOpen: (isValue: boolean) => void;
  }): void {
    onChange?.(next);
    setFilter(next);
    setHighlighted(-1);
    setIsOpen(nextMatches.length > 0);
  },
  applyTypedChange = function applyTypedChange({
    next,
    nextMatches,
    setFilter,
    setHighlighted,
    setInput,
    setIsOpen,
  }: {
    readonly next: string;
    readonly nextMatches: readonly SelectOption[];
    readonly setFilter: (value: string) => void;
    readonly setHighlighted: (value: number) => void;
    readonly setInput: (value: string) => void;
    readonly setIsOpen: (isValue: boolean) => void;
  }): void {
    setInput(next);
    setFilter(next);
    setIsOpen(true);
    setHighlighted(nextHighlightFor(nextMatches.length));
  },
  fieldClassNameFor = function fieldClassNameFor(
    wrapperClassName: string,
  ): string {
    if (wrapperClassName) {
      return ` ${wrapperClassName}`;
    }
    return "";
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
  useSelectFieldSync = function useSelectFieldSync({
    freeText,
    isOpen,
    selectedLabel,
    setFilter,
    setInput,
  }: {
    readonly freeText: boolean;
    readonly isOpen: boolean;
    readonly selectedLabel: string;
    readonly setFilter: (value: string) => void;
    readonly setInput: (value: string) => void;
  }): void {
    const [fieldSyncKey, setFieldSyncKey] = useState({
      freeText,
      isOpen,
      selectedLabel,
    });
    if (
      fieldSyncKey.freeText === freeText &&
      fieldSyncKey.isOpen === isOpen &&
      fieldSyncKey.selectedLabel === selectedLabel
    ) {
      return;
    }

    setFieldSyncKey({ freeText, isOpen, selectedLabel });
    if (freeText || isOpen) {
      return;
    }

    setInput(selectedLabel);
    setFilter("");
  },
  selectFieldHelpersModule = {
    activeDescendantFor,
    applyFreeTextChange,
    applyTypedChange,
    fieldClassNameFor,
    labelFor,
    matches,
    optionClassNameFor,
    placeholderFor,
    useSelectFieldSync,
  };

export default selectFieldHelpersModule;
