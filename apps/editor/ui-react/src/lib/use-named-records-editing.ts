import { type Dispatch, type SetStateAction, useState } from "react";
import type { FocusRequest, NamedRecord } from "./named-records";
import type UiTypes from "../types/ui";
import errorsModule from "./errors";

interface UseNamedRecordsEditingOptions<T extends NamedRecord> {
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly onCreate: (name: string) => Promise<T | undefined> | T | undefined;
  readonly onDelete: (id: number) => void | Promise<void>;
  readonly onSetDefault: (id: number) => void | Promise<void>;
  readonly onUpdate: (id: number, name: string) => void | Promise<void>;
  readonly records: readonly T[];
  readonly requestFocus: (request: FocusRequest) => void;
}

// The in-place editing half of the records table: the add row, a row's name
// Field, the default star and delete, plus the error line they share. Each
// Change goes to the caller's callback; the hook only parks the cursor where
// The change left it.
const { errorMessage } = errorsModule,
  focusRequestForCreated = function focusRequestForCreated(
    created: { readonly id: number } | undefined,
  ): FocusRequest {
    if (created) {
      return { id: created.id };
    }
    return { add: true };
  },
  focusRequestForNeighbour = function focusRequestForNeighbour(
    neighbour: { readonly id: number } | undefined,
  ): FocusRequest {
    if (neighbour) {
      return { id: neighbour.id };
    }
    return { anchor: true };
  },
  useNamedRecordsEditing = function useNamedRecordsEditing<
    T extends NamedRecord,
  >({
    confirm,
    onCreate,
    onDelete,
    onSetDefault,
    onUpdate,
    records,
    requestFocus,
  }: UseNamedRecordsEditingOptions<T>): {
    beginAdd: () => void;
    beginEdit: (record: T) => void;
    busyId: number | undefined;
    cancelAdd: () => void;
    cancelEdit: ({ refocus }?: { readonly refocus?: boolean }) => void;
    commitAdd: () => Promise<void>;
    commitEdit: (record: T) => Promise<void>;
    draftName: string;
    editingId: number | undefined;
    error: string;
    handleAddKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    handleEditKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      record: T,
    ) => void;
    handleRowKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
      record: T,
    ) => void;
    isAdding: boolean;
    requestDelete: (record: T) => Promise<void>;
    saving: boolean;
    setDefault: (record: T) => Promise<void>;
    setDraftName: Dispatch<SetStateAction<string>>;
    setError: Dispatch<SetStateAction<string>>;
  } {
    const [editingId, setEditingId] = useState<number | undefined>(),
      [draftName, setDraftName] = useState(""),
      [isAdding, setIsAdding] = useState(false),
      [busyId, setBusyId] = useState<number | undefined>(),
      [saving, setSaving] = useState(false),
      [error, setError] = useState(""),
      // The trimmed draft, or undefined after reporting a missing name. Both commit
      // Paths (a row edit and the add row) open with the same guard.
      readDraftName = function readDraftName(): string | undefined {
        const name = draftName.trim();

        if (!name) {
          setError("A name is required.");
          return undefined;
        }

        setError("");
        return name;
      },
      beginEdit = function beginEdit(record: T): void {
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
      }: { readonly refocus?: boolean } = {}): void {
        setEditingId(undefined);
        setDraftName("");

        if (refocus) {
          requestFocus({ id: editingId });
        }
      },
      saveEdit = async function saveEdit(
        record: T,
        name: string,
      ): Promise<void> {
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
      commitEdit = async function commitEdit(record: T): Promise<void> {
        const name = readDraftName();

        if (name === undefined) {
          return;
        }

        if (name === record.name) {
          cancelEdit({ refocus: true });
          return;
        }

        await saveEdit(record, name);
      },
      beginAdd = function beginAdd(): void {
        setIsAdding(true);
        setDraftName("");
        setError("");
      },
      cancelAdd = function cancelAdd(): void {
        setIsAdding(false);
        setDraftName("");
        requestFocus({ add: true });
      },
      saveAddedRecord = async function saveAddedRecord(
        name: string,
      ): Promise<void> {
        setSaving(true);
        try {
          const created = await onCreate(name);
          setIsAdding(false);
          setDraftName("");
          requestFocus(focusRequestForCreated(created));
        } catch (createError: unknown) {
          setError(errorMessage(createError));
        }
        setSaving(false);
      },
      commitAdd = async function commitAdd(): Promise<void> {
        const name = readDraftName();

        if (name === undefined) {
          return;
        }

        await saveAddedRecord(name);
      },
      deleteRecord = async function deleteRecord(
        record: T,
        neighbour: T | undefined,
      ): Promise<void> {
        setBusyId(record.id);
        setError("");
        try {
          await onDelete(record.id);
          requestFocus(focusRequestForNeighbour(neighbour));
        } catch (deleteError: unknown) {
          setError(errorMessage(deleteError));
        }
        setBusyId(undefined);
      },
      deleteConfirmedRecord = async function deleteConfirmedRecord(
        record: T,
      ): Promise<void> {
        const index = records.findIndex((entry) => entry.id === record.id),
          neighbour = records.at(index + 1) ?? undefined;
        await deleteRecord(record, neighbour);
      },
      requestDelete = async function requestDelete(record: T): Promise<void> {
        const confirmed = await confirm({
          body: "This cannot be undone.",
          confirmLabel: "Delete",
          title: `Delete "${record.name}"?`,
        });

        if (!confirmed) {
          return;
        }

        await deleteConfirmedRecord(record);
      },
      setDefault = async function setDefault(record: T): Promise<void> {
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
        event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
        record: T,
      ): void {
        // Only the row itself edits. Tab can move focus onto a control inside the
        // Row (star, rename, delete), and those must activate themselves instead
        // Of the row swallowing Enter/Space as it bubbles up.
        if (event.target !== event.currentTarget) {
          return;
        }

        if (!(event.key === "Enter" || event.key === " ")) {
          return;
        }

        event.preventDefault();
        beginEdit(record);
      },
      handleEditKeyDown = function handleEditKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
        record: T,
      ): void {
        if (event.key === "Enter") {
          event.preventDefault();
          void commitEdit(record);
          return;
        }

        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();
        cancelEdit({ refocus: true });
      },
      handleAddKeyDown = function handleAddKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (event.key === "Enter") {
          event.preventDefault();
          void commitAdd();
          return;
        }

        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();
        cancelAdd();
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

export default useNamedRecordsEditing;
