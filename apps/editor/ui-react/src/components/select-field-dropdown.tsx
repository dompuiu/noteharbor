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

const SelectFieldDropdown = function SelectFieldDropdown({
  ariaLabel,
  choose,
  dropdownRef,
  filter,
  filtered,
  getPosition,
  highlighted,
  listboxId,
  listboxLabel,
  optionId,
  renderOptionAction,
  scrollOptionIntoView,
  setHighlighted,
  value,
}: SelectFieldDropdownProperties): JSX.Element | undefined {
  const position = getPosition();

  if (position === undefined) {
    return undefined;
  }

  return createPortal(
    <div
      aria-label={listboxLabel ?? `${ariaLabel} options`}
      className="tags-filter-dropdown select-dropdown"
      id={listboxId}
      ref={(element: LockedHTMLDivElement | null): void => {
        Reflect.set(dropdownRef, "current", element);
      }}
      role="listbox"
      style={{ position: "fixed", ...position }}
    >
      {filtered.map((option, index) => {
        const returnValue = selectOptionRow({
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
        });
        return returnValue;
      })}
      {filtered.length === 0 && (
        <div
          className="muted"
          style={{ fontSize: "0.82rem", padding: "6px 8px" }}
        >
          No matches.
        </div>
      )}
    </div>,
    document.body,
  );
};

export default SelectFieldDropdown;
