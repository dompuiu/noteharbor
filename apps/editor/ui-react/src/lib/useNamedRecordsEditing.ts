import { useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import type { NamedRecord } from "./namedRecords";

interface ConfirmOptions {
  body?: string;
  confirmLabel?: string;
  title: string;
}

interface FocusRequest {
  add?: boolean;
  anchor?: boolean;
  id?: number | null;
}

interface UseNamedRecordsEditingOptions<T extends NamedRecord> {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  onCreate: (name: string) => Promise<T | null> | T | null;
  onDelete: (id: number) => void | Promise<void>;
  onSetDefault: (id: number) => void | Promise<void>;
  onUpdate: (id: number, name: string) => void | Promise<void>;
  records: T[];
  requestFocus: (request: FocusRequest) => void;
}

// The in-place editing half of the records table: the add row, a row's name
// field, the default star and delete, plus the error line they share. Each
// change goes to the caller's callback; the hook only parks the cursor where
// the change left it.
export function useNamedRecordsEditing<T extends NamedRecord>({
  confirm,
  onCreate,
  onDelete,
  onSetDefault,
  onUpdate,
  records,
  requestFocus,
}: UseNamedRecordsEditingOptions<T>) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftName, setDraftName] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // The id of the row being edited, reachable from handlers without rebuilding
  // their closures on every keystroke.
  const editingIdRef = useRef<number | null>(null);

  editingIdRef.current = editingId;

  // The trimmed draft, or null after reporting a missing name. Both commit
  // paths (a row edit and the add row) open with the same guard.
  function readDraftName(): string | null {
    const name = draftName.trim();

    if (!name) {
      setError("A name is required.");
      return null;
    }

    setError("");
    return name;
  }

  function beginEdit(record: T) {
    setEditingId(record.id);
    setDraftName(record.name);
    setError("");
  }

  // Cancel an edit. `refocus` is true for the deliberate paths (Escape, the
  // Cancel button, an unchanged name) where the row should get the cursor
  // back; it stays false when the edit is abandoned because focus left the
  // row, so a click elsewhere is not undone by a jump back to the row.
  function cancelEdit({ refocus = false }: { refocus?: boolean } = {}) {
    const id = editingIdRef.current;
    setEditingId(null);
    setDraftName("");

    if (refocus) {
      requestFocus({ id });
    }
  }

  async function commitEdit(record: T) {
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
      setEditingId(null);
      setDraftName("");
      requestFocus({ id: record.id });
    } catch (updateError: unknown) {
      setError(errorMessage(updateError));
    } finally {
      setBusyId(null);
    }
  }

  function beginAdd() {
    setIsAdding(true);
    setDraftName("");
    setError("");
  }

  function cancelAdd() {
    setIsAdding(false);
    setDraftName("");
    requestFocus({ add: true });
  }

  async function commitAdd() {
    const name = readDraftName();

    if (!name) {
      return;
    }

    setSaving(true);

    try {
      const created = await onCreate(name);
      setIsAdding(false);
      setDraftName("");
      requestFocus(created?.id != null ? { id: created.id } : { add: true });
    } catch (createError: unknown) {
      setError(errorMessage(createError));
    } finally {
      setSaving(false);
    }
  }

  async function requestDelete(record: T) {
    const confirmed = await confirm({
      title: `Delete "${record.name}"?`,
      body: "This cannot be undone.",
      confirmLabel: "Delete",
    });

    if (!confirmed) {
      return;
    }

    const index = records.findIndex((entry) => entry.id === record.id);
    const neighbour = records[index + 1] ?? records[index - 1] ?? null;

    setBusyId(record.id);
    setError("");

    try {
      await onDelete(record.id);
      requestFocus(neighbour ? { id: neighbour.id } : { anchor: true });
    } catch (deleteError: unknown) {
      setError(errorMessage(deleteError));
    } finally {
      setBusyId(null);
    }
  }

  async function setDefault(record: T) {
    if (record.isDefault) {
      return;
    }

    setBusyId(record.id);
    setError("");

    try {
      await onSetDefault(record.id);
    } catch (defaultError: unknown) {
      setError(errorMessage(defaultError));
    } finally {
      setBusyId(null);
    }
  }

  function handleRowKeyDown(
    event: ReactKeyboardEvent<HTMLTableRowElement>,
    record: T,
  ) {
    // Only the row itself edits. Tab can move focus onto a control inside the
    // row (star, rename, delete), and those must activate themselves instead
    // of the row swallowing Enter/Space as it bubbles up.
    if (event.target !== event.currentTarget) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      beginEdit(record);
    }
  }

  function handleEditKeyDown(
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
  }

  function handleAddKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void commitAdd();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      cancelAdd();
    }
  }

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
    editingIdRef,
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
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
