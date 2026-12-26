"use no memo";

import type { ComponentProps, JSX } from "react";
import AnchoredPopover from "./anchored-popover";
import type DomainTypes from "../types/domain";

interface ColumnChoicesProperties {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly disabledColumnKey: string | undefined;
  readonly onToggle: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

interface ColumnChoiceProperties {
  readonly column: DomainTypes.TableColumn;
  readonly disabledColumnKey: string | undefined;
  readonly onToggle: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

type AnchoredPopoverProperties = ComponentProps<typeof AnchoredPopover>;
type ColumnPickerTriggerArguments = Parameters<
  AnchoredPopoverProperties["renderTrigger"]
>[0];

// One checkbox per hideable column, with the last visible data column disabled
// So the table can never lose every value. Shared by the rail's Columns
// Popover and the compact rail's one menu.
const resolveColumnToggleClassName = function resolveColumnToggleClassName(
    isOpen: boolean,
  ): string {
    if (isOpen) {
      return " table-columns-toggle--open";
    }
    return "";
  },
  ColumnChoice = function ColumnChoice(
    options: ColumnChoiceProperties,
  ): JSX.Element {
    return (
      <label className="table-columns-option">
        <input
          checked={options.visibleColumnKeys.includes(options.column.key)}
          disabled={options.column.key === options.disabledColumnKey}
          onChange={() => {
            options.onToggle(options.column.key);
          }}
          type="checkbox"
        />
        <span>{options.column.label}</span>
      </label>
    );
  },
  ColumnChoices = function ColumnChoices(
    properties: ColumnChoicesProperties,
  ): JSX.Element[] {
    return properties.columns.map((column) => {
      const returnValue = (
        <ColumnChoice
          column={column}
          disabledColumnKey={properties.disabledColumnKey}
          key={column.key}
          onToggle={properties.onToggle}
          visibleColumnKeys={properties.visibleColumnKeys}
        />
      );
      return returnValue;
    });
  },
  ColumnsIcon = function ColumnsIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        width="15"
      >
        <rect height="16" rx="2" width="18" x="3" y="4" />
        <path d="M9 4v16M15 4v16" />
      </svg>
    );
  },
  ColumnPickerTrigger = function ColumnPickerTrigger({
    open,
    triggerProps,
  }: ColumnPickerTriggerArguments): JSX.Element {
    return (
      <button
        {...triggerProps}
        aria-label="Columns"
        className={`button table-columns-toggle${resolveColumnToggleClassName(open)}`}
        title="Visible columns"
        type="button"
      >
        <ColumnsIcon />
        <span className="table-rail-button-label">Columns</span>
      </button>
    );
  },
  renderColumnPickerTrigger = function renderColumnPickerTrigger(
    arguments_: ColumnPickerTriggerArguments,
  ): JSX.Element {
    return <ColumnPickerTrigger {...arguments_} />;
  },
  focusFirstColumnChoice = function focusFirstColumnChoice(
    panel: LockedHTMLElement,
  ): LockedElement | undefined {
    return (
      panel.querySelector('input[type="checkbox"]:not(:disabled)') ?? undefined
    );
  },
  // The heading plus the choices: the content both column menus render, so the
  // Two cannot drift apart.
  ColumnMenuBody = function ColumnMenuBody(
    properties: ColumnChoicesProperties,
  ): JSX.Element {
    return (
      <>
        <p className="table-columns-menu-heading">Visible columns</p>
        <ColumnChoices
          columns={properties.columns}
          disabledColumnKey={properties.disabledColumnKey}
          onToggle={properties.onToggle}
          visibleColumnKeys={properties.visibleColumnKeys}
        />
      </>
    );
  },
  // The Columns toolbar control and its checkbox menu. The shared popover shell
  // Portals the menu into <body> so the table's scroll containers cannot clip
  // It; the caller owns which columns are visible and what toggling one means.
  ColumnPicker = function ColumnPicker(
    properties: ColumnChoicesProperties,
  ): JSX.Element {
    return (
      <AnchoredPopover
        initialFocus={focusFirstColumnChoice}
        panelClass="table-columns-menu"
        panelLabel="Visible columns"
        renderTrigger={renderColumnPickerTrigger}
      >
        <ColumnMenuBody {...properties} />
      </AnchoredPopover>
    );
  },
  columnPickerModule = {
    ColumnMenuBody,
    ColumnPicker,
  };

export default columnPickerModule;
