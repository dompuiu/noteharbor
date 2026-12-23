import type { JSX } from "react";
import listboxChromeModule from "../lib/listbox-chrome";
import selectFieldHelpersModule from "./select-field-helpers";
import tagsFieldModule from "./tags-field";

interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly ariaLabel?: string;
}

type SelectValue = string | number | undefined;

const { optionClassNameFor } = selectFieldHelpersModule,
  { optionRefFor } = listboxChromeModule,
  { HighlightMatch } = tagsFieldModule,
  selectOptionRow = function selectOptionRow({
    choose,
    filter,
    highlighted,
    index,
    option,
    optionId,
    renderOptionAction,
    scrollOptionIntoView,
    setHighlighted,
    value,
  }: {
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
  }): JSX.Element {
    const isSelected = String(option.value) === String(value ?? ""),
      key = `${String(option.value)}-${index}`,
      action = renderOptionAction?.(option, index),
      elementClass = optionClassNameFor(index, highlighted, isSelected),
      resolvedReference = optionRefFor(
        index === highlighted,
        scrollOptionIntoView,
      ),
      row = (
        <button
          aria-label={option.ariaLabel ?? option.label}
          aria-selected={isSelected}
          className={elementClass}
          id={optionId(index)}
          key={key}
          onClick={() => {
            choose(option);
          }}
          onMouseDown={(
            event: LockedReactMouseEvent<LockedHTMLButtonElement>,
          ) => {
            event.preventDefault();
          }}
          onMouseEnter={() => {
            setHighlighted(index);
          }}
          ref={resolvedReference}
          role="option"
          tabIndex={-1}
          type="button"
        >
          <HighlightMatch text={option.label} query={filter} />
        </button>
      );
    if (action !== null && action !== undefined) {
      return (
        <div className="select-option-row" key={key} role="presentation">
          {row}
          {action}
        </div>
      );
    }
    return row;
  };

export default selectOptionRow;
