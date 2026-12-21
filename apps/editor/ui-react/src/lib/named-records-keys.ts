import type { NamedRecord } from "./named-records";
import editableElementModule from "./editable-element";

interface NamedRecordsKeyContext<T extends NamedRecord> {
  anchor: HTMLElement | undefined;
  clearCursor: () => void;
  confirmOpen: boolean;
  focusRow: (id: number) => void;
  focusedId: number | undefined;
  isAdding: boolean;
  moveFocus: (offset: number) => void;
  onAdd: () => void;
  onDelete: (record: T) => void;
  onEdit: (record: T) => void;
  pageFocus: (direction: number) => void;
  records: T[];
  rowFor: (id: number) => HTMLTableRowElement | undefined;
}

// Editable fields keep their own keys, and the sidebar owns its keys while it
// Holds focus.
const { isEditableElement } = editableElementModule,
  doesOwnKeyTarget = function doesOwnKeyTarget(event: KeyboardEvent): boolean {
    return (
      isEditableElement(event.target) ||
      (event.target instanceof Element &&
        event.target.closest("#app-sidebar") != undefined)
    );
  },
  focusedRow = function focusedRow<T extends NamedRecord>(
    context: NamedRecordsKeyContext<T>,
  ): HTMLTableRowElement | undefined {
    if (context.focusedId == undefined) {
      return undefined;
    }
    return context.rowFor(context.focusedId);
  },
  doesRowOwnFocus = function doesRowOwnFocus<T extends NamedRecord>(
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    const row = focusedRow(context);
    return row != undefined && document.activeElement === row;
  },
  // Row focus only moves for the plain keys: a held Shift rests the cursor
  // Where it is, matching the banknote table.
  doesHandleVerticalKey = function doesHandleVerticalKey<T extends NamedRecord>(
    event: KeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    if (event.shiftKey) {
      return false;
    }

    if (event.key === "ArrowDown" || event.key === "j") {
      context.moveFocus(1);
      return true;
    }

    if (event.key === "ArrowUp" || event.key === "k") {
      context.moveFocus(-1);
      return true;
    }

    return false;
  },
  doesHandlePageKey = function doesHandlePageKey<T extends NamedRecord>(
    event: KeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    if (event.key === "PageDown") {
      context.pageFocus(1);
      return true;
    }

    if (event.key === "PageUp") {
      context.pageFocus(-1);
      return true;
    }

    return false;
  },
  doesHandleEdgeKey = function doesHandleEdgeKey<T extends NamedRecord>(
    event: KeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    let target;
    if (event.key === "Home") {
      target = context.records[0];
    } else {
      if (event.key === "End") {
        target = context.records.at(-1);
      } else {
        target = undefined;
      }
    }

    if (!target) {
      // Home and End still belong to the table when it has no rows, so the page
      // Does not scroll under it.
      return (
        context.records.length === 0 &&
        (event.key === "Home" || event.key === "End")
      );
    }

    context.focusRow(target.id);
    return true;
  },
  // Escape parks the cursor on the table anchor and hands focus back, so the
  // Page can pick the keys up again.
  doesHandleEscapeKey = function doesHandleEscapeKey<T extends NamedRecord>(
    event: KeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    if (event.key !== "Escape") {
      return false;
    }

    const row = focusedRow(context);

    if (!row || document.activeElement !== row) {
      return false;
    }

    context.anchor?.focus({ preventScroll: true });
    context.clearCursor();
    return true;
  },
  doesHandleAddKey = function doesHandleAddKey<T extends NamedRecord>(
    event: KeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    if (event.key !== "a" || context.isAdding) {
      return false;
    }

    context.onAdd();
    return true;
  },
  // `e/d` only fire on the focused row itself; a control inside the row keeps its
  // Own keys.
  applyRowAction = function applyRowAction<T extends NamedRecord>(
    event: KeyboardEvent,
    context: NamedRecordsKeyContext<T>,
    record: T,
  ): void {
    if (event.key === "e") {
      context.onEdit(record);
    } else {
      context.onDelete(record);
    }
  },
  doesHandleRowActionKey = function doesHandleRowActionKey<
    T extends NamedRecord,
  >(event: KeyboardEvent, context: NamedRecordsKeyContext<T>): boolean {
    if (event.key !== "e" && event.key !== "d") {
      return false;
    }

    if (!doesRowOwnFocus(context)) {
      return false;
    }

    const record = context.records.find(
      (entry) => entry.id === context.focusedId,
    );

    if (!record) {
      return false;
    }

    applyRowAction(event, context, record);
    return true;
  },
  // The banknote table's window-level key handling, scaled to a list that never
  // Virtualizes. Editable fields keep their own keys; nested controls hold focus
  // So their Enter/Space wins.
  handleNamedRecordsKey = function handleNamedRecordsKey<T extends NamedRecord>(
    event: KeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): void {
    if (context.confirmOpen) {
      return;
    }

    if (
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      doesOwnKeyTarget(event)
    ) {
      return;
    }

    const isHandled =
      doesHandleVerticalKey(event, context) ||
      doesHandlePageKey(event, context) ||
      doesHandleEdgeKey(event, context) ||
      doesHandleEscapeKey(event, context) ||
      doesHandleAddKey(event, context) ||
      doesHandleRowActionKey(event, context);

    if (isHandled) {
      event.preventDefault();
    }
  };

export default handleNamedRecordsKey;
