import type { Dispatch, SetStateAction } from "react";
import type {
  FocusRequest,
  NamedRecord,
  NamedRecordsColumn,
} from "../lib/named-records";
import type NamedRecordsDragTypes from "../lib/named-records-drag-types";
import type NamedRecordsEditingTypes from "../lib/named-records-editing-types";

type NamedRecordsDragController =
  NamedRecordsDragTypes<NamedRecord>["NamedRecordsDragController"];
type NamedRecordsEditingController<T extends NamedRecord> =
  NamedRecordsEditingTypes<T>["NamedRecordsEditingController"];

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

export default interface NamedRecordsTableTypes<T extends NamedRecord> {
  readonly cursorOptions: NamedRecordsCursorOptions<T>;
  readonly dragController: NamedRecordsDragController;
  readonly editingController: NamedRecordsEditingController<T>;
  readonly focusEffectsOptions: NamedRecordsFocusEffectsOptions<T>;
  readonly focusTargetResult: FocusTargetResult;
  readonly gridProperties: NamedRecordsTableGridProperties<T>;
  readonly tableProperties: NamedRecordsTableProperties<T>;
}
