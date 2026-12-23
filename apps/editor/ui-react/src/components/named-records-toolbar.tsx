import type { JSX } from "react";

interface NamedRecordsToolbarProperties {
  readonly addButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  /** A save, a row operation or an open dialog freezes the button. */
  readonly busy: boolean;
  readonly confirmOpen: boolean;
  readonly isAdding: boolean;
  readonly itemLabel: string;
  readonly onAdd: () => void;
}

/* The Add button and the keyboard hint above the table. */
const NamedRecordsToolbar = function NamedRecordsToolbar({
  addButtonRef,
  busy,
  confirmOpen,
  isAdding,
  itemLabel,
  onAdd,
}: NamedRecordsToolbarProperties): JSX.Element {
  return (
    <div className="named-records-toolbar">
      <button
        aria-label={`Add ${itemLabel}`}
        className="icon-link button-primary"
        data-shortcut="a"
        disabled={busy || confirmOpen || isAdding}
        onClick={onAdd}
        ref={(element: LockedHTMLButtonElement | null): void => {
          Reflect.set(addButtonRef, "current", element);
        }}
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
