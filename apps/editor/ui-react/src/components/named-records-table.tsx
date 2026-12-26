"use no memo";

import type { ComponentProps, JSX } from "react";
import type { NamedRecord } from "../lib/named-records";
import type NamedRecordsTableTypes from "./named-records-table-types";
import NamedRecordsToolbar from "./named-records-toolbar";
import namedRecordsTableFocusModule from "./named-records-table-focus";
import namedRecordsTableModelModule from "./named-records-table-model";
import namedRecordsTableViewModule from "./named-records-table-view";

type TableProperties<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["tableProperties"];
type NamedRecordsTableModel<T extends NamedRecord> = ReturnType<
  typeof namedRecordsTableModelModule.useNamedRecordsTableModel<T>
>;
type ToolbarProperties = ComponentProps<typeof NamedRecordsToolbar>;
type GridProperties<T extends NamedRecord> = Parameters<
  typeof namedRecordsTableViewModule.NamedRecordsTableGrid<T>
>[0];
type GridSourceProperties<T extends NamedRecord> = Pick<
  GridProperties<T>,
  | "addInputRef"
  | "canReorder"
  | "drag"
  | "editing"
  | "emptyText"
  | "extraColumns"
  | "itemLabel"
  | "loading"
  | "mouseFocusSuppressRef"
  | "records"
  | "rowRefs"
  | "totalColumnCount"
>;
type GridFocusProperties<T extends NamedRecord> = Pick<
  GridProperties<T>,
  "focusedId" | "focusedIdRef" | "handleRowBlur" | "setFocusedId"
>;

const { useNamedRecordsTableModel } = namedRecordsTableModelModule,
  { NamedRecordsTableGrid } = namedRecordsTableViewModule,
  { namedRecordsColumnCount } = namedRecordsTableFocusModule,
  buildToolbarProperties = function buildToolbarProperties<
    T extends NamedRecord,
  >(model: NamedRecordsTableModel<T>): ToolbarProperties {
    return {
      addButtonRef: model.addButtonReference,
      busy: model.editing.saving || Boolean(model.editing.busyId),
      confirmOpen: model.confirmOpen,
      isAdding: model.editing.isAdding,
      itemLabel: model.itemLabel ?? "record",
      onAdd: model.editing.beginAdd,
    };
  },
  resolveTotalColumnCount = function resolveTotalColumnCount<
    T extends NamedRecord,
  >(model: NamedRecordsTableModel<T>): number {
    return namedRecordsColumnCount(
      Boolean(model.onReorder),
      (model.extraColumns ?? []).length,
    );
  },
  buildGridSourceProperties = function buildGridSourceProperties<
    T extends NamedRecord,
  >(model: NamedRecordsTableModel<T>): GridSourceProperties<T> {
    const canReorder = Boolean(model.onReorder);
    return {
      addInputRef: model.addInputReference,
      canReorder,
      drag: model.drag,
      editing: model.editing,
      emptyText: model.emptyText ?? "No records yet.",
      extraColumns: model.extraColumns ?? [],
      itemLabel: model.itemLabel ?? "record",
      loading: model.loading ?? false,
      mouseFocusSuppressRef: model.mouseFocusSuppressReference,
      records: model.records,
      rowRefs: model.rowReferences,
      totalColumnCount: resolveTotalColumnCount(model),
    };
  },
  buildGridFocusProperties = function buildGridFocusProperties<
    T extends NamedRecord,
  >(model: NamedRecordsTableModel<T>): GridFocusProperties<T> {
    return {
      focusedId: model.focusedId,
      focusedIdRef: model.focusedIdReference,
      handleRowBlur: model.handleRowBlur,
      setFocusedId: model.setFocusedId,
    };
  },
  buildGridProperties = function buildGridProperties<T extends NamedRecord>(
    model: NamedRecordsTableModel<T>,
  ): GridProperties<T> {
    return {
      ...buildGridSourceProperties(model),
      ...buildGridFocusProperties(model),
    };
  },
  createTableWrapReferenceSetter = function createTableWrapReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return function setTableWrapElement(
      element: LockedHTMLDivElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  createAnchorReferenceSetter = function createAnchorReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLSpanElement | null>,
  ): (element: LockedHTMLSpanElement | null) => void {
    return function setAnchorElement(
      element: LockedHTMLSpanElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  NamedRecordsTableGridSection = function NamedRecordsTableGridSection<
    T extends NamedRecord,
  >(model: NamedRecordsTableModel<T>): JSX.Element {
    return (
      <div
        className="named-records-table-wrap"
        ref={createTableWrapReferenceSetter(model.tableWrapReference)}
      >
        <span
          aria-hidden="true"
          className="table-focus-anchor"
          ref={createAnchorReferenceSetter(model.anchorReference)}
          tabIndex={-1}
        />
        <NamedRecordsTableGrid {...buildGridProperties(model)} />
      </div>
    );
  },
  NamedRecordsErrorSection = function NamedRecordsErrorSection<
    T extends NamedRecord,
  >(model: NamedRecordsTableModel<T>): JSX.Element | undefined {
    if (!model.editing.error) {
      return undefined;
    }
    return (
      <p className="error-text" role="alert">
        {model.editing.error}
      </p>
    );
  },
  // A table of named records: one row per record, a name field, and a default
  // Flag. Each row carries a default star and rename / delete actions. The
  // Component owns the keyboard cursor and in-place editing, and reports every
  // Change through callbacks so the caller keeps owning the record list. Its
  // Keyboard model mirrors the banknote table — a window-level cursor with
  // ↑/↓/j/k, Home/End, PgUp/PgDn, `a` to add, `e` to rename, `d` to delete,
  // Enter/Space to edit, and Escape to drop the cursor to the table anchor. It
  // Is deliberately free of any domain coupling — Categories and Groupings can
  // Pass their own records and verbs.
  NamedRecordsTable = function NamedRecordsTable<
    T extends NamedRecord = NamedRecord,
  >(properties: TableProperties<T>): JSX.Element {
    const model = useNamedRecordsTableModel(properties);
    return (
      <section
        aria-label={model.ariaLabel ?? "Named records"}
        className="named-records"
      >
        {model.dialog}
        <NamedRecordsToolbar {...buildToolbarProperties(model)} />
        <NamedRecordsTableGridSection {...model} />
        <NamedRecordsErrorSection {...model} />
      </section>
    );
  };

export default NamedRecordsTable;
