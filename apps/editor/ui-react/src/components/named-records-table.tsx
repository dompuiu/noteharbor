import type { FocusRequest, NamedRecord } from "../lib/named-records";
import { type JSX, useRef, useState } from "react";
import type NamedRecordsTableTypes from "./named-records-table-types";
import NamedRecordsToolbar from "./named-records-toolbar";
import confirmDialogModule from "./confirm-dialog";
import namedRecordsTableCursorModule from "./named-records-table-cursor";
import namedRecordsTableFocusModule from "./named-records-table-focus";
import namedRecordsTableViewModule from "./named-records-table-view";
import useNamedRecordsDrag from "../lib/use-named-records-drag";
import useNamedRecordsEditing from "../lib/use-named-records-editing";

type NamedRecordsTableProperties<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["tableProperties"];

const { useNamedRecordsFocusEffects, namedRecordsColumnCount } =
    namedRecordsTableFocusModule,
  { useNamedRecordsCursorState } = namedRecordsTableCursorModule,
  { NamedRecordsTableGrid } = namedRecordsTableViewModule,
  { useConfirmation } = confirmDialogModule,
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
  >({
    ariaLabel = "Named records",
    emptyText = "No records yet.",
    extraColumns = [],
    itemLabel = "record",
    loading = false,
    onCreate,
    onDelete,
    onReorder,
    onSetDefault,
    onUpdate,
    records,
  }: NamedRecordsTableProperties<T>): JSX.Element {
    const anchorReference = useRef<HTMLSpanElement>(null),
      addButtonReference = useRef<HTMLButtonElement>(null),
      addInputReference = useRef<HTMLInputElement>(null),
      rowReferences = useRef(new Map<number, HTMLTableRowElement>()),
      tableWrapReference = useRef<HTMLDivElement>(null),
      // The cursor id lives in a ref as well as state: the global key handler
      // Reads it without re-subscribing on every keystroke, and a mouse press
      // (which must not paint the highlight) still records where the keyboard
      // Would resume.
      focusedIdReference = useRef<number | undefined>(undefined),
      // True between a row's mousedown and mouseup, so clicking a row focuses it
      // Without claiming the keyboard cursor highlight.
      mouseFocusSuppressReference = useRef(false),
      [focusedId, setFocusedId] = useState<number | undefined>(),
      { confirm, dialog, isOpen: confirmOpen } = useConfirmation(),
      // A focus intent that has to wait for `records` to reflect the change that
      // Produced it (a created row, a deleted row's neighbour). A missing row
      // Means "not yet", not "give up", so the request survives until it lands.
      [focusRequest, setFocusRequest] = useState<FocusRequest | undefined>(),
      editing = useNamedRecordsEditing({
        confirm,
        onCreate,
        onDelete,
        onSetDefault,
        onUpdate,
        records,
        requestFocus: setFocusRequest,
      }),
      {
        beginAdd,
        beginEdit,
        busyId,
        cancelEdit,
        editingId,
        error,
        isAdding,
        requestDelete,
        saving,
        setError,
      } = editing,
      canReorder = Boolean(onReorder),
      totalColumnCount = namedRecordsColumnCount(
        canReorder,
        extraColumns.length,
      );

    {
      const drag = useNamedRecordsDrag({
        canReorder,
        onError: setError,
        onReorder,
        records,
        // The window mouseup listener below covers most releases; a drag that ends
        // On its own must clear the latch as well.
        releaseFocusLatch: () => {
          mouseFocusSuppressReference.current = false;
        },
        rowRefs: rowReferences,
      });

      useNamedRecordsFocusEffects({
        addButtonRef: addButtonReference,
        addInputRef: addInputReference,
        anchorRef: anchorReference,
        editingId,
        focusRequest,
        isAdding,
        mouseFocusSuppressRef: mouseFocusSuppressReference,
        records,
        rowRefs: rowReferences,
      });

      {
        const { handleRowBlur } = useNamedRecordsCursorState({
          anchorRef: anchorReference,
          beginAdd,
          beginEdit,
          cancelEdit,
          confirmOpen,
          editingId,
          focusedIdRef: focusedIdReference,
          isAdding,
          records,
          requestDelete,
          rowRefs: rowReferences,
          setFocusedId,
          tableWrapRef: tableWrapReference,
        });

        return (
          <section className="named-records" aria-label={ariaLabel}>
            {dialog}
            <NamedRecordsToolbar
              addButtonRef={addButtonReference}
              busy={saving || Boolean(busyId)}
              confirmOpen={confirmOpen}
              isAdding={isAdding}
              itemLabel={itemLabel}
              onAdd={beginAdd}
            />

            <div className="named-records-table-wrap" ref={tableWrapReference}>
              <span
                aria-hidden="true"
                className="table-focus-anchor"
                ref={anchorReference}
                tabIndex={-1}
              />
              <NamedRecordsTableGrid
                addInputRef={addInputReference}
                canReorder={canReorder}
                drag={drag}
                editing={editing}
                emptyText={emptyText}
                extraColumns={extraColumns}
                focusedId={focusedId}
                focusedIdRef={focusedIdReference}
                handleRowBlur={handleRowBlur}
                itemLabel={itemLabel}
                loading={loading}
                mouseFocusSuppressRef={mouseFocusSuppressReference}
                records={records}
                rowRefs={rowReferences}
                setFocusedId={setFocusedId}
                totalColumnCount={totalColumnCount}
              />
            </div>

            {Boolean(error) && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
          </section>
        );
      }
    }
  };

export default NamedRecordsTable;
