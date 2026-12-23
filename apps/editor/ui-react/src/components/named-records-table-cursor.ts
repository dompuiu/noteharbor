import namedRecordsModule, { type NamedRecord } from "../lib/named-records";
import { useEffect, useEffectEvent } from "react";
import type NamedRecordsTableTypes from "./named-records-table-types";
import domTypeGuards from "../lib/dom-guards";
import handleNamedRecordsKey from "../lib/named-records-keys";

type NamedRecordsCursorOptions<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["cursorOptions"];

const { nextFocusIndex, pageRowCount } = namedRecordsModule,
  useNamedRecordsCursorState = function useNamedRecordsCursorState<
    T extends NamedRecord,
  >({
    anchorRef,
    beginAdd,
    beginEdit,
    cancelEdit,
    confirmOpen,
    editingId,
    focusedIdRef,
    isAdding,
    records,
    requestDelete,
    rowRefs,
    setFocusedId,
    tableWrapRef,
  }: NamedRecordsCursorOptions<T>): {
    handleRowBlur: (
      record: T,
      event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
    ) => void;
  } {
    const focusRow = function focusRow(id: number): void {
        const element = rowRefs.current.get(id);

        if (!element) {
          return;
        }

        element.focus();
        Reflect.set(focusedIdRef, "current", id);
        setFocusedId(id);
      },
      clearCursor = function clearCursor(): void {
        Reflect.set(focusedIdRef, "current", undefined);
        setFocusedId(undefined);
      },
      moveFocus = function moveFocus(offset: number): void {
        const nextIndex = nextFocusIndex(
          records.map((record) => record.id),
          focusedIdRef.current,
          offset,
        );

        if (nextIndex >= 0) {
          focusRow(records[nextIndex].id);
        }
      },
      pageFocus = function pageFocus(direction: number): void {
        moveFocus(direction * pageRowCount(tableWrapRef.current ?? undefined));
      },
      handleRowBlur = function handleRowBlur(
        record: T,
        event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
      ): void {
        if (
          event.relatedTarget !== null &&
          event.currentTarget.contains(
            domTypeGuards.requireNode(event.relatedTarget),
          )
        ) {
          return;
        }

        if (focusedIdRef.current === record.id) {
          Reflect.set(focusedIdRef, "current", undefined);
        }

        setFocusedId((current): number | undefined => {
          if (current === record.id) {
            return undefined;
          }
          return current;
        });

        if (editingId === record.id) {
          cancelEdit();
        }
      },
      handleGlobalKeyDown = useEffectEvent((event: LockedDOMKeyboardEvent) => {
        handleNamedRecordsKey(event, {
          anchor: anchorRef.current ?? undefined,
          clearCursor,
          confirmOpen,
          focusRow,
          focusedId: focusedIdRef.current,
          isAdding,
          moveFocus,
          onAdd: beginAdd,
          onDelete: (record: T) => void requestDelete(record),
          onEdit: beginEdit,
          pageFocus,
          records,
          rowFor: (id: number) => rowRefs.current.get(id) ?? undefined,
        });
      });

    useEffect(() => {
      addEventListener("keydown", handleGlobalKeyDown);
      return (): void => {
        removeEventListener("keydown", handleGlobalKeyDown);
      };
    }, []);

    return { handleRowBlur };
  },
  namedRecordsTableCursorModule = {
    useNamedRecordsCursorState,
  };

export default namedRecordsTableCursorModule;
