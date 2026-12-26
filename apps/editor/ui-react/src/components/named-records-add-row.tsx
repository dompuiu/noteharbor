"use no memo";

import type { NamedRecord, NamedRecordsColumn } from "../lib/named-records";
import type { JSX } from "react";

interface NamedRecordsAddRowProperties<T extends NamedRecord> {
  readonly canReorder: boolean;
  readonly draftName: string;
  readonly extraColumns: readonly NamedRecordsColumn<T>[];
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly itemLabel: string;
  readonly onCancel: () => void;
  readonly onDraftNameChange: (name: string) => void;
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onSave: () => void;
  readonly saving: boolean;
}

interface NamedRecordsAddActionsProperties {
  readonly onCancel: () => void;
  readonly onSave: () => void;
  readonly saving: boolean;
}

interface AddActionButtonProperties {
  readonly buttonClassName: string;
  readonly disabled: boolean;
  readonly label: string;
  readonly onClick: () => void;
}

interface NamedRecordsAddInputProperties {
  readonly draftName: string;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly itemLabel: string;
  readonly onDraftNameChange: (name: string) => void;
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly saving: boolean;
}

const AddActionButton = function AddActionButton(
    properties: AddActionButtonProperties,
  ): JSX.Element {
    return (
      <button
        className={properties.buttonClassName}
        disabled={properties.disabled}
        onClick={properties.onClick}
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  /* The row a new record is typed into: the same cells as a saved row, with the
     name field in place and Add/Cancel in the actions cell. */
  NamedRecordsAddActions = function NamedRecordsAddActions(
    properties: NamedRecordsAddActionsProperties,
  ): JSX.Element {
    return (
      <div className="inline-actions">
        <AddActionButton
          buttonClassName="button button-primary"
          disabled={properties.saving}
          label="Add"
          onClick={properties.onSave}
        />
        <AddActionButton
          buttonClassName="button"
          disabled={properties.saving}
          label="Cancel"
          onClick={properties.onCancel}
        />
      </div>
    );
  },
  createAddInputReferenceSetter = function createAddInputReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): (element: LockedHTMLInputElement | null) => void {
    return function setAddInputElement(
      element: LockedHTMLInputElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  createAddNameChangeHandler = function createAddNameChangeHandler(
    onDraftNameChange: (name: string) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleAddNameChange(
      event: LockedReactChangeEvent<LockedHTMLInputElement>,
    ): void {
      onDraftNameChange(event.target.value);
    };
  },
  NamedRecordsAddInput = function NamedRecordsAddInput(
    properties: NamedRecordsAddInputProperties,
  ): JSX.Element {
    return (
      <input
        aria-label={`New ${properties.itemLabel} name`}
        className="named-records-name-input"
        disabled={properties.saving}
        onChange={createAddNameChangeHandler(properties.onDraftNameChange)}
        onKeyDown={properties.onKeyDown}
        placeholder={`New ${properties.itemLabel} name`}
        ref={createAddInputReferenceSetter(properties.inputRef)}
        value={properties.draftName}
      />
    );
  },
  NamedRecordsAddExtraCells = function NamedRecordsAddExtraCells<
    T extends NamedRecord,
  >(properties: NamedRecordsAddRowProperties<T>): JSX.Element {
    return (
      <>
        {properties.extraColumns.map((column) => {
          const returnValue = (
            <td className={column.elementClass} key={column.key} />
          );
          return returnValue;
        })}
      </>
    );
  },
  NamedRecordsAddActionsCell = function NamedRecordsAddActionsCell<
    T extends NamedRecord,
  >(properties: NamedRecordsAddRowProperties<T>): JSX.Element {
    return (
      <td className="named-records-actions-cell">
        <NamedRecordsAddActions
          onCancel={properties.onCancel}
          onSave={properties.onSave}
          saving={properties.saving}
        />
      </td>
    );
  },
  NamedRecordsAddRow = function NamedRecordsAddRow<T extends NamedRecord>(
    properties: NamedRecordsAddRowProperties<T>,
  ): JSX.Element {
    return (
      <tr className="named-record-row named-record-row--editing">
        {properties.canReorder && <td className="named-records-drag-cell" />}
        <td className="named-records-name-cell">
          <NamedRecordsAddInput {...properties} />
        </td>
        <NamedRecordsAddExtraCells {...properties} />
        <td className="named-records-default-cell" />
        <NamedRecordsAddActionsCell {...properties} />
      </tr>
    );
  };

export default NamedRecordsAddRow;
