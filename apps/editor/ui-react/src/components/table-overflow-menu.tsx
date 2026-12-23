import AnchoredPopover from "./anchored-popover";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import columnPickerModule from "./column-picker";

interface TableOverflowMenuProperties {
  readonly canResetView: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly disabledColumnKey: string | undefined;
  readonly onResetView?: () => void;
  readonly onToggleColumn: (key: string) => void;
  readonly resetTitle: string;
  readonly visibleColumnKeys: readonly string[];
}

// The compact rail's one menu (container < 960px): Reset view and the column
// Choices travel together once the trailing cluster is out of words. The two
// Controls are the same components the wide rail shows, so nothing about
// Resetting a view or toggling a column changes with the width.
const { ColumnMenuBody } = columnPickerModule,
  OverflowMenuGlyph = function OverflowMenuGlyph(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="15"
      >
        <circle cx="5" cy="12" r="1.4" />
        <circle cx="12" cy="12" r="1.4" />
        <circle cx="19" cy="12" r="1.4" />
      </svg>
    );
  },
  TableOverflowMenu = function TableOverflowMenu({
    canResetView,
    columns,
    disabledColumnKey,
    onResetView,
    onToggleColumn,
    resetTitle,
    visibleColumnKeys,
  }: TableOverflowMenuProperties): JSX.Element {
    return (
      <AnchoredPopover
        align="end"
        panelClass="table-columns-menu table-overflow-menu"
        initialFocus={(panel) =>
          panel.querySelector("button, input:not(:disabled)") ?? undefined
        }
        panelLabel="View options"
        renderTrigger={({ open, triggerProps }) => {
          let resolvedClassName = "";
          if (open) {
            resolvedClassName = " table-columns-toggle--open";
          }
          return (
            <button
              {...triggerProps}
              aria-label="View options"
              className={`button table-overflow-toggle${resolvedClassName}`}
              title="View options"
              type="button"
            >
              <OverflowMenuGlyph />
            </button>
          );
        }}
      >
        {({ close }) => {
          const returnValue = (
            <>
              {canResetView && (
                <button
                  className="table-overflow-reset"
                  onClick={() => {
                    onResetView?.();
                    close();
                  }}
                  title={resetTitle}
                  type="button"
                >
                  Reset view
                </button>
              )}
              <ColumnMenuBody
                columns={columns}
                disabledColumnKey={disabledColumnKey}
                onToggle={onToggleColumn}
                visibleColumnKeys={visibleColumnKeys}
              />
            </>
          );
          return returnValue;
        }}
      </AnchoredPopover>
    );
  };

export default TableOverflowMenu;
