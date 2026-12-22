import AnchoredPopover from "./anchored-popover";
import type DomainTypes from "../types/domain";
import columnPickerModule from "./column-picker";

interface TableOverflowMenuProperties {
  canResetView: boolean;
  columns: DomainTypes.TableColumn[];
  disabledColumnKey: string | undefined;
  onResetView?: () => void;
  onToggleColumn: (key: string) => void;
  resetTitle: string;
  visibleColumnKeys: string[];
}

// The compact rail's one menu (container < 960px): Reset view and the column
// Choices travel together once the trailing cluster is out of words. The two
// Controls are the same components the wide rail shows, so nothing about
// Resetting a view or toggling a column changes with the width.
const { ColumnMenuBody } = columnPickerModule,
  OverflowMenuGlyph = function OverflowMenuGlyph() {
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
  }: TableOverflowMenuProperties) {
    return (
      <AnchoredPopover
        align="end"
        panelClass="table-columns-menu table-overflow-menu"
        initialFocus={(panel) =>
          panel.querySelector("button, input:not(:disabled)") ?? undefined
        }
        panelLabel="View options"
        renderTrigger={({ open, triggerProps }) => {
          let resolvedClassName;
          if (open) {
            resolvedClassName = " table-columns-toggle--open";
          } else {
            resolvedClassName = "";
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
              {Boolean(canResetView) && (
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
