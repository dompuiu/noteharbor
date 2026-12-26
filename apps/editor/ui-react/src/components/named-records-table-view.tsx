"use no memo";

import namedRecordsModule, {
  type NamedRecord,
  type NamedRecordsColumn,
} from "../lib/named-records";
import type { JSX } from "react";
import NamedRecordsAddRow from "./named-records-add-row";
import type NamedRecordsTableTypes from "./named-records-table-types";
import namedRecordsBodyRowModule from "./named-records-body-row";

type GridProperties<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["gridProperties"];

interface NamedRecordsHeaderRowProperties<T extends NamedRecord> {
  readonly canReorder: boolean;
  readonly extraColumns: readonly NamedRecordsColumn<T>[];
}

interface NamedRecordsAddRowValues<T extends NamedRecord> {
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

const { showsEmptyRow } = namedRecordsModule,
  { NamedRecordBodyRow } = namedRecordsBodyRowModule,
  NamedRecordsHeaderExtraCells = function NamedRecordsHeaderExtraCells<
    T extends NamedRecord,
  >(properties: NamedRecordsHeaderRowProperties<T>): JSX.Element {
    return (
      <>
        {properties.extraColumns.map((column) => {
          const returnValue = (
            <th className={column.elementClass} key={column.key} scope="col">
              {column.header}
            </th>
          );
          return returnValue;
        })}
      </>
    );
  },
  NamedRecordsHeaderRow = function NamedRecordsHeaderRow<T extends NamedRecord>(
    properties: NamedRecordsHeaderRowProperties<T>,
  ): JSX.Element {
    return (
      <tr>
        {properties.canReorder && <th className="named-records-drag-cell" />}
        <th scope="col">Name</th>
        <NamedRecordsHeaderExtraCells {...properties} />
        <th scope="col">Default</th>
        <th scope="col">Actions</th>
      </tr>
    );
  },
  NamedRecordsBodyRows = function NamedRecordsBodyRows<T extends NamedRecord>(
    properties: GridProperties<T>,
  ): JSX.Element {
    return (
      <>
        {properties.records.map((record) => {
          const returnValue = (
            <NamedRecordBodyRow
              key={record.id}
              {...properties}
              record={record}
            />
          );
          return returnValue;
        })}
      </>
    );
  },
  buildNamedRecordsAddRowProperties =
    function buildNamedRecordsAddRowProperties<T extends NamedRecord>(
      properties: GridProperties<T>,
    ): NamedRecordsAddRowValues<T> {
      const { editing } = properties;
      return {
        canReorder: properties.canReorder,
        draftName: editing.draftName,
        extraColumns: properties.extraColumns,
        inputRef: properties.addInputRef,
        itemLabel: properties.itemLabel,
        onCancel: editing.cancelAdd,
        onDraftNameChange: editing.setDraftName,
        onKeyDown: editing.handleAddKeyDown,
        onSave: () => void editing.commitAdd(),
        saving: editing.saving,
      };
    },
  NamedRecordsAddRowSection = function NamedRecordsAddRowSection<
    T extends NamedRecord,
  >(properties: GridProperties<T>): JSX.Element | undefined {
    if (!properties.editing.isAdding) {
      return undefined;
    }
    return (
      <NamedRecordsAddRow {...buildNamedRecordsAddRowProperties(properties)} />
    );
  },
  NamedRecordsEmptyRow = function NamedRecordsEmptyRow({
    columnCount,
    emptyText,
  }: {
    readonly columnCount: number;
    readonly emptyText: string;
  }): JSX.Element {
    return (
      <tr className="named-records-empty-row">
        <td className="named-records-empty-cell" colSpan={columnCount}>
          {emptyText}
        </td>
      </tr>
    );
  },
  NamedRecordsEmptyRowSection = function NamedRecordsEmptyRowSection<
    T extends NamedRecord,
  >(properties: GridProperties<T>): JSX.Element | undefined {
    const isEmpty = showsEmptyRow({
      count: properties.records.length,
      isAdding: properties.editing.isAdding,
      loading: properties.loading,
    });
    if (!isEmpty) {
      return undefined;
    }
    return (
      <NamedRecordsEmptyRow
        columnCount={properties.totalColumnCount}
        emptyText={properties.emptyText}
      />
    );
  },
  NamedRecordsTableBody = function NamedRecordsTableBody<T extends NamedRecord>(
    properties: GridProperties<T>,
  ): JSX.Element {
    return (
      <tbody
        onMouseDown={(): void => {
          Reflect.set(properties.mouseFocusSuppressRef, "current", true);
        }}
        onDragOver={properties.drag.handleBodyDragOver}
        onDrop={properties.drag.handleBodyDrop}
      >
        <NamedRecordsBodyRows {...properties} />
        <NamedRecordsAddRowSection {...properties} />
        <NamedRecordsEmptyRowSection {...properties} />
      </tbody>
    );
  },
  NamedRecordsTableGrid = function NamedRecordsTableGrid<T extends NamedRecord>(
    properties: GridProperties<T>,
  ): JSX.Element {
    return (
      <table className="named-records-table">
        <thead>
          <NamedRecordsHeaderRow
            canReorder={properties.canReorder}
            extraColumns={properties.extraColumns}
          />
        </thead>
        <NamedRecordsTableBody {...properties} />
      </table>
    );
  },
  namedRecordsTableViewModule = {
    NamedRecordsTableGrid,
  };

export default namedRecordsTableViewModule;
