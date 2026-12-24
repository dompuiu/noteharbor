import type { NamedRecord } from "./named-records";
import domTypeGuards from "./dom-guards";
import editableElementModule from "./editable-element";

interface NamedRecordsKeyContext<T extends NamedRecord> {
  readonly anchor: LockedHTMLElement | undefined;
  readonly clearCursor: () => void;
  readonly confirmOpen: boolean;
  readonly focusRow: (id: number) => void;
  readonly focusedId: number | undefined;
  readonly isAdding: boolean;
  readonly moveFocus: (offset: number) => void;
  readonly onAdd: () => void;
  readonly onDelete: (record: T) => void;
  readonly onEdit: (record: T) => void;
  readonly pageFocus: (direction: number) => void;
  readonly records: readonly T[];
  readonly rowFor: (id: number) => LockedHTMLTableRowElement | undefined;
}

// Editable fields keep their own keys, and the sidebar owns its keys while it
// Holds focus.
const { isEditableElement } = editableElementModule,
  doesOwnKeyTarget = function doesOwnKeyTarget(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      isEditableElement(event.target) ||
      (event.target instanceof Element &&
        event.target.closest("#app-sidebar") !== null)
    );
  },
  focusedRow = function focusedRow<T extends NamedRecord>(
    context: NamedRecordsKeyContext<T>,
  ): LockedHTMLTableRowElement | undefined {
    if (context.focusedId === undefined) {
      return undefined;
    }
    return context.rowFor(context.focusedId);
  },
  doesRowOwnFocus = function doesRowOwnFocus<T extends NamedRecord>(
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    const row = focusedRow(context);
    return (
      row !== undefined &&
      document.activeElement === domTypeGuards.requireElement(row)
    );
  },
  // Row focus only moves for the plain keys: a held Shift rests the cursor
  // Where it is, matching the banknote table.
  doesHandleVerticalKey = function doesHandleVerticalKey<T extends NamedRecord>(
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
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
  edgeRecord = function edgeRecord<T extends NamedRecord>(
    records: readonly T[],
    key: string,
  ): T | undefined {
    if (key === "Home") {
      return records[0];
    }
    if (key === "End") {
      return records.at(-1);
    }
    return undefined;
  },
  doesHandleEdgeKey = function doesHandleEdgeKey<T extends NamedRecord>(
    event: LockedDOMKeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    const target = edgeRecord(context.records, event.key);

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
    event: LockedDOMKeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    if (event.key !== "Escape") {
      return false;
    }

    const row = focusedRow(context);

    if (!row || document.activeElement !== domTypeGuards.requireElement(row)) {
      return false;
    }

    context.anchor?.focus({ preventScroll: true });
    context.clearCursor();
    return true;
  },
  doesHandleAddKey = function doesHandleAddKey<T extends NamedRecord>(
    event: LockedDOMKeyboardEvent,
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
    event: LockedDOMKeyboardEvent,
    context: NamedRecordsKeyContext<T>,
    record: T,
  ): void {
    if (event.key === "e") {
      context.onEdit(record);
    } else {
      context.onDelete(record);
    }
  },
  resolveRowActionRecord = function resolveRowActionRecord<
    T extends NamedRecord,
  >(
    event: LockedDOMKeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): T | undefined {
    if ((event.key !== "e" && event.key !== "d") || !doesRowOwnFocus(context)) {
      return undefined;
    }

    const record = context.records.find(
      (entry) => entry.id === context.focusedId,
    );
    return record;
  },
  doesHandleRowActionKey = function doesHandleRowActionKey<
    T extends NamedRecord,
  >(
    event: LockedDOMKeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    const record = resolveRowActionRecord(event, context);

    if (!record) {
      return false;
    }

    applyRowAction(event, context, record);
    return true;
  },
  // The banknote table's window-level key handling, scaled to a list that never
  // Virtualizes. Editable fields keep their own keys; nested controls hold focus
  // So their Enter/Space wins.
  shouldIgnoreNamedRecordsKey = function shouldIgnoreNamedRecordsKey<
    T extends NamedRecord,
  >(
    event: LockedDOMKeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): boolean {
    return (
      context.confirmOpen ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      doesOwnKeyTarget(event)
    );
  },
  handleNamedRecordsKey = function handleNamedRecordsKey<T extends NamedRecord>(
    event: LockedDOMKeyboardEvent,
    context: NamedRecordsKeyContext<T>,
  ): void {
    if (shouldIgnoreNamedRecordsKey(event, context)) {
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
