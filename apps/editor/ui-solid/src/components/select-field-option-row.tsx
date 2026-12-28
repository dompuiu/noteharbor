/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { Show, createEffect, createMemo } from "solid-js";
import HighlightMatch from "./highlight-match";
import type { JSX } from "@solidjs/web";
import ariaBoolean from "../lib/aria";
import selectFieldHelpersModule from "./select-field-helpers";

interface SelectOption {
  readonly ariaLabel?: string;
  readonly label: string;
  readonly value: string | number;
}

type SelectValue = string | number | undefined;

interface SelectOptionRowProperties {
  readonly choose: (option: SelectOption) => void;
  readonly filter: string;
  readonly highlighted: number;
  readonly index: number;
  readonly option: SelectOption;
  readonly optionId: (index: number) => string;
  readonly renderOptionAction:
    | ((option: SelectOption, index: number) => ReadonlyContent)
    | undefined;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  readonly setHighlighted: (index: number) => void;
  readonly value: SelectValue;
}

const { optionClassNameFor } = selectFieldHelpersModule,
  SelectOptionRow = function SelectOptionRow(
    properties: SelectOptionRowProperties,
  ): JSX.Element {
    const buttonState: { element?: LockedHTMLButtonElement } = {},
      isSelected = (): boolean =>
        String(properties.option.value) === String(properties.value ?? ""),
      isHighlighted = (): boolean =>
        properties.index === properties.highlighted,
      action = createMemo(() =>
        properties.renderOptionAction?.(properties.option, properties.index),
      ),
      row = (
        <button
          aria-label={properties.option.ariaLabel ?? properties.option.label}
          aria-selected={ariaBoolean(isSelected())}
          class={optionClassNameFor(
            properties.index,
            properties.highlighted,
            isSelected(),
          )}
          id={properties.optionId(properties.index)}
          onClick={(): void => {
            properties.choose(properties.option);
          }}
          onMouseDown={(event: LockedDOMMouseEvent): void => {
            event.preventDefault();
          }}
          onMouseEnter={(): void => {
            properties.setHighlighted(properties.index);
          }}
          ref={(element: LockedHTMLButtonElement | null): void => {
            buttonState.element = element ?? undefined;
          }}
          role="option"
          tabindex={-1}
          type="button"
        >
          <HighlightMatch
            query={properties.filter}
            text={properties.option.label}
          />
        </button>
      );
    createEffect(isHighlighted, (highlighted) => {
      if (highlighted) {
        properties.scrollOptionIntoView(buttonState.element);
      }
    });
    return (
      <Show when={action() !== null && action() !== undefined} fallback={row}>
        <div class="select-option-row" role="presentation">
          {row}
          {action()}
        </div>
      </Show>
    );
  };

export default SelectOptionRow;
