import type { Dispatch, SetStateAction } from "react";
import type { FocusRequest, NamedRecord } from "./named-records";
import type UiTypes from "../types/ui";
import namedRecordsEditingHelpersModule from "./use-named-records-editing-helpers";

interface UseNamedRecordsEditingOptions<T extends NamedRecord> {
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly onCreate: (name: string) => Promise<T | undefined> | T | undefined;
  readonly onDelete: (id: number) => void | Promise<void>;
  readonly onSetDefault: (id: number) => void | Promise<void>;
  readonly onUpdate: (id: number, name: string) => void | Promise<void>;
  readonly records: readonly T[];
  readonly requestFocus: (request: FocusRequest) => void;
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

const { useNamedRecordsEditingController } = namedRecordsEditingHelpersModule,
  useNamedRecordsEditing = function useNamedRecordsEditing<
    T extends NamedRecord,
  >(
    options: UseNamedRecordsEditingOptions<T>,
  ): NamedRecordsEditingController<T> {
    return useNamedRecordsEditingController(options);
  };

export default useNamedRecordsEditing;
