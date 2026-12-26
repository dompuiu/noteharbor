"use no memo";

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

const createAddButtonReferenceSetter = function createAddButtonReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): (element: LockedHTMLButtonElement | null) => void {
    return function setAddButtonElement(
      element: LockedHTMLButtonElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  NamedRecordsAddButton = function NamedRecordsAddButton(
    properties: NamedRecordsToolbarProperties,
  ): JSX.Element {
    const isDisabled =
      properties.busy || properties.confirmOpen || properties.isAdding;
    return (
      <button
        aria-label={`Add ${properties.itemLabel}`}
        className="icon-link button-primary"
        data-shortcut="a"
        disabled={isDisabled}
        onClick={properties.onAdd}
        ref={createAddButtonReferenceSetter(properties.addButtonRef)}
        type="button"
      >
        Add {properties.itemLabel}
      </button>
    );
  },
  /* The Add button and the keyboard hint above the table. */
  NamedRecordsToolbar = function NamedRecordsToolbar(
    properties: NamedRecordsToolbarProperties,
  ): JSX.Element {
    return (
      <div className="named-records-toolbar">
        <NamedRecordsAddButton {...properties} />
        <p className="table-helper-text">
          Press <kbd>&uarr;</kbd>/<kbd>&darr;</kbd> to browse rows, <kbd>a</kbd>{" "}
          to add, or <kbd>e</kbd>/<kbd>d</kbd> to rename/delete a focused row.
        </p>
      </div>
    );
  };

export default NamedRecordsToolbar;
