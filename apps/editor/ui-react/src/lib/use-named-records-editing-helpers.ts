import { type Dispatch, type SetStateAction, useState } from "react";
import type { FocusRequest, NamedRecord } from "./named-records";
import type UiTypes from "../types/ui";
import namedRecordsEditingActionHelpersModule from "./named-records-editing-action-helpers";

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

interface NamedRecordsEditingEditActions<T extends NamedRecord> {
  readonly beginEdit: (record: T) => void;
  readonly cancelEdit: (options?: { readonly refocus?: boolean }) => void;
  readonly commitEdit: (record: T) => Promise<void>;
  readonly handleEditKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    record: T,
  ) => void;
  readonly handleRowKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
    record: T,
  ) => void;
}

interface NamedRecordsEditingAddActions {
  readonly beginAdd: () => void;
  readonly cancelAdd: () => void;
  readonly commitAdd: () => Promise<void>;
  readonly handleAddKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
}

interface NamedRecordsEditingRecordActions<T extends NamedRecord> {
  readonly requestDelete: (record: T) => Promise<void>;
  readonly setDefault: (record: T) => Promise<void>;
}

interface NamedRecordsEditingFields {
  readonly busyId: number | undefined;
  readonly draftName: string;
  readonly editingId: number | undefined;
  readonly error: string;
  readonly isAdding: boolean;
  readonly saving: boolean;
  readonly setDraftName: Dispatch<SetStateAction<string>>;
  readonly setError: Dispatch<SetStateAction<string>>;
}

type NamedRecordsEditingController<T extends NamedRecord> =
  NamedRecordsEditingFields &
    NamedRecordsEditingEditActions<T> &
    NamedRecordsEditingAddActions &
    NamedRecordsEditingRecordActions<T>;

const {
    beginAddRecord,
    beginEditRecord,
    cancelAddRecord,
    cancelEditRecord,
    commitAddRecord,
    commitEditRecord,
    handleAddKeyDownRecord,
    handleEditKeyDownRecord,
    handleRowKeyDownRecord,
    requestDeleteRecord,
    setDefaultRecord,
  } = namedRecordsEditingActionHelpersModule,
  useNamedRecordsEditingModeState =
    function useNamedRecordsEditingModeState(): NamedRecordsEditingModeState {
      const [editingId, setEditingId] = useState<number | undefined>(),
        [draftName, setDraftName] = useState(""),
        [isAdding, setIsAdding] = useState(false);
      return {
        draftName,
        editingId,
        isAdding,
        setDraftName,
        setEditingId,
        setIsAdding,
      };
    },
  useNamedRecordsEditingBusyState =
    function useNamedRecordsEditingBusyState(): NamedRecordsEditingBusyState {
      const [busyId, setBusyId] = useState<number | undefined>(),
        [saving, setSaving] = useState(false),
        [error, setError] = useState("");
      return {
        busyId,
        error,
        saving,
        setBusyId,
        setError,
        setSaving,
      };
    },
  useNamedRecordsEditingEditActions =
    function useNamedRecordsEditingEditActions<T extends NamedRecord>(
      context: Readonly<NamedRecordsEditingContext<T>>,
    ): NamedRecordsEditingEditActions<T> {
      return {
        beginEdit: (record): void => {
          beginEditRecord(context, record);
        },
        cancelEdit: (options): void => {
          cancelEditRecord(context, options);
        },
        commitEdit: async (record): Promise<void> =>
          commitEditRecord(context, record),
        handleEditKeyDown: (event, record): void => {
          handleEditKeyDownRecord(context, event, record);
        },
        handleRowKeyDown: (event, record): void => {
          handleRowKeyDownRecord(context, event, record);
        },
      };
    },
  useNamedRecordsEditingAddActions = function useNamedRecordsEditingAddActions<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsEditingContext<T>>,
  ): NamedRecordsEditingAddActions {
    return {
      beginAdd: (): void => {
        beginAddRecord(context);
      },
      cancelAdd: (): void => {
        cancelAddRecord(context);
      },
      commitAdd: async (): Promise<void> => commitAddRecord(context),
      handleAddKeyDown: (event): void => {
        handleAddKeyDownRecord(context, event);
      },
    };
  },
  useNamedRecordsEditingRecordActions =
    function useNamedRecordsEditingRecordActions<T extends NamedRecord>(
      context: Readonly<NamedRecordsEditingContext<T>>,
    ): NamedRecordsEditingRecordActions<T> {
      return {
        requestDelete: async (record): Promise<void> =>
          requestDeleteRecord(context, record),
        setDefault: async (record): Promise<void> =>
          setDefaultRecord(context, record),
      };
    },
  selectNamedRecordsEditingFields = function selectNamedRecordsEditingFields(
    context: Readonly<NamedRecordsEditingContext<NamedRecord>>,
  ): NamedRecordsEditingFields {
    return {
      busyId: context.busyId,
      draftName: context.draftName,
      editingId: context.editingId,
      error: context.error,
      isAdding: context.isAdding,
      saving: context.saving,
      setDraftName: context.setDraftName,
      setError: context.setError,
    };
  },
  useNamedRecordsEditingController = function useNamedRecordsEditingController<
    T extends NamedRecord,
  >(
    options: Readonly<NamedRecordsEditingOptions<T>>,
  ): NamedRecordsEditingController<T> {
    const modeState = useNamedRecordsEditingModeState(),
      busyState = useNamedRecordsEditingBusyState(),
      context: NamedRecordsEditingContext<T> = {
        ...options,
        ...modeState,
        ...busyState,
      };
    return {
      ...useNamedRecordsEditingEditActions(context),
      ...useNamedRecordsEditingAddActions(context),
      ...useNamedRecordsEditingRecordActions(context),
      ...selectNamedRecordsEditingFields(context),
    };
  },
  namedRecordsEditingHelpersModule = {
    useNamedRecordsEditingController,
  };

export default namedRecordsEditingHelpersModule;
