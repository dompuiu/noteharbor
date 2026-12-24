import type { Dispatch, SetStateAction } from "react";
import type { FocusRequest, NamedRecord } from "./named-records";
import type UiTypes from "../types/ui";

interface NamedRecordsEditingOptions<T extends NamedRecord> {
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly onCreate: (name: string) => Promise<T | undefined> | T | undefined;
  readonly onDelete: (id: number) => void | Promise<void>;
  readonly onSetDefault: (id: number) => void | Promise<void>;
  readonly onUpdate: (id: number, name: string) => void | Promise<void>;
  readonly records: readonly T[];
  readonly requestFocus: (request: FocusRequest) => void;
}

interface NamedRecordsEditingModeState {
  readonly draftName: string;
  readonly editingId: number | undefined;
  readonly isAdding: boolean;
  readonly setDraftName: Dispatch<SetStateAction<string>>;
  readonly setEditingId: Dispatch<SetStateAction<number | undefined>>;
  readonly setIsAdding: Dispatch<SetStateAction<boolean>>;
}

interface NamedRecordsEditingBusyState {
  readonly busyId: number | undefined;
  readonly error: string;
  readonly saving: boolean;
  readonly setBusyId: Dispatch<SetStateAction<number | undefined>>;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setSaving: Dispatch<SetStateAction<boolean>>;
}

type NamedRecordsEditingContext<T extends NamedRecord> =
  NamedRecordsEditingOptions<T> &
    NamedRecordsEditingModeState &
    NamedRecordsEditingBusyState;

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

export default interface NamedRecordsEditingTypes<T extends NamedRecord> {
  readonly NamedRecordsEditingBusyState: NamedRecordsEditingBusyState;
  readonly NamedRecordsEditingContext: NamedRecordsEditingContext<T>;
  readonly NamedRecordsEditingController: NamedRecordsEditingController<T>;
  readonly NamedRecordsEditingModeState: NamedRecordsEditingModeState;
  readonly NamedRecordsEditingOptions: NamedRecordsEditingOptions<T>;
}
