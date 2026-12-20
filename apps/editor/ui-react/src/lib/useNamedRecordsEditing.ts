import type { FocusRequest, NamedRecord } from "./namedRecords";
import type { ConfirmationOptions } from "../types/ui";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { errorMessage } from "./errors";
import { useState } from "react";

interface UseNamedRecordsEditingOptions<T extends NamedRecord> {
  confirm: (options: ConfirmationOptions) => Promise<boolean>;
  onCreate: (name: string) => Promise<T | undefined> | T | undefined;
  onDelete: (id: number) => void | Promise<void>;
  onSetDefault: (id: number) => void | Promise<void>;
  onUpdate: (id: number, name: string) => void | Promise<void>;
  records: T[];
  requestFocus: (request: FocusRequest) => void;
}

// The in-place editing half of the records table: the add row, a row's name
// Field, the default star and delete, plus the error line they share. Each
// Change goes to the caller's callback; the hook only parks the cursor where
// The change left it.
export const useNamedRecordsEditing = function useNamedRecordsEditing<
  T extends NamedRecord,
>({
  confirm,
  onCreate,
  onDelete,
  onSetDefault,
  onUpdate,
  records,
  requestFocus,
}: UseNamedRecordsEditingOptions<T>) {
  const [editingId, setEditingId] = useState<number | undefined>(undefined),
    [draftName, setDraftName] = useState(""),
    [isAdding, setIsAdding] = useState(false),
    [busyId, setBusyId] = useState<number | undefined>(undefined),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  // The trimmed draft, or undefined after reporting a missing name. Both commit
  // Paths (a row edit and the add row) open with the same guard.
  let readDraftName = function readDraftName(): string | undefined {
      const name = draftName.trim();

      if (!name) {
        setError("A name is required.");
        return undefined;
      }

      setError("");
      return name;
    },
    beginEdit = function beginEdit(record: T) {
      setEditingId(record.id);
      setDraftName(record.name);
      setError("");
    },
    // Cancel an edit. `refocus` is true for the deliberate paths (Escape, the
    // Cancel button, an unchanged name) where the row should get the cursor
    // Back; it stays false when the edit is abandoned because focus left the
    // Row, so a click elsewhere is not undone by a jump back to the row.
    cancelEdit = function cancelEdit({
      refocus = false,
    }: { refocus?: boolean } = {}) {
      setEditingId(undefined);
      setDraftName("");

      if (refocus) {
        requestFocus({ id: editingId });
      }
    },
    commitEdit = async function commitEdit(record: T) {
      const name = readDraftName();

      if (!name) {
        return;
      }

      if (name === record.name) {
        cancelEdit({ refocus: true });
        return;
      }

      setBusyId(record.id);

      try {
        await onUpdate(record.id, name);
        setEditingId(undefined);
        setDraftName("");
        requestFocus({ id: record.id });
      } catch (updateError: unknown) {
        setError(errorMessage(updateError));
      }
      setBusyId(undefined);
    },
    beginAdd = function beginAdd() {
      setIsAdding(true);
      setDraftName("");
      setError("");
    },
    cancelAdd = function cancelAdd() {
      setIsAdding(false);
      setDraftName("");
      requestFocus({ add: true });
    },
    commitAdd = async function commitAdd() {
      const name = readDraftName();

      if (!name) {
        return;
      }

      setSaving(true);

      try {
        const created = await onCreate(name);
        setIsAdding(false);
        setDraftName("");
        let value;
        if (created?.id != undefined) {
          value = { id: created.id };
        } else {
          value = { add: true };
        }
        requestFocus(value);
      } catch (createError: unknown) {
        setError(errorMessage(createError));
      }
      setSaving(false);
    },
    requestDelete = async function requestDelete(record: T) {
      const confirmed = await confirm({
        body: "This cannot be undone.",
        confirmLabel: "Delete",
        title: `Delete "${record.name}"?`,
      });

      if (!confirmed) {
        return;
      }

      {
        const index = records.findIndex((entry) => entry.id === record.id),
          neighbour = records.at(index + 1) ?? undefined;

        setBusyId(record.id);
        setError("");

        try {
          await onDelete(record.id);
          let value;
          if (neighbour) {
            value = { id: neighbour.id };
          } else {
            value = { anchor: true };
          }
          requestFocus(value);
        } catch (deleteError: unknown) {
          setError(errorMessage(deleteError));
        }
      }
      setBusyId(undefined);
    },
    setDefault = async function setDefault(record: T) {
      if (record.isDefault) {
        return;
      }

      setBusyId(record.id);
      setError("");

      try {
        await onSetDefault(record.id);
      } catch (defaultError: unknown) {
        setError(errorMessage(defaultError));
      }
      setBusyId(undefined);
    },
    handleRowKeyDown = function handleRowKeyDown(
      event: ReactKeyboardEvent<HTMLTableRowElement>,
      record: T,
    ) {
      // Only the row itself edits. Tab can move focus onto a control inside the
      // Row (star, rename, delete), and those must activate themselves instead
      // Of the row swallowing Enter/Space as it bubbles up.
      if (event.target !== event.currentTarget) {
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        beginEdit(record);
      }
    },
    handleEditKeyDown = function handleEditKeyDown(
      event: ReactKeyboardEvent<HTMLInputElement>,
      record: T,
    ) {
      if (event.key === "Enter") {
        event.preventDefault();
        void commitEdit(record);
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        cancelEdit({ refocus: true });
      }
    },
    handleAddKeyDown = function handleAddKeyDown(
      event: ReactKeyboardEvent<HTMLInputElement>,
    ) {
      if (event.key === "Enter") {
        event.preventDefault();
        void commitAdd();
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        cancelAdd();
      }
    };

  return {
    beginAdd,
    beginEdit,
    busyId,
    cancelAdd,
    cancelEdit,
    commitAdd,
    commitEdit,
    draftName,
    editingId,
    error,
    handleAddKeyDown,
    handleEditKeyDown,
    handleRowKeyDown,
    isAdding,
    requestDelete,
    saving,
    setDefault,
    setDraftName,
    setError,
  };
};
