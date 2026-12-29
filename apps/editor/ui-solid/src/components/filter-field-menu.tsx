/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import AnchoredPopover from "./anchored-popover";
import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import ariaBoolean from "../lib/aria";
import decorativeSvgReference from "../lib/svg-a11y";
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

type AnchoredPopoverProperties = Parameters<typeof AnchoredPopover>[0];
type FilterTriggerArguments = Parameters<
  AnchoredPopoverProperties["renderTrigger"]
>[0];

// The field picker inside the table's filter bar. It reads as a small pill in
// The field, but opens a menu instead of the native <select> so the arrow,
// Type scale and selected state match the rest of the toolbar.
const FilterFieldChevron = function FilterFieldChevron(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2.4"
        viewBox="0 0 24 24"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    );
  },
  resolveFilterPopoverClassName = function resolveFilterPopoverClassName(
    popoverClassName: string | undefined,
  ): string {
    if (popoverClassName === undefined || popoverClassName.length === 0) {
      return "table-filter-menu";
    }
    return `table-filter-menu ${popoverClassName}`;
  },
  resolveTriggerClassName = function resolveTriggerClassName(
    isOpen: boolean,
  ): string {
    if (!isOpen) {
      return "table-filter-field";
    }
    return "table-filter-field table-filter-field--open";
  },
  focusCheckedFilterField = function focusCheckedFilterField(
    panel: LockedHTMLElement,
  ): LockedElement | undefined {
    const checkedOption = panel.querySelector(
      '[role="menuitemradio"][aria-checked="true"]',
    );
    if (checkedOption) {
      return checkedOption;
    }
    return undefined;
  },
  handleFilterFieldKeyDown = function handleFilterFieldKeyDown(
    event: LockedDOMKeyboardEvent,
    panel: LockedHTMLDivElement | undefined,
  ): void {
    handleMenuNavigation(event, panel, '[role="menuitemradio"]');
  },
  FilterFieldTrigger = function FilterFieldTrigger(properties: {
    readonly label: string;
    readonly open: boolean;
    readonly triggerProps: FilterTriggerArguments["triggerProps"];
  }): JSX.Element {
    return (
      <button
        {...properties.triggerProps}
        aria-label={`Filter field: ${properties.label}`}
        class={resolveTriggerClassName(properties.open)}
        type="button"
      >
        <span class="table-filter-field-label">{properties.label}</span>
        <FilterFieldChevron />
      </button>
    );
  },
  FilterFieldMenuItem = function FilterFieldMenuItem(properties: {
    readonly close: () => void;
    readonly onChange: (key: string) => void;
    readonly option: FilterFieldOption;
    readonly value: string;
  }): JSX.Element {
    return (
      <button
        aria-checked={ariaBoolean(properties.option.key === properties.value)}
        class="table-filter-menu-item"
        onClick={(): void => {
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
  FilterFieldMenuContent = function FilterFieldMenuContent(properties: {
    readonly close: () => void;
    readonly onChange: (key: string) => void;
    readonly options: readonly FilterFieldOption[];
    readonly value: string;
  }): JSX.Element {
    return (
      <>
        <p class="table-filter-menu-heading">Filter field</p>
        <For each={properties.options} keyed={(option) => option.key}>
          {(option) => {
            const item = (
              <FilterFieldMenuItem
                close={properties.close}
                onChange={properties.onChange}
                option={option()}
                value={properties.value}
              />
            );
            return item;
          }}
        </For>
      </>
    );
  },
  FilterFieldMenu = function FilterFieldMenu(
    properties: FilterFieldMenuProperties,
  ): JSX.Element {
    const currentLabel = function currentLabel(): string {
        const current = properties.options.find(
          (option) => option.key === properties.value,
        );
        if (current) {
          return current.label;
        }
        return "All fields";
      },
      renderTrigger = function renderTrigger(
        arguments_: FilterTriggerArguments,
      ): JSX.Element {
        return (
          <FilterFieldTrigger
            label={currentLabel()}
            open={arguments_.open()}
            triggerProps={arguments_.triggerProps}
          />
        );
      };
    return (
      <AnchoredPopover
        initialFocus={focusCheckedFilterField}
        onKeyDown={handleFilterFieldKeyDown}
        panelClass={resolveFilterPopoverClassName(properties.popoverClassName)}
        panelLabel="Filter field"
        renderTrigger={renderTrigger}
        role="menu"
      >
        {({ close }) => {
          const content = (
            <FilterFieldMenuContent
              close={close}
              onChange={properties.onChange}
              options={properties.options}
              value={properties.value}
            />
          );
          return content;
        }}
      </AnchoredPopover>
    );
  };

export default FilterFieldMenu;
