import {
  type Dispatch,
  Fragment,
  type JSX,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import namedRecordsModule, {
  type FocusRequest,
  type NamedRecord,
  type NamedRecordDropTarget,
  type NamedRecordsColumn,
} from "../lib/named-records";
import NamedRecordRow from "./named-record-row";
import NamedRecordsAddRow from "./named-records-add-row";
import NamedRecordsToolbar from "./named-records-toolbar";
import confirmDialogModule from "./confirm-dialog";
import domTypeGuards from "../lib/dom-guards";
import handleNamedRecordsKey from "../lib/named-records-keys";
import useNamedRecordsDrag from "../lib/use-named-records-drag";
import useNamedRecordsEditing from "../lib/use-named-records-editing";

interface NamedRecordsTableProperties<T extends NamedRecord> {
  readonly ariaLabel?: string;
  readonly emptyText?: string;
  readonly extraColumns?: readonly NamedRecordsColumn<T>[];
  readonly itemLabel?: string;
  readonly loading?: boolean;
  readonly onCreate: (name: string) => Promise<T | undefined> | T | undefined;
  readonly onDelete: (id: number) => void | Promise<void>;
  readonly onReorder?: (ids: readonly number[]) => void | Promise<void>;
  readonly onSetDefault: (id: number) => void | Promise<void>;
  readonly onUpdate: (id: number, name: string) => void | Promise<void>;
  readonly records: readonly T[];
}

interface FocusTargetResult {
  readonly element: LockedHTMLElement | undefined;
  readonly handled: boolean;
}

interface NamedRecordsFocusEffectsOptions<T extends NamedRecord> {
  readonly addButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly addInputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly anchorRef: LockedReferenceObject<LockedHTMLSpanElement | null>;
  readonly editingId: number | undefined;
  readonly focusRequest: FocusRequest | undefined;
  readonly isAdding: boolean;
  readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
  readonly records: readonly T[];
  readonly rowRefs: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
}

interface NamedRecordsCursorOptions<T extends NamedRecord> {
  readonly anchorRef: LockedReferenceObject<LockedHTMLSpanElement | null>;
  readonly beginAdd: () => void;
  readonly beginEdit: (record: T) => void;
  readonly cancelEdit: () => void;
  readonly confirmOpen: boolean;
  readonly editingId: number | undefined;
  readonly focusedIdRef: LockedReferenceObject<number | undefined>;
  readonly isAdding: boolean;
  readonly records: readonly T[];
  readonly requestDelete: (record: T) => Promise<void>;
  readonly rowRefs: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
  readonly setFocusedId: Dispatch<SetStateAction<number | undefined>>;
  readonly tableWrapRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface NamedRecordsDragController {
  readonly beginDrag: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly clearDrag: () => void;
  readonly draggedId: number | undefined;
  readonly dropTarget: NamedRecordDropTarget | undefined;
  readonly handleBodyDragOver: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
  readonly handleBodyDrop: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
  readonly handleRowDragOver: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly handleRowDrop: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly leaveRow: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
}

interface NamedRecordsEditingController<T extends NamedRecord> {
  readonly beginAdd: () => void;
  readonly beginEdit: (record: T) => void;
  readonly busyId: number | undefined;
  readonly cancelAdd: () => void;
  readonly cancelEdit: (options?: { readonly refocus?: boolean }) => void;
  readonly commitAdd: () => Promise<void>;
  readonly commitEdit: (record: T) => Promise<void>;
  readonly draftName: string;
  readonly editingId: number | undefined;
  readonly error: string;
  readonly handleAddKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleEditKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    record: T,
  ) => void;
  readonly handleRowKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
    record: T,
  ) => void;
  readonly isAdding: boolean;
  readonly requestDelete: (record: T) => Promise<void>;
  readonly saving: boolean;
  readonly setDefault: (record: T) => Promise<void>;
  readonly setDraftName: Dispatch<SetStateAction<string>>;
  readonly setError: Dispatch<SetStateAction<string>>;
}

interface NamedRecordsTableGridProperties<T extends NamedRecord> {
  readonly addInputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly canReorder: boolean;
  readonly drag: NamedRecordsDragController;
  readonly editing: NamedRecordsEditingController<T>;
  readonly emptyText: string;
  readonly extraColumns: readonly NamedRecordsColumn<T>[];
  readonly focusedId: number | undefined;
  readonly focusedIdRef: LockedReferenceObject<number | undefined>;
  readonly handleRowBlur: (
    record: T,
    event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly itemLabel: string;
  readonly loading: boolean;
  readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
  readonly records: readonly T[];
  readonly rowRefs: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
  readonly setFocusedId: Dispatch<SetStateAction<number | undefined>>;
  readonly totalColumnCount: number;
}

// The line that marks where a dragged row will land. It is a sibling row of
// The records, which is why a row's drag-leave must not clear a target that
// Moved onto it.
const { nextFocusIndex, pageRowCount, placeholderSide, showsEmptyRow } =
    namedRecordsModule,
  { useConfirmation } = confirmDialogModule,
  namedRecordsColumnCount = function namedRecordsColumnCount(
    canReorder: boolean,
    extraColumnCount: number,
  ): number {
    if (canReorder) {
      return extraColumnCount + 2 + 1 + 1;
    }
    return extraColumnCount + 2 + 1;
  },
  resolveFocusTarget = function resolveFocusTarget(
    focusRequest: FocusRequest,
    rowReferences: Readonly<Map<number, LockedHTMLTableRowElement>>,
    anchors: {
      readonly addButton: LockedHTMLButtonElement | undefined;
      readonly anchor: LockedHTMLSpanElement | undefined;
    },
  ): FocusTargetResult {
    if (focusRequest.add === true) {
      return { element: anchors.addButton, handled: true };
    }

    if (focusRequest.anchor === true) {
      return { element: anchors.anchor, handled: true };
    }

    if (focusRequest.id == undefined) {
      return { element: undefined, handled: false };
    }

    const element = rowReferences.get(focusRequest.id);

    if (!element) {
      return { element: undefined, handled: false };
    }

    return { element, handled: true };
  },
  useNamedRecordsFocusEffects = function useNamedRecordsFocusEffects<
    T extends NamedRecord,
  >({
    addButtonRef,
    addInputRef,
    anchorRef,
    editingId,
    focusRequest,
    isAdding,
    mouseFocusSuppressRef,
    records,
    rowRefs,
  }: NamedRecordsFocusEffectsOptions<T>): void {
    const handledFocusRequestReference = useRef<FocusRequest | undefined>(
      undefined,
    );

    useEffect(() => {
      if (isAdding) {
        addInputRef.current?.focus();
      }
    }, [addInputRef, isAdding]);

    useEffect(() => {
      if (editingId == undefined) {
        return;
      }

      const input = rowRefs.current
        .get(editingId)
        ?.querySelector<HTMLInputElement>(".named-records-name-input");

      input?.focus();
      input?.select();
    }, [editingId, rowRefs]);

    useEffect(() => {
      if (
        !focusRequest ||
        handledFocusRequestReference.current === focusRequest
      ) {
        return;
      }

      const result = resolveFocusTarget(focusRequest, rowRefs.current, {
        addButton: addButtonRef.current ?? undefined,
        anchor: anchorRef.current ?? undefined,
      });

      if (!result.handled) {
        return;
      }

      handledFocusRequestReference.current = focusRequest;
      result.element?.focus();
    }, [addButtonRef, anchorRef, focusRequest, records, rowRefs]);

    // Release the mouse-press latch even when the release happens outside the
    // Row (or outside the window) — otherwise the next focus would silently
    // Skip painting the cursor once.
    useEffect(() => {
      const releaseMouseFocusSuppression =
        function releaseMouseFocusSuppression(): void {
          Reflect.set(mouseFocusSuppressRef, "current", false);
        };

      addEventListener("mouseup", releaseMouseFocusSuppression);
      return (): void => {
        removeEventListener("mouseup", releaseMouseFocusSuppression);
      };
    }, [mouseFocusSuppressRef]);
  },
  useNamedRecordsCursorState = function useNamedRecordsCursorState<
    T extends NamedRecord,
  >({
    anchorRef,
    beginAdd,
    beginEdit,
    cancelEdit,
    confirmOpen,
    editingId,
    focusedIdRef,
    isAdding,
    records,
    requestDelete,
    rowRefs,
    setFocusedId,
    tableWrapRef,
  }: NamedRecordsCursorOptions<T>): {
    handleRowBlur: (
      record: T,
      event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
    ) => void;
  } {
    const focusRow = function focusRow(id: number): void {
        const element = rowRefs.current.get(id);

        if (!element) {
          return;
        }

        element.focus();
        Reflect.set(focusedIdRef, "current", id);
        setFocusedId(id);
      },
      clearCursor = function clearCursor(): void {
        Reflect.set(focusedIdRef, "current", undefined);
        setFocusedId(undefined);
      },
      moveFocus = function moveFocus(offset: number): void {
        const nextIndex = nextFocusIndex(
          records.map((record) => record.id),
          focusedIdRef.current,
          offset,
        );

        if (nextIndex >= 0) {
          focusRow(records[nextIndex].id);
        }
      },
      pageFocus = function pageFocus(direction: number): void {
        moveFocus(direction * pageRowCount(tableWrapRef.current ?? undefined));
      },
      handleRowBlur = function handleRowBlur(
        record: T,
        event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
      ): void {
        if (
          event.relatedTarget != undefined &&
          event.currentTarget.contains(
            domTypeGuards.requireNode(event.relatedTarget),
          )
        ) {
          return;
        }

        if (focusedIdRef.current === record.id) {
          Reflect.set(focusedIdRef, "current", undefined);
        }

        setFocusedId((current): number | undefined => {
          if (current === record.id) {
            return undefined;
          }
          return current;
        });

        if (editingId === record.id) {
          cancelEdit();
        }
      },
      handleGlobalKeyDown = useEffectEvent((event: LockedDOMKeyboardEvent) => {
        handleNamedRecordsKey(event, {
          anchor: anchorRef.current ?? undefined,
          clearCursor,
          confirmOpen,
          focusRow,
          focusedId: focusedIdRef.current,
          isAdding,
          moveFocus,
          onAdd: beginAdd,
          onDelete: (record: T) => void requestDelete(record),
          onEdit: beginEdit,
          pageFocus,
          records,
          rowFor: (id: number) => rowRefs.current.get(id) ?? undefined,
        });
      });

    useEffect(() => {
      addEventListener("keydown", handleGlobalKeyDown);
      return (): void => {
        removeEventListener("keydown", handleGlobalKeyDown);
      };
    }, []);

    return { handleRowBlur };
  },
  NamedRecordsHeaderRow = function NamedRecordsHeaderRow<
    T extends NamedRecord,
  >({
    canReorder,
    extraColumns,
  }: {
    readonly canReorder: boolean;
    readonly extraColumns: readonly NamedRecordsColumn<T>[];
  }): JSX.Element {
    return (
      <tr>
        {canReorder && <th className="named-records-drag-cell" />}
        <th scope="col">Name</th>
        {extraColumns.map((column) => {
          const returnValue = (
            <th className={column.elementClass} key={column.key} scope="col">
              {column.header}
            </th>
          );
          return returnValue;
        })}
        <th scope="col">Default</th>
        <th scope="col">Actions</th>
      </tr>
    );
  },
  DropPlaceholder = function DropPlaceholder({
    columnCount,
  }: {
    readonly columnCount: number;
  }): JSX.Element {
    return (
      <tr aria-hidden="true" className="table-drop-placeholder-row">
        <td className="table-drop-placeholder-cell" colSpan={columnCount}>
          <span className="table-drop-placeholder-line" />
        </td>
      </tr>
    );
  },
  NamedRecordsTableBody = function NamedRecordsTableBody<
    T extends NamedRecord,
  >({
    addInputRef,
    canReorder,
    drag,
    editing,
    emptyText,
    extraColumns,
    focusedId,
    focusedIdRef,
    handleRowBlur,
    itemLabel,
    loading,
    mouseFocusSuppressRef,
    records,
    rowRefs,
    setFocusedId,
    totalColumnCount,
  }: NamedRecordsTableGridProperties<T>): JSX.Element {
    return (
      <tbody
        onMouseDown={() => {
          // A press anywhere in the table (drag handle included) records
          // That the coming focus is mouse-driven, so it focuses a row
          // Without claiming the keyboard-cursor highlight.
          Reflect.set(mouseFocusSuppressRef, "current", true);
        }}
        onDragOver={drag.handleBodyDragOver}
        onDrop={drag.handleBodyDrop}
      >
        {records.map((record) => {
          const side = placeholderSide(drag.dropTarget, record.id);

          return (
            <Fragment key={record.id}>
              {side === "before" && (
                <DropPlaceholder columnCount={totalColumnCount} />
              )}
              <NamedRecordRow
                canReorder={canReorder}
                draftName={editing.draftName}
                extraColumns={extraColumns}
                isBusy={editing.busyId === record.id}
                isDragging={drag.draggedId === record.id}
                isEditing={editing.editingId === record.id}
                isFocused={focusedId === record.id}
                onBeginEdit={() => {
                  editing.beginEdit(record);
                }}
                onCancelEdit={() => {
                  editing.cancelEdit({ refocus: true });
                }}
                onCommitEdit={() => void editing.commitEdit(record)}
                onDelete={() => void editing.requestDelete(record)}
                onDraftNameChange={editing.setDraftName}
                onDragEnd={drag.clearDrag}
                onDragLeave={(event) => {
                  drag.leaveRow(record.id, event);
                }}
                onDragOver={(event) => {
                  drag.handleRowDragOver(record.id, event);
                }}
                onDragStart={(event) => {
                  drag.beginDrag(record.id, event);
                }}
                onDrop={(event) => {
                  drag.handleRowDrop(record.id, event);
                }}
                onEditKeyDown={(event) => {
                  editing.handleEditKeyDown(event, record);
                }}
                onFocus={() => {
                  Reflect.set(focusedIdRef, "current", record.id);

                  if (mouseFocusSuppressRef.current) {
                    Reflect.set(mouseFocusSuppressRef, "current", false);
                  } else {
                    setFocusedId(record.id);
                  }
                }}
                onMouseDown={() => {
                  Reflect.set(mouseFocusSuppressRef, "current", true);
                }}
                onMouseUp={() => {
                  Reflect.set(mouseFocusSuppressRef, "current", false);
                }}
                onRowBlur={(event) => {
                  handleRowBlur(record, event);
                }}
                onRowKeyDown={(event) => {
                  editing.handleRowKeyDown(event, record);
                }}
                onSetDefault={() => void editing.setDefault(record)}
                record={record}
                registerRow={(element) => {
                  if (element) {
                    rowRefs.current.set(record.id, element);
                  } else {
                    rowRefs.current.delete(record.id);
                  }
                }}
              />
              {side === "after" && (
                <DropPlaceholder columnCount={totalColumnCount} />
              )}
            </Fragment>
          );
        })}

        {editing.isAdding && (
          <NamedRecordsAddRow
            canReorder={canReorder}
            draftName={editing.draftName}
            extraColumns={extraColumns}
            inputRef={addInputRef}
            itemLabel={itemLabel}
            onCancel={editing.cancelAdd}
            onDraftNameChange={editing.setDraftName}
            onKeyDown={editing.handleAddKeyDown}
            onSave={() => void editing.commitAdd()}
            saving={editing.saving}
          />
        )}

        {showsEmptyRow({
          count: records.length,
          isAdding: editing.isAdding,
          loading,
        }) && (
          <tr className="named-records-empty-row">
            <td className="named-records-empty-cell" colSpan={totalColumnCount}>
              {emptyText}
            </td>
          </tr>
        )}
      </tbody>
    );
  },
  NamedRecordsTableGrid = function NamedRecordsTableGrid<T extends NamedRecord>(
    properties: NamedRecordsTableGridProperties<T>,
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
