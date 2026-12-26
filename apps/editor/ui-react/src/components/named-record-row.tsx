"use no memo";

import type { ComponentProps, JSX } from "react";
import type { NamedRecord } from "../lib/named-records";
import type NamedRecordRowTypes from "./named-record-row-types";
import namedRecordRowPartsModule from "./named-record-row-parts";

type NamedRecordRowProperties<T extends NamedRecord> =
  NamedRecordRowTypes<T>["NamedRecordRowProperties"];

type RecordRowAttributes = Omit<
  ComponentProps<"tr">,
  "children" | "className" | "ref"
>;

const {
    DragHandleButton,
    modifierClass,
    recordActionContent,
    recordNameContent,
    recordStarContent,
    recordStarLabel,
  } = namedRecordRowPartsModule,
  resolveRecordRowClassName = function resolveRecordRowClassName<
    T extends NamedRecord,
  >(properties: NamedRecordRowProperties<T>): string {
    return `named-record-row${modifierClass(
      properties.isFocused,
      "named-record-row--focused",
    )}${modifierClass(properties.isEditing, "named-record-row--editing")}${modifierClass(properties.isDragging, "named-record-row--dragging")}`;
  },
  buildRecordRowAttributes = function buildRecordRowAttributes<
    T extends NamedRecord,
  >(properties: NamedRecordRowProperties<T>): RecordRowAttributes {
    return {
      onBlur: properties.onRowBlur,
      onDragLeave: properties.onDragLeave,
      onDragOver: properties.onDragOver,
      onDrop: properties.onDrop,
      onFocus: properties.onFocus,
      onKeyDown: properties.onRowKeyDown,
      onMouseDown: properties.onMouseDown,
      onMouseUp: properties.onMouseUp,
      tabIndex: 0,
    };
  },
  RecordDragCell = function RecordDragCell<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): JSX.Element | undefined {
    if (!properties.canReorder) {
      return undefined;
    }
    return (
      <td className="named-records-drag-cell">
        <DragHandleButton
          onDragEnd={properties.onDragEnd}
          onDragStart={properties.onDragStart}
          recordName={properties.record.name}
        />
      </td>
    );
  },
  RecordExtraCells = function RecordExtraCells<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): JSX.Element {
    return (
      <>
        {properties.extraColumns.map((column) => {
          const returnValue = (
            <td className={column.elementClass} key={column.key}>
              {column.render(properties.record)}
            </td>
          );
          return returnValue;
        })}
      </>
    );
  },
  resolveStarClassName = function resolveStarClassName(
    record: NamedRecord,
  ): string {
    return `named-record-star${modifierClass(
      record.isDefault,
      "named-record-star--on",
    )}`;
  },
  RecordStarCell = function RecordStarCell<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): JSX.Element {
    return (
      <td className="named-records-default-cell">
        <button
          aria-label={recordStarLabel(properties.record)}
          aria-pressed={properties.record.isDefault}
          className={resolveStarClassName(properties.record)}
          disabled={properties.record.isDefault || properties.isBusy}
          onClick={properties.onSetDefault}
          type="button"
        >
          {recordStarContent(properties.record)}
        </button>
      </td>
    );
  },
  RecordActionsCell = function RecordActionsCell<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): JSX.Element {
    return (
      <td className="named-records-actions-cell">
        {recordActionContent(properties)}
      </td>
    );
  },
  NamedRecordRow = function NamedRecordRow<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): JSX.Element {
    return (
      <tr
        className={resolveRecordRowClassName(properties)}
        {...buildRecordRowAttributes(properties)}
        ref={properties.registerRow}
      >
        <RecordDragCell {...properties} />
        <td className="named-records-name-cell">
          {recordNameContent(properties)}
        </td>
        <RecordExtraCells {...properties} />
        <RecordStarCell {...properties} />
        <RecordActionsCell {...properties} />
      </tr>
    );
  };

export default NamedRecordRow;
