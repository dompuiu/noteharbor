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

/* The row a new record is typed into: the same cells as a saved row, with the
   name field in place and Add/Cancel in the actions cell. */
const NamedRecordsAddActions = function NamedRecordsAddActions({
    onCancel,
    onSave,
    saving,
  }: NamedRecordsAddActionsProperties): JSX.Element {
    return (
      <div className="inline-actions">
        <button
          className="button button-primary"
          disabled={saving}
          onClick={onSave}
          type="button"
        >
          Add
        </button>
        <button
          className="button"
          disabled={saving}
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
      </div>
    );
  },
  NamedRecordsAddRow = function NamedRecordsAddRow<T extends NamedRecord>({
    canReorder,
    draftName,
    extraColumns,
    inputRef,
    itemLabel,
    onCancel,
    onDraftNameChange,
    onKeyDown,
    onSave,
    saving,
  }: NamedRecordsAddRowProperties<T>): JSX.Element {
    return (
      <tr className="named-record-row named-record-row--editing">
        {canReorder && <td className="named-records-drag-cell" />}
        <td className="named-records-name-cell">
          <input
            aria-label={`New ${itemLabel} name`}
            className="named-records-name-input"
            disabled={saving}
            onChange={(
              event: LockedReactChangeEvent<LockedHTMLInputElement>,
            ) => {
              onDraftNameChange(event.target.value);
            }}
            onKeyDown={onKeyDown}
            placeholder={`New ${itemLabel} name`}
            ref={(element: LockedHTMLInputElement | null): void => {
              Reflect.set(inputRef, "current", element);
            }}
            value={draftName}
          />
        </td>
        {extraColumns.map((column) => {
          const returnValue = (
            <td className={column.elementClass} key={column.key} />
          );
          return returnValue;
        })}
        <td className="named-records-default-cell" />
        <td className="named-records-actions-cell">
          <NamedRecordsAddActions
            onCancel={onCancel}
            onSave={onSave}
            saving={saving}
          />
        </td>
      </tr>
    );
  };

export default NamedRecordsAddRow;
