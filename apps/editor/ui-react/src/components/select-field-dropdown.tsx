"use no memo";

import type { CSSProperties, JSX } from "react";
import { createPortal } from "react-dom";
import selectOptionRow from "./select-field-option-row";

interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly ariaLabel?: string;
}

interface SelectFieldDropdownProperties {
  readonly ariaLabel: string;
  readonly choose: (option: SelectOption) => void;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly filter: string;
  readonly filtered: readonly SelectOption[];
  readonly getPosition: () => CSSProperties | undefined;
  readonly highlighted: number;
  readonly listboxId: string;
  readonly listboxLabel: string | undefined;
  readonly optionId: (index: number) => string;
  readonly renderOptionAction:
    | ((option: SelectOption, index: number) => LockedReactNode)
    | undefined;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  readonly setHighlighted: (index: number) => void;
  readonly value: string | number | undefined;
}

interface DropdownListProperties {
  readonly properties: SelectFieldDropdownProperties;
}

type OptionRowOptions = Parameters<typeof selectOptionRow>[0];

const buildOptionRowOptions = function buildOptionRowOptions(
    properties: SelectFieldDropdownProperties,
    option: SelectOption,
    index: number,
  ): OptionRowOptions {
    return {
      choose: properties.choose,
      filter: properties.filter,
      highlighted: properties.highlighted,
      index,
      option,
      optionId: properties.optionId,
      renderOptionAction: properties.renderOptionAction,
      scrollOptionIntoView: properties.scrollOptionIntoView,
      setHighlighted: properties.setHighlighted,
      value: properties.value,
    };
  },
  SelectOptionRows = function SelectOptionRows(
    properties: SelectFieldDropdownProperties,
  ): JSX.Element {
    return (
      <>
        {properties.filtered.map((option, index) =>
          selectOptionRow(buildOptionRowOptions(properties, option, index)),
        )}
      </>
    );
  },
  NoMatchesRow = function NoMatchesRow(): JSX.Element {
    return (
      <div
        className="muted"
        style={{ fontSize: "0.82rem", padding: "6px 8px" }}
      >
        No matches.
      </div>
    );
  },
  resolveDropdownAriaLabel = function resolveDropdownAriaLabel(
    properties: SelectFieldDropdownProperties,
  ): string {
    return properties.listboxLabel ?? `${properties.ariaLabel} options`;
  },
  DropdownListBody = function DropdownListBody(
    properties: SelectFieldDropdownProperties,
  ): JSX.Element {
    return (
      <>
        <SelectOptionRows {...properties} />
        {properties.filtered.length === 0 && <NoMatchesRow />}
      </>
    );
  },
  resolveDropdownStyle = function resolveDropdownStyle(
    properties: Readonly<SelectFieldDropdownProperties>,
  ): CSSProperties {
    return { position: "fixed", ...properties.getPosition() };
  },
  DropdownList = function DropdownList(
    properties: DropdownListProperties,
  ): JSX.Element {
    const { properties: dropdownProperties } = properties;
    return (
      <div
        aria-label={resolveDropdownAriaLabel(dropdownProperties)}
        className="tags-filter-dropdown select-dropdown"
        id={dropdownProperties.listboxId}
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(dropdownProperties.dropdownRef, "current", element);
        }}
        role="listbox"
        style={resolveDropdownStyle(dropdownProperties)}
      >
        <DropdownListBody {...dropdownProperties} />
      </div>
    );
  },
  SelectFieldDropdown = function SelectFieldDropdown(
    properties: SelectFieldDropdownProperties,
  ): JSX.Element | undefined {
    const position = properties.getPosition();
    if (position === undefined) {
      return undefined;
    }
    return createPortal(
      <DropdownList properties={properties} />,
      document.body,
    );
  };

export default SelectFieldDropdown;
