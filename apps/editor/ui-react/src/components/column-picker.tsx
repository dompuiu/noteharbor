import AnchoredPopover from "./anchored-popover";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";

interface ColumnChoicesProperties {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly disabledColumnKey: string | undefined;
  readonly onToggle: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

// One checkbox per hideable column, with the last visible data column disabled
// So the table can never lose every value. Shared by the rail's Columns
// Popover and the compact rail's one menu.
const ColumnChoices = function ColumnChoices({
    columns,
    disabledColumnKey,
    onToggle,
    visibleColumnKeys,
  }: ColumnChoicesProperties): JSX.Element[] {
    return columns.map((column) => {
      const returnValue = (
        <label className="table-columns-option" key={column.key}>
          <input
            checked={visibleColumnKeys.includes(column.key)}
            disabled={column.key === disabledColumnKey}
            onChange={() => {
              onToggle(column.key);
            }}
            type="checkbox"
          />
          <span>{column.label}</span>
        </label>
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
  // The heading plus the choices: the content both column menus render, so the
  // Two cannot drift apart.
  ColumnMenuBody = function ColumnMenuBody({
    columns,
    disabledColumnKey,
    onToggle,
    visibleColumnKeys,
  }: ColumnChoicesProperties): JSX.Element {
    return (
      <>
        <p className="table-columns-menu-heading">Visible columns</p>
        <ColumnChoices
          columns={columns}
          disabledColumnKey={disabledColumnKey}
          onToggle={onToggle}
          visibleColumnKeys={visibleColumnKeys}
        />
      </>
    );
  },
  // The Columns toolbar control and its checkbox menu. The shared popover shell
  // Portals the menu into <body> so the table's scroll containers cannot clip
  // It; the caller owns which columns are visible and what toggling one means.
  ColumnPicker = function ColumnPicker({
    columns,
    disabledColumnKey,
    onToggle,
    visibleColumnKeys,
  }: ColumnChoicesProperties): JSX.Element {
    return (
      <AnchoredPopover
        panelClass="table-columns-menu"
        // Land keyboard focus on the first choice, so Escape and Space work
        // Without a Tab. The shell falls back to the panel itself when every
        // Column is somehow disabled.
        initialFocus={(panel) => {
          const returnValue =
            panel.querySelector('input[type="checkbox"]:not(:disabled)') ??
            undefined;
          return returnValue;
        }}
        panelLabel="Visible columns"
        renderTrigger={({ open, triggerProps }) => {
          let resolvedClassName = "";
          if (open) {
            resolvedClassName = " table-columns-toggle--open";
          }
          return (
            <button
              {...triggerProps}
              aria-label="Columns"
              className={`button table-columns-toggle${resolvedClassName}`}
              title="Visible columns"
              type="button"
            >
              <ColumnsIcon />
              <span className="table-rail-button-label">Columns</span>
            </button>
          );
        }}
      >
        <ColumnMenuBody
          columns={columns}
          disabledColumnKey={disabledColumnKey}
          onToggle={onToggle}
          visibleColumnKeys={visibleColumnKeys}
        />
      </AnchoredPopover>
    );
  },
  columnPickerModule = {
    ColumnMenuBody,
    ColumnPicker,
  };

export default columnPickerModule;
