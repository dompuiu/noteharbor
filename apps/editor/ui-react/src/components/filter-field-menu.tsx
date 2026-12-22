import AnchoredPopover from "./anchored-popover";
import handleMenuNavigation from "../lib/menu-navigation";

interface FilterFieldOption {
  key: string;
  label: string;
}

interface FilterFieldMenuProperties {
  onChange: (key: string) => void;
  options: FilterFieldOption[];
  popoverClassName?: string;
  value: string;
}

// The field picker inside the table's filter bar. It reads as a small pill in
// The field, but opens a menu instead of the native <select> so the arrow,
// Type scale and selected state match the rest of the toolbar. The shared
// Popover shell owns Escape, dismissal and positioning, and menuNavigation
// Owns the roving focus; this file picks which items the traversal walks.
const FilterFieldChevron = function FilterFieldChevron() {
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
  FilterFieldMenu = function FilterFieldMenu({
    onChange,
    options,
    popoverClassName = "",
    value,
  }: FilterFieldMenuProperties) {
    const current = options.find((option) => option.key === value);

    let resolvedClassName;
    if (popoverClassName) {
      resolvedClassName = ` ${popoverClassName}`;
    } else {
      resolvedClassName = "";
    }
    return (
      <AnchoredPopover
        panelClass={`table-filter-menu${resolvedClassName}`}
        // Land keyboard focus on the checked field, so arrows move from the
        // Current choice rather than the top of the list.
        initialFocus={(panel) => {
          const returnValue =
            panel.querySelector(
              '[role="menuitemradio"][aria-checked="true"]',
            ) ?? undefined;
          return returnValue;
        }}
        panelLabel="Filter field"
        onKeyDown={(event, panel) => {
          const returnValue = handleMenuNavigation(
            event.nativeEvent,
            panel,
            '[role="menuitemradio"]',
          );
          return returnValue;
        }}
        renderTrigger={({ open, triggerProps }) => {
          let resolvedClassName;
          if (open) {
            resolvedClassName = " table-filter-field--open";
          } else {
            resolvedClassName = "";
          }
          return (
            <button
              {...triggerProps}
              aria-label={`Filter field: ${current?.label ?? "All fields"}`}
              className={`table-filter-field${resolvedClassName}`}
              type="button"
            >
              <span className="table-filter-field-label">
                {current?.label ?? "All fields"}
              </span>
              <FilterFieldChevron />
            </button>
          );
        }}
        role="menu"
      >
        {({ close }) => {
          const returnValue = (
            <>
              <p className="table-filter-menu-heading">Filter field</p>
              {options.map((option) => {
                const returnValue = (
                  <button
                    aria-checked={option.key === value}
                    className="table-filter-menu-item"
                    key={option.key}
                    onClick={() => {
                      close();
                      onChange(option.key);
                    }}
                    role="menuitemradio"
                    type="button"
                  >
                    {option.label}
                  </button>
                );
                return returnValue;
              })}
            </>
          );
          return returnValue;
        }}
      </AnchoredPopover>
    );
  };

export default FilterFieldMenu;
