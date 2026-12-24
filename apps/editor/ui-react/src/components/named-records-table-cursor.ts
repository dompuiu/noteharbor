import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
} from "react";
import namedRecordsModule, { type NamedRecord } from "../lib/named-records";
import type NamedRecordsTableTypes from "./named-records-table-types";
import domTypeGuards from "../lib/dom-guards";
import handleNamedRecordsKey from "../lib/named-records-keys";

type NamedRecordsCursorOptions<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["cursorOptions"];

interface NamedRecordsCursorActions {
  readonly clearCursor: () => void;
  readonly focusRow: (id: number) => void;
  readonly moveFocus: (offset: number) => void;
  readonly pageFocus: (direction: number) => void;
}

interface NamedRecordsCursorResult<T extends NamedRecord> {
  readonly handleRowBlur: (
    record: T,
    event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
  ) => void;
}

interface NamedRecordsFocusContext {
  readonly focusedIdRef: LockedReferenceObject<number | undefined>;
  readonly rowRefs: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
  readonly setFocusedId: Dispatch<SetStateAction<number | undefined>>;
}

interface NamedRecordsMoveContext extends NamedRecordsFocusContext {
  readonly records: readonly NamedRecord[];
  readonly tableWrapRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface NamedRecordsKeyContext<T extends NamedRecord> {
  readonly anchor: LockedHTMLSpanElement | undefined;
  readonly clearCursor: () => void;
  readonly confirmOpen: boolean;
  readonly focusRow: (id: number) => void;
  readonly focusedId: number | undefined;
  readonly isAdding: boolean;
  readonly moveFocus: (offset: number) => void;
  readonly onAdd: () => void;
  readonly onDelete: (record: T) => void;
  readonly onEdit: (record: T) => void;
  readonly pageFocus: (direction: number) => void;
  readonly records: readonly T[];
  readonly rowFor: (id: number) => LockedHTMLTableRowElement | undefined;
}

type NamedRecordsKeyActions<T extends NamedRecord> = Pick<
  NamedRecordsKeyContext<T>,
  | "clearCursor"
  | "focusRow"
  | "focusedId"
  | "moveFocus"
  | "onAdd"
  | "onDelete"
  | "onEdit"
  | "pageFocus"
>;

const { nextFocusIndex, pageRowCount } = namedRecordsModule,
  clearNamedRecordsCursor = function clearNamedRecordsCursor(
    context: NamedRecordsFocusContext,
  ): void {
    Reflect.set(context.focusedIdRef, "current", undefined);
    context.setFocusedId(undefined);
  },
  focusNamedRecordRow = function focusNamedRecordRow(
    id: number,
    context: NamedRecordsFocusContext,
  ): void {
    const element = context.rowRefs.current.get(id);
    if (!element) {
      return;
    }
    element.focus();
    Reflect.set(context.focusedIdRef, "current", id);
    context.setFocusedId(id);
  },
  moveNamedRecordsFocus = function moveNamedRecordsFocus(
    offset: number,
    context: NamedRecordsMoveContext,
  ): void {
    const nextIndex = nextFocusIndex(
      context.records.map((record) => record.id),
      context.focusedIdRef.current,
      offset,
    );
    if (nextIndex >= 0) {
      focusNamedRecordRow(context.records[nextIndex].id, context);
    }
  },
  pageNamedRecordsFocus = function pageNamedRecordsFocus(
    direction: number,
    context: NamedRecordsMoveContext,
  ): void {
    moveNamedRecordsFocus(
      direction * pageRowCount(context.tableWrapRef.current ?? undefined),
      context,
    );
  },
  isRowBlurInside = function isRowBlurInside(
    event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
  ): boolean {
    return (
      event.relatedTarget !== null &&
      event.currentTarget.contains(
        domTypeGuards.requireNode(event.relatedTarget),
      )
    );
  },
  clearFocusedRow = function clearFocusedRow(
    recordId: number,
    context: NamedRecordsFocusContext,
  ): void {
    if (context.focusedIdRef.current === recordId) {
      Reflect.set(context.focusedIdRef, "current", undefined);
    }
    context.setFocusedId((current): number | undefined => {
      if (current === recordId) {
        return undefined;
      }
      return current;
    });
  },
  handleNamedRecordsRowBlur = function handleNamedRecordsRowBlur<
    T extends NamedRecord,
  >(
    options: NamedRecordsCursorOptions<T>,
    record: T,
    event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
  ): void {
    if (isRowBlurInside(event)) {
      return;
    }
    clearFocusedRow(record.id, options);
    if (options.editingId === record.id) {
      options.cancelEdit();
    }
  },
  buildNamedRecordsKeyActions = function buildNamedRecordsKeyActions<
    T extends NamedRecord,
  >(
    options: NamedRecordsCursorOptions<T>,
    actions: NamedRecordsCursorActions,
  ): NamedRecordsKeyActions<T> {
    return {
      clearCursor: actions.clearCursor,
      focusRow: actions.focusRow,
      focusedId: options.focusedIdRef.current,
      moveFocus: actions.moveFocus,
      onAdd: options.beginAdd,
      onDelete: (record: T) => void options.requestDelete(record),
      onEdit: options.beginEdit,
      pageFocus: actions.pageFocus,
    };
  },
  buildNamedRecordsKeyContext = function buildNamedRecordsKeyContext<
    T extends NamedRecord,
  >(
    options: NamedRecordsCursorOptions<T>,
    actions: NamedRecordsCursorActions,
  ): NamedRecordsKeyContext<T> {
    return {
      ...buildNamedRecordsKeyActions(options, actions),
      anchor: options.anchorRef.current ?? undefined,
      confirmOpen: options.confirmOpen,
      isAdding: options.isAdding,
      records: options.records,
      rowFor: (id: number): LockedHTMLTableRowElement | undefined =>
        options.rowRefs.current.get(id) ?? undefined,
    };
  },
  registerNamedRecordsKeyListener = function registerNamedRecordsKeyListener(
    handleKeyDown: (event: LockedDOMKeyboardEvent) => void,
  ): () => void {
    addEventListener("keydown", handleKeyDown);
    return (): void => {
      removeEventListener("keydown", handleKeyDown);
    };
  },
  useNamedRecordsGlobalKeydown = function useNamedRecordsGlobalKeydown<
    T extends NamedRecord,
  >(
    options: NamedRecordsCursorOptions<T>,
    actions: NamedRecordsCursorActions,
  ): void {
    const handleGlobalKeyDown = useEffectEvent(
      (event: LockedDOMKeyboardEvent) => {
        handleNamedRecordsKey(
          event,
          buildNamedRecordsKeyContext(options, actions),
        );
      },
    );
    useEffect(() => registerNamedRecordsKeyListener(handleGlobalKeyDown), []);
  },
  createNamedRecordsCursorActions = function createNamedRecordsCursorActions<
    T extends NamedRecord,
  >(options: NamedRecordsCursorOptions<T>): NamedRecordsCursorActions {
    return {
      clearCursor: function clearCursor(): void {
        clearNamedRecordsCursor(options);
      },
      focusRow: function focusRow(id: number): void {
        focusNamedRecordRow(id, options);
      },
      moveFocus: function moveFocus(offset: number): void {
        moveNamedRecordsFocus(offset, options);
      },
      pageFocus: function pageFocus(direction: number): void {
        pageNamedRecordsFocus(direction, options);
      },
    };
  },
  useNamedRecordsCursorState = function useNamedRecordsCursorState<
    T extends NamedRecord,
  >(options: NamedRecordsCursorOptions<T>): NamedRecordsCursorResult<T> {
    const actions = createNamedRecordsCursorActions(options);
    useNamedRecordsGlobalKeydown(options, actions);
    return {
      handleRowBlur: function handleRowBlur(
        record: T,
        event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
      ): void {
        handleNamedRecordsRowBlur(options, record, event);
      },
    };
  },
  namedRecordsTableCursorModule = {
    useNamedRecordsCursorState,
  };

export default namedRecordsTableCursorModule;
