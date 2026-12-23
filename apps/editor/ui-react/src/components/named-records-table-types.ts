import type { Dispatch, SetStateAction } from "react";
import type {
  FocusRequest,
  NamedRecord,
  NamedRecordDropTarget,
  NamedRecordsColumn,
} from "../lib/named-records";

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

interface NamedRecordsDragController {
  readonly beginDrag: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly clearDrag: () => void;
  readonly draggedId: number | undefined;
  readonly dropTarget: NamedRecordDropTarget | undefined;
  readonly handleBodyDragOver: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
  readonly handleBodyDrop: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
  readonly handleRowDragOver: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly handleRowDrop: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly leaveRow: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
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
