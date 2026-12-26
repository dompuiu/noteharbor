"use no memo";

import type { ComponentProps, JSX } from "react";
import listboxChromeModule from "../lib/listbox-chrome";
import selectFieldHelpersModule from "./select-field-helpers";
import tagsFieldModule from "./tags-field";

interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly ariaLabel?: string;
}

type SelectValue = string | number | undefined;

interface SelectOptionRowOptions {
  readonly choose: (option: SelectOption) => void;
  readonly filter: string;
  readonly highlighted: number;
  readonly index: number;
  readonly option: SelectOption;
  readonly optionId: (index: number) => string;
  readonly renderOptionAction:
    | ((option: SelectOption, index: number) => LockedReactNode)
    | undefined;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  readonly setHighlighted: (index: number) => void;
  readonly value: SelectValue;
}

interface SelectOptionRowButtonProperties {
  readonly isSelected: boolean;
  readonly optionKey: string;
  readonly options: SelectOptionRowOptions;
}

type OptionButtonProperties = Omit<
  ComponentProps<"button">,
  "children" | "className"
>;

const { optionClassNameFor } = selectFieldHelpersModule,
  { optionRefFor } = listboxChromeModule,
  { HighlightMatch } = tagsFieldModule,
  optionMouseDownHandler = function optionMouseDownHandler(
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
  },
  createOptionClickHandler = function createOptionClickHandler(
    option: SelectOption,
    choose: (option: SelectOption) => void,
  ): () => void {
    return function handleOptionClick(): void {
      choose(option);
    };
  },
  createOptionMouseEnterHandler = function createOptionMouseEnterHandler(
    options: SelectOptionRowOptions,
  ): () => void {
    return function handleOptionMouseEnter(): void {
      options.setHighlighted(options.index);
    };
  },
  optionRowReferenceFor = function optionRowReferenceFor(
    options: SelectOptionRowOptions,
  ): ReturnType<typeof optionRefFor> {
    return optionRefFor(
      options.index === options.highlighted,
      options.scrollOptionIntoView,
    );
  },
  buildOptionButtonProperties = function buildOptionButtonProperties(
    options: SelectOptionRowOptions,
    isSelected: boolean,
  ): OptionButtonProperties {
    const { option } = options;
    return {
      "aria-label": option.ariaLabel ?? option.label,
      "aria-selected": isSelected,
      id: options.optionId(options.index),
      onClick: createOptionClickHandler(option, options.choose),
      onMouseDown: optionMouseDownHandler,
      onMouseEnter: createOptionMouseEnterHandler(options),
      ref: optionRowReferenceFor(options),
      role: "option",
      tabIndex: -1,
    };
  },
  SelectOptionRowButton = function SelectOptionRowButton(
    properties: SelectOptionRowButtonProperties,
  ): JSX.Element {
    const { isSelected, options } = properties;
    return (
      <button
        {...buildOptionButtonProperties(options, isSelected)}
        className={optionClassNameFor(
          options.index,
          options.highlighted,
          isSelected,
        )}
        type="button"
      >
        <HighlightMatch text={options.option.label} query={options.filter} />
      </button>
    );
  },
  renderOptionRowButton = function renderOptionRowButton(
    options: SelectOptionRowOptions,
    isSelected: boolean,
    optionKey: string,
  ): JSX.Element {
    return (
      <SelectOptionRowButton
        isSelected={isSelected}
        key={optionKey}
        optionKey={optionKey}
        options={options}
      />
    );
  },
  selectOptionRow = function selectOptionRow(
    options: SelectOptionRowOptions,
  ): JSX.Element {
    const isSelected =
        String(options.option.value) === String(options.value ?? ""),
      optionKey = `${String(options.option.value)}-${options.index}`,
      action = options.renderOptionAction?.(options.option, options.index),
      row = renderOptionRowButton(options, isSelected, optionKey);
    if (action === null || action === undefined) {
      return row;
    }
    return (
      <div className="select-option-row" key={optionKey} role="presentation">
        {row}
        {action}
      </div>
    );
  };

export default selectOptionRow;
