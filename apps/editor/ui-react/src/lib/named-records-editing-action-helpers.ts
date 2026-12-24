import type { FocusRequest, NamedRecord } from "./named-records";
import type NamedRecordsEditingTypes from "./named-records-editing-types";
import errorsModule from "./errors";

type NamedRecordsEditingContext<T extends NamedRecord> =
  NamedRecordsEditingTypes<T>["NamedRecordsEditingContext"];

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
  readDraftName = function readDraftName<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
  ): string | undefined {
    const name = context.draftName.trim();
    if (!name) {
      context.setError("A name is required.");
      return undefined;
    }

    context.setError("");
    return name;
  },
  beginEditRecord = function beginEditRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
    record: T,
  ): void {
    context.setEditingId(record.id);
    context.setDraftName(record.name);
    context.setError("");
  },
  cancelEditRecord = function cancelEditRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
    options: { readonly refocus?: boolean } = {},
  ): void {
    context.setEditingId(undefined);
    context.setDraftName("");
    if (options.refocus === true) {
      context.requestFocus({ id: context.editingId });
    }
  },
  saveEditRecord = async function saveEditRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
    record: T,
    name: string,
  ): Promise<void> {
    context.setBusyId(record.id);
    try {
      await context.onUpdate(record.id, name);
      context.setEditingId(undefined);
      context.setDraftName("");
      context.requestFocus({ id: record.id });
    } catch (updateError: unknown) {
      context.setError(errorMessage(updateError));
    }
    context.setBusyId(undefined);
  },
  commitEditRecord = async function commitEditRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
    record: T,
  ): Promise<void> {
    const name = readDraftName(context);
    if (name === undefined) {
      return;
    }

    if (name === record.name) {
      cancelEditRecord(context, { refocus: true });
      return;
    }

    await saveEditRecord(context, record, name);
  },
  beginAddRecord = function beginAddRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
  ): void {
    context.setIsAdding(true);
    context.setDraftName("");
    context.setError("");
  },
  cancelAddRecord = function cancelAddRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
  ): void {
    context.setIsAdding(false);
    context.setDraftName("");
    context.requestFocus({ add: true });
  },
  saveAddedRecord = async function saveAddedRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
    name: string,
  ): Promise<void> {
    context.setSaving(true);
    try {
      const created = await context.onCreate(name);
      context.setIsAdding(false);
      context.setDraftName("");
      context.requestFocus(focusRequestForCreated(created));
    } catch (createError: unknown) {
      context.setError(errorMessage(createError));
    }
    context.setSaving(false);
  },
  commitAddRecord = async function commitAddRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
  ): Promise<void> {
    const name = readDraftName(context);
    if (name === undefined) {
      return;
    }

    await saveAddedRecord(context, name);
  },
  deleteRecord = async function deleteRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
    record: T,
    neighbour: T | undefined,
  ): Promise<void> {
    context.setBusyId(record.id);
    context.setError("");
    try {
      await context.onDelete(record.id);
      context.requestFocus(focusRequestForNeighbour(neighbour));
    } catch (deleteError: unknown) {
      context.setError(errorMessage(deleteError));
    }
    context.setBusyId(undefined);
  },
  deleteConfirmedRecord = async function deleteConfirmedRecord<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsEditingContext<T>>,
    record: T,
  ): Promise<void> {
    const index = context.records.findIndex((entry) => entry.id === record.id),
      neighbour = context.records.at(index + 1) ?? undefined;
    await deleteRecord(context, record, neighbour);
  },
  requestDeleteRecord = async function requestDeleteRecord<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsEditingContext<T>>,
    record: T,
  ): Promise<void> {
    const confirmed = await context.confirm({
      body: "This cannot be undone.",
      confirmLabel: "Delete",
      title: `Delete "${record.name}"?`,
    });

    if (!confirmed) {
      return;
    }

    await deleteConfirmedRecord(context, record);
  },
  setDefaultRecord = async function setDefaultRecord<T extends NamedRecord>(
    context: Readonly<NamedRecordsEditingContext<T>>,
    record: T,
  ): Promise<void> {
    if (record.isDefault) {
      return;
    }

    context.setBusyId(record.id);
    context.setError("");
    try {
      await context.onSetDefault(record.id);
    } catch (defaultError: unknown) {
      context.setError(errorMessage(defaultError));
    }
    context.setBusyId(undefined);
  },
  handleRowKeyDownRecord = function handleRowKeyDownRecord<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsEditingContext<T>>,
    event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
    record: T,
  ): void {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (!(event.key === "Enter" || event.key === " ")) {
      return;
    }

    event.preventDefault();
    beginEditRecord(context, record);
  },
  handleEditKeyDownRecord = function handleEditKeyDownRecord<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsEditingContext<T>>,
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    record: T,
  ): void {
    if (event.key === "Enter") {
      event.preventDefault();
      void commitEditRecord(context, record);
      return;
    }

    if (event.key !== "Escape") {
      return;
    }

    event.preventDefault();
    cancelEditRecord(context, { refocus: true });
  },
  handleAddKeyDownRecord = function handleAddKeyDownRecord<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsEditingContext<T>>,
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ): void {
    if (event.key === "Enter") {
      event.preventDefault();
      void commitAddRecord(context);
      return;
    }

    if (event.key !== "Escape") {
      return;
    }

    event.preventDefault();
    cancelAddRecord(context);
  },
  namedRecordsEditingActionHelpersModule = {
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
  };

export default namedRecordsEditingActionHelpersModule;
