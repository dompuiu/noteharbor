/* oxlint-disable eslint/max-lines-per-function -- Column choice keeps its checkbox state and guarded toggle handler together. */
import AnchoredPopover from "./anchored-popover";
import type DomainTypes from "../types/domain";
import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import decorativeSvgReference from "../lib/svg-a11y";

interface ColumnChoicesProperties {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly disabledColumnKey: string | undefined;
  readonly onToggle: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

type AnchoredPopoverProperties = Parameters<typeof AnchoredPopover>[0];
type ColumnPickerTriggerArguments = Parameters<
  AnchoredPopoverProperties["renderTrigger"]
>[0];

// One checkbox per hideable column, with the last visible data column disabled
// So the table can never lose every value. Shared by the rail's Columns
// Popover and the compact rail's one menu.
const ColumnChoice = function ColumnChoice(properties: {
    readonly column: DomainTypes.TableColumn;
    readonly disabledColumnKey: string | undefined;
    readonly onToggle: (key: string) => void;
    readonly visibleColumnKeys: readonly string[];
  }): JSX.Element {
    return (
      <label class="table-columns-option">
        <input
          checked={properties.visibleColumnKeys.includes(properties.column.key)}
          disabled={properties.column.key === properties.disabledColumnKey}
          onChange={(event: LockedDOMInputElementEvent): void => {
            if (properties.column.key === properties.disabledColumnKey) {
              Reflect.set(
                event.currentTarget,
                "checked",
                properties.visibleColumnKeys.includes(properties.column.key),
              );
              return;
            }
            properties.onToggle(properties.column.key);
          }}
          type="checkbox"
        />
        <span>{properties.column.label}</span>
      </label>
    );
  },
  ColumnChoices = function ColumnChoices(
    properties: ColumnChoicesProperties,
  ): JSX.Element {
    return (
      <For each={properties.columns} keyed={(column) => column.key}>
        {(column) => {
          const choice = (
            <ColumnChoice
              column={column()}
              disabledColumnKey={properties.disabledColumnKey}
              onToggle={properties.onToggle}
              visibleColumnKeys={properties.visibleColumnKeys}
            />
          );
          return choice;
        }}
      </For>
    );
  },
  ColumnsIcon = function ColumnsIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        fill="none"
        height="15"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.8"
        viewBox="0 0 24 24"
        width="15"
      >
        <rect height="16" rx="2" width="18" x="3" y="4" />
        <path d="M9 4v16M15 4v16" />
      </svg>
    );
  },
  ColumnPickerTrigger = function ColumnPickerTrigger(
    properties: ColumnPickerTriggerArguments,
  ): JSX.Element {
    return (
      <button
        {...properties.triggerProps}
        aria-label="Columns"
        class={[
          "button table-columns-toggle",
          { "table-columns-toggle--open": properties.open() },
        ]}
        title="Visible columns"
        type="button"
      >
        <ColumnsIcon />
        <span class="table-rail-button-label">Columns</span>
      </button>
    );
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
        <p class="table-columns-menu-heading">Visible columns</p>
        <ColumnChoices
          columns={properties.columns}
          disabledColumnKey={properties.disabledColumnKey}
          onToggle={properties.onToggle}
          visibleColumnKeys={properties.visibleColumnKeys}
        />
      </>
    );
  },
  renderColumnPickerTrigger = function renderColumnPickerTrigger(
    arguments_: ColumnPickerTriggerArguments,
  ): JSX.Element {
    return <ColumnPickerTrigger {...arguments_} />;
  },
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
        <ColumnMenuBody
          columns={properties.columns}
          disabledColumnKey={properties.disabledColumnKey}
          onToggle={properties.onToggle}
          visibleColumnKeys={properties.visibleColumnKeys}
        />
      </AnchoredPopover>
    );
  },
  columnPickerModule = {
    ColumnMenuBody,
    ColumnPicker,
  };

export default columnPickerModule;
