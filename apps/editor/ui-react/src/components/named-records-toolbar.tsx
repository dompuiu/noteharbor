import type { RefObject } from "react";

interface NamedRecordsToolbarProperties {
  addButtonRef: RefObject<HTMLButtonElement | null>;
  /** A save, a row operation or an open dialog freezes the button. */
  busy: boolean;
  confirmOpen: boolean;
  isAdding: boolean;
  itemLabel: string;
  onAdd: () => void;
}

/* The Add button and the keyboard hint above the table. */
const NamedRecordsToolbar = function NamedRecordsToolbar({
  addButtonRef,
  busy,
  confirmOpen,
  isAdding,
  itemLabel,
  onAdd,
}: NamedRecordsToolbarProperties) {
  return (
    <div className="named-records-toolbar">
      <button
        aria-label={`Add ${itemLabel}`}
        className="icon-link button-primary"
        data-shortcut="a"
        disabled={busy || confirmOpen || isAdding}
        onClick={onAdd}
        ref={addButtonRef}
        type="button"
      >
        Add {itemLabel}
      </button>
      <p className="table-helper-text">
        Press <kbd>&uarr;</kbd>/<kbd>&darr;</kbd> to browse rows, <kbd>a</kbd>{" "}
        to add, or <kbd>e</kbd>/<kbd>d</kbd> to rename/delete a focused row.
      </p>
    </div>
  );
};

export default NamedRecordsToolbar;
