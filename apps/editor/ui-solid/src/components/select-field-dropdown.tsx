/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import { For, Show } from "solid-js";
import { type JSX, Portal } from "@solidjs/web";
import SelectOptionRow from "./select-field-option-row";

interface SelectOption {
  readonly ariaLabel?: string;
  readonly label: string;
  readonly value: string | number;
}

interface FloatingListPosition {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

interface SelectFieldDropdownProperties {
  readonly ariaLabel: string;
  readonly choose: (option: SelectOption) => void;
  readonly dropdownReference: { current?: LockedHTMLDivElement };
  readonly filter: string;
  readonly filtered: readonly SelectOption[];
  readonly highlighted: number;
  readonly listboxId: string;
  readonly listboxLabel: string | undefined;
  readonly optionId: (index: number) => string;
  readonly position: FloatingListPosition | undefined;
  readonly renderOptionAction:
    | ((option: SelectOption, index: number) => ReadonlyContent)
    | undefined;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  readonly setHighlighted: (index: number) => void;
  readonly value: string | number | undefined;
}

const resolveDropdownAriaLabel = function resolveDropdownAriaLabel(
    properties: SelectFieldDropdownProperties,
  ): string {
    return properties.listboxLabel ?? `${properties.ariaLabel} options`;
  },
  resolveDropdownStyle = function resolveDropdownStyle(
    position: FloatingListPosition,
  ): JSX.CSSProperties {
    const style: JSX.CSSProperties = {
      left: `${position.left}px`,
      "max-height": `${position.maxHeight}px`,
      position: "fixed",
      width: `${position.width}px`,
    };
    if (position.top !== undefined) {
      style.top = `${position.top}px`;
    }
    if (position.bottom !== undefined) {
      style.bottom = `${position.bottom}px`;
    }
    return style;
  },
  NoMatchesRow = function NoMatchesRow(): JSX.Element {
    return (
      <div class="muted" style={{ "font-size": "0.82rem", padding: "6px 8px" }}>
        No matches.
      </div>
    );
  },
  SelectFieldDropdown = function SelectFieldDropdown(
    properties: SelectFieldDropdownProperties,
  ): JSX.Element {
    return (
      <Show when={properties.position}>
        {(position) => {
          const dropdown = (
            <Portal mount={document.body}>
              <div
                aria-label={resolveDropdownAriaLabel(properties)}
                class="tags-filter-dropdown select-dropdown"
                id={properties.listboxId}
                ref={(element: LockedHTMLDivElement | null): void => {
                  properties.dropdownReference.current = element ?? undefined;
                }}
                role="listbox"
                style={resolveDropdownStyle(position())}
              >
                <For each={properties.filtered}>
                  {(option, index) => {
                    const row = (
                      <SelectOptionRow
                        choose={properties.choose}
                        filter={properties.filter}
                        highlighted={properties.highlighted}
                        index={index()}
                        option={option}
                        optionId={properties.optionId}
                        renderOptionAction={properties.renderOptionAction}
                        scrollOptionIntoView={properties.scrollOptionIntoView}
                        setHighlighted={properties.setHighlighted}
                        value={properties.value}
                      />
                    );
                    return row;
                  }}
                </For>
                <Show when={properties.filtered.length === 0}>
                  <NoMatchesRow />
                </Show>
              </div>
            </Portal>
          );
          return dropdown;
        }}
      </Show>
    );
  };

export default SelectFieldDropdown;
