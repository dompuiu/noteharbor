import type { ComponentProps, JSX } from "react";
import AnchoredPopover from "./anchored-popover";
import handleMenuNavigation from "../lib/menu-navigation";

interface FilterFieldOption {
  readonly key: string;
  readonly label: string;
}

interface FilterFieldMenuProperties {
  readonly onChange: (key: string) => void;
  readonly options: readonly FilterFieldOption[];
  readonly popoverClassName?: string;
  readonly value: string;
}

interface FilterFieldTriggerProperties {
  readonly label: string;
  readonly open: boolean;
  readonly triggerProps: FilterTriggerArguments["triggerProps"];
}

interface FilterFieldMenuContentProperties {
  readonly close: () => void;
  readonly onChange: (key: string) => void;
  readonly options: readonly FilterFieldOption[];
  readonly value: string;
}

interface FilterFieldMenuItemProperties {
  readonly option: FilterFieldOption;
  readonly value: string;
  readonly onChange: (key: string) => void;
  readonly close: () => void;
}

type AnchoredPopoverProperties = ComponentProps<typeof AnchoredPopover>;
type FilterTriggerArguments = Parameters<
  AnchoredPopoverProperties["renderTrigger"]
>[0];
type FilterMenuChildrenArguments = Parameters<
  Exclude<NonNullable<AnchoredPopoverProperties["children"]>, LockedReactNode>
>[0];

// The field picker inside the table's filter bar. It reads as a small pill in
// The field, but opens a menu instead of the native <select> so the arrow,
// Type scale and selected state match the rest of the toolbar. The shared
// Popover shell owns Escape, dismissal and positioning, and menuNavigation
// Owns the roving focus; this file picks which items the traversal walks.
const FilterFieldChevron = function FilterFieldChevron(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.4"
        viewBox="0 0 24 24"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    );
  },
  resolveFilterPopoverClassName = function resolveFilterPopoverClassName(
    popoverClassName: string | undefined,
  ): string {
    if (popoverClassName !== undefined && popoverClassName.length > 0) {
      return `table-filter-menu ${popoverClassName}`;
    }
    return "table-filter-menu";
  },
  resolveTriggerClassName = function resolveTriggerClassName(
    isOpen: boolean,
  ): string {
    if (isOpen) {
      return "table-filter-field table-filter-field--open";
    }
    return "table-filter-field";
  },
  focusCheckedFilterField = function focusCheckedFilterField(
    panel: LockedHTMLElement,
  ): LockedElement | undefined {
    return (
      panel.querySelector('[role="menuitemradio"][aria-checked="true"]') ??
      undefined
    );
  },
  handleFilterFieldKeyDown = function handleFilterFieldKeyDown(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    panel: LockedHTMLDivElement | undefined,
  ): void {
    handleMenuNavigation(event.nativeEvent, panel, '[role="menuitemradio"]');
  },
  FilterFieldTrigger = function FilterFieldTrigger(
    properties: FilterFieldTriggerProperties,
  ): JSX.Element {
    return (
      <button
        {...properties.triggerProps}
        aria-label={`Filter field: ${properties.label}`}
        className={resolveTriggerClassName(properties.open)}
        type="button"
      >
        <span className="table-filter-field-label">{properties.label}</span>
        <FilterFieldChevron />
      </button>
    );
  },
  createFilterTriggerRenderer = function createFilterTriggerRenderer(
    label: string,
  ): (arguments_: FilterTriggerArguments) => JSX.Element {
    return function renderFilterTrigger(
      arguments_: FilterTriggerArguments,
    ): JSX.Element {
      return (
        <FilterFieldTrigger
          label={label}
          open={arguments_.open}
          triggerProps={arguments_.triggerProps}
        />
      );
    };
  },
  FilterFieldMenuItem = function FilterFieldMenuItem(
    properties: FilterFieldMenuItemProperties,
  ): JSX.Element {
    return (
      <button
        aria-checked={properties.option.key === properties.value}
        className="table-filter-menu-item"
        onClick={() => {
          properties.close();
          properties.onChange(properties.option.key);
        }}
        role="menuitemradio"
        type="button"
      >
        {properties.option.label}
      </button>
    );
  },
  collectFilterFieldMenuItems = function collectFilterFieldMenuItems(
    properties: FilterFieldMenuContentProperties,
  ): readonly JSX.Element[] {
    return properties.options.map((option) => {
      const returnValue = (
        <FilterFieldMenuItem
          close={properties.close}
          key={option.key}
          onChange={properties.onChange}
          option={option}
          value={properties.value}
        />
      );
      return returnValue;
    });
  },
  FilterFieldMenuContent = function FilterFieldMenuContent(
    properties: FilterFieldMenuContentProperties,
  ): JSX.Element {
    return (
      <>
        <p className="table-filter-menu-heading">Filter field</p>
        {collectFilterFieldMenuItems(properties)}
      </>
    );
  },
  createFilterMenuContent = function createFilterMenuContent(
    properties: FilterFieldMenuProperties,
  ): (arguments_: FilterMenuChildrenArguments) => JSX.Element {
    return function renderFilterFieldMenuContent({
      close,
    }: FilterMenuChildrenArguments): JSX.Element {
      return (
        <FilterFieldMenuContent
          close={close}
          onChange={properties.onChange}
          options={properties.options}
          value={properties.value}
        />
      );
    };
  },
  buildFilterFieldPopoverProperties =
    function buildFilterFieldPopoverProperties(
      properties: FilterFieldMenuProperties,
    ): AnchoredPopoverProperties {
      const current = properties.options.find(
        (option) => option.key === properties.value,
      );
      return {
        children: createFilterMenuContent(properties),
        initialFocus: focusCheckedFilterField,
        onKeyDown: handleFilterFieldKeyDown,
        panelClass: resolveFilterPopoverClassName(properties.popoverClassName),
        panelLabel: "Filter field",
        renderTrigger: createFilterTriggerRenderer(
          current?.label ?? "All fields",
        ),
        role: "menu",
      };
    },
  FilterFieldMenu = function FilterFieldMenu(
    properties: FilterFieldMenuProperties,
  ): JSX.Element {
    return (
      <AnchoredPopover {...buildFilterFieldPopoverProperties(properties)} />
    );
  };

export default FilterFieldMenu;
