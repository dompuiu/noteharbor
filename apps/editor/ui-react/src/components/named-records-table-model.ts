"use no memo";

import type { FocusRequest, NamedRecord } from "../lib/named-records";
import { useRef, useState } from "react";
import type NamedRecordsTableTypes from "./named-records-table-types";
import confirmDialogModule from "./confirm-dialog";
import namedRecordsTableCursorModule from "./named-records-table-cursor";
import namedRecordsTableFocusModule from "./named-records-table-focus";
import useNamedRecordsDrag from "../lib/use-named-records-drag";
import useNamedRecordsEditing from "../lib/use-named-records-editing";

type TableProperties<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["tableProperties"];
type NamedRecordsEditing<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["editingController"];
type NamedRecordsDragController =
  NamedRecordsTableTypes<NamedRecord>["dragController"];
type NamedRecordsCursorOptions<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["cursorOptions"];

interface NamedRecordsTableReferences {
  readonly addButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly addInputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly anchorReference: LockedReferenceObject<LockedHTMLSpanElement | null>;
  readonly focusedIdReference: LockedReferenceObject<number | undefined>;
  readonly mouseFocusSuppressReference: LockedReferenceObject<boolean>;
  readonly rowReferences: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
  readonly tableWrapReference: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface NamedRecordsTableEditingState<T extends NamedRecord> {
  readonly confirmOpen: boolean;
  readonly dialog: LockedReactNode;
  readonly editing: NamedRecordsEditing<T>;
  readonly focusRequest: FocusRequest | undefined;
  readonly focusedId: number | undefined;
  readonly setFocusedId: (
    update:
      | number
      | undefined
      | ((current: number | undefined) => number | undefined),
  ) => void;
}

type NamedRecordsTableModel<T extends NamedRecord> =
  NamedRecordsTableEditingState<T> &
    NamedRecordsTableReferences &
    TableProperties<T> & {
      readonly drag: NamedRecordsDragController;
      readonly handleRowBlur: (
        record: T,
        event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
      ) => void;
    };

type CursorBaseProperties<T extends NamedRecord> = Pick<
  NamedRecordsCursorOptions<T>,
  | "anchorRef"
  | "beginAdd"
  | "confirmOpen"
  | "editingId"
  | "focusedIdRef"
  | "isAdding"
  | "records"
  | "setFocusedId"
  | "tableWrapRef"
>;
type CursorEditProperties<T extends NamedRecord> = Pick<
  NamedRecordsCursorOptions<T>,
  "beginEdit" | "cancelEdit" | "requestDelete" | "rowRefs"
>;
const { useNamedRecordsFocusEffects } = namedRecordsTableFocusModule,
  { useNamedRecordsCursorState } = namedRecordsTableCursorModule,
  { useConfirmation } = confirmDialogModule,
  useNamedRecordsTableReferences =
    function useNamedRecordsTableReferences(): NamedRecordsTableReferences {
      const anchorReference = useRef<LockedHTMLSpanElement | null>(null),
        addButtonReference = useRef<LockedHTMLButtonElement | null>(null),
        addInputReference = useRef<LockedHTMLInputElement | null>(null),
        rowReferences = useRef<Map<number, LockedHTMLTableRowElement>>(
          new Map(),
        ),
        tableWrapReference = useRef<LockedHTMLDivElement | null>(null),
        focusedIdReference = useRef<number | undefined>(undefined),
        mouseFocusSuppressReference = useRef(false);
      return {
        addButtonReference,
        addInputReference,
        anchorReference,
        focusedIdReference,
        mouseFocusSuppressReference,
        rowReferences,
        tableWrapReference,
      };
    },
  buildNamedRecordsEditingOptions = function buildNamedRecordsEditingOptions<
    T extends NamedRecord,
  >(
    properties: TableProperties<T>,
    confirm: ReturnType<typeof useConfirmation>["confirm"],
    requestFocus: (request: FocusRequest | undefined) => void,
  ): Parameters<typeof useNamedRecordsEditing<T>>[0] {
    return {
      confirm,
      onCreate: properties.onCreate,
      onDelete: properties.onDelete,
      onSetDefault: properties.onSetDefault,
      onUpdate: properties.onUpdate,
      records: properties.records,
      requestFocus,
    };
  },
  useFocusedRowState = function useFocusedRowState(): {
    readonly focusRequest: FocusRequest | undefined;
    readonly focusedId: number | undefined;
    readonly setFocusRequest: (request: FocusRequest | undefined) => void;
    readonly setFocusedId: (
      update:
        | number
        | undefined
        | ((current: number | undefined) => number | undefined),
    ) => void;
  } {
    const [focusedId, setFocusedId] = useState<number | undefined>(),
      [focusRequest, setFocusRequest] = useState<FocusRequest | undefined>();
    return { focusRequest, focusedId, setFocusRequest, setFocusedId };
  },
  useTableEditingController = function useTableEditingController<
    T extends NamedRecord,
  >(
    properties: TableProperties<T>,
    confirm: ReturnType<typeof useConfirmation>["confirm"],
    focusedState: {
      readonly setFocusRequest: (request: FocusRequest | undefined) => void;
    },
  ): NamedRecordsEditing<T> {
    return useNamedRecordsEditing(
      buildNamedRecordsEditingOptions(
        properties,
        confirm,
        focusedState.setFocusRequest,
      ),
    );
  },
  useTableEditingState = function useTableEditingState<T extends NamedRecord>(
    properties: TableProperties<T>,
  ): NamedRecordsTableEditingState<T> {
    const confirmation = useConfirmation(),
      focusedState = useFocusedRowState(),
      editing = useTableEditingController(
        properties,
        confirmation.confirm,
        focusedState,
      );
    return {
      confirmOpen: confirmation.isOpen,
      dialog: confirmation.dialog,
      editing,
      focusRequest: focusedState.focusRequest,
      focusedId: focusedState.focusedId,
      setFocusedId: focusedState.setFocusedId,
    };
  },
  useNamedRecordsTableDrag = function useNamedRecordsTableDrag<
    T extends NamedRecord,
  >(
    properties: TableProperties<T>,
    references: NamedRecordsTableReferences,
    setError: (message: string) => void,
  ): NamedRecordsDragController {
    return useNamedRecordsDrag({
      canReorder: Boolean(properties.onReorder),
      onError: setError,
      onReorder: properties.onReorder,
      records: properties.records,
      releaseFocusLatch: (): void => {
        Reflect.set(references.mouseFocusSuppressReference, "current", false);
      },
      rowRefs: references.rowReferences,
    });
  },
  buildCursorBaseOptions = function buildCursorBaseOptions<
    T extends NamedRecord,
  >(
    properties: TableProperties<T>,
    references: NamedRecordsTableReferences,
    state: NamedRecordsTableEditingState<T>,
  ): CursorBaseProperties<T> {
    return {
      anchorRef: references.anchorReference,
      beginAdd: state.editing.beginAdd,
      confirmOpen: state.confirmOpen,
      editingId: state.editing.editingId,
      focusedIdRef: references.focusedIdReference,
      isAdding: state.editing.isAdding,
      records: properties.records,
      setFocusedId: state.setFocusedId,
      tableWrapRef: references.tableWrapReference,
    };
  },
  buildCursorEditOptions = function buildCursorEditOptions<
    T extends NamedRecord,
  >(
    references: NamedRecordsTableReferences,
    state: NamedRecordsTableEditingState<T>,
  ): CursorEditProperties<T> {
    return {
      beginEdit: state.editing.beginEdit,
      cancelEdit: state.editing.cancelEdit,
      requestDelete: state.editing.requestDelete,
      rowRefs: references.rowReferences,
    };
  },
  useNamedRecordsTableCursor = function useNamedRecordsTableCursor<
    T extends NamedRecord,
  >(
    properties: TableProperties<T>,
    references: NamedRecordsTableReferences,
    state: NamedRecordsTableEditingState<T>,
  ): {
    readonly handleRowBlur: (
      record: T,
      event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
    ) => void;
  } {
    const options = {
      ...buildCursorBaseOptions(properties, references, state),
      ...buildCursorEditOptions(references, state),
    };
    return useNamedRecordsCursorState(options);
  },
  useNamedRecordsTableFocus = function useNamedRecordsTableFocus<
    T extends NamedRecord,
  >(
    properties: TableProperties<T>,
    references: NamedRecordsTableReferences,
    state: NamedRecordsTableEditingState<T>,
  ): void {
    useNamedRecordsFocusEffects({
      addButtonRef: references.addButtonReference,
      addInputRef: references.addInputReference,
      anchorRef: references.anchorReference,
      editingId: state.editing.editingId,
      focusRequest: state.focusRequest,
      isAdding: state.editing.isAdding,
      mouseFocusSuppressRef: references.mouseFocusSuppressReference,
      records: properties.records,
      rowRefs: references.rowReferences,
    });
  },
  useNamedRecordsTableModel = function useNamedRecordsTableModel<
    T extends NamedRecord,
  >(properties: TableProperties<T>): NamedRecordsTableModel<T> {
    const references = useNamedRecordsTableReferences(),
      editingState = useTableEditingState(properties),
      drag = useNamedRecordsTableDrag(
        properties,
        references,
        editingState.editing.setError,
      ),
      cursor = useNamedRecordsTableCursor(properties, references, editingState);
    useNamedRecordsTableFocus(properties, references, editingState);
    return {
      ...properties,
      ...references,
      ...editingState,
      drag,
      handleRowBlur: cursor.handleRowBlur,
    };
  },
  namedRecordsTableModelModule = {
    useNamedRecordsTableModel,
  };

export default namedRecordsTableModelModule;
