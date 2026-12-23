import type { FocusRequest, NamedRecord } from "../lib/named-records";
import { useEffect, useRef } from "react";
import type NamedRecordsTableTypes from "./named-records-table-types";

type FocusTargetResult =
  NamedRecordsTableTypes<NamedRecord>["focusTargetResult"];

type NamedRecordsFocusEffectsOptions<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["focusEffectsOptions"];

const namedRecordsColumnCount = function namedRecordsColumnCount(
    canReorder: boolean,
    extraColumnCount: number,
  ): number {
    if (canReorder) {
      return extraColumnCount + 2 + 1 + 1;
    }
    return extraColumnCount + 2 + 1;
  },
  resolveFocusTarget = function resolveFocusTarget(
    focusRequest: FocusRequest,
    rowReferences: Readonly<Map<number, LockedHTMLTableRowElement>>,
    anchors: {
      readonly addButton: LockedHTMLButtonElement | undefined;
      readonly anchor: LockedHTMLSpanElement | undefined;
    },
  ): FocusTargetResult {
    if (focusRequest.add === true) {
      return { element: anchors.addButton, handled: true };
    }

    if (focusRequest.anchor === true) {
      return { element: anchors.anchor, handled: true };
    }

    if (focusRequest.id === undefined) {
      return { element: undefined, handled: false };
    }

    const element = rowReferences.get(focusRequest.id);

    if (!element) {
      return { element: undefined, handled: false };
    }

    return { element, handled: true };
  },
  useNamedRecordsFocusEffects = function useNamedRecordsFocusEffects<
    T extends NamedRecord,
  >({
    addButtonRef,
    addInputRef,
    anchorRef,
    editingId,
    focusRequest,
    isAdding,
    mouseFocusSuppressRef,
    records,
    rowRefs,
  }: NamedRecordsFocusEffectsOptions<T>): void {
    const handledFocusRequestReference = useRef<FocusRequest | undefined>(
      undefined,
    );

    useEffect(() => {
      if (isAdding) {
        addInputRef.current?.focus();
      }
    }, [addInputRef, isAdding]);

    useEffect(() => {
      if (editingId === undefined) {
        return;
      }

      const input = rowRefs.current
        .get(editingId)
        ?.querySelector<HTMLInputElement>(".named-records-name-input");

      input?.focus();
      input?.select();
    }, [editingId, rowRefs]);

    useEffect(() => {
      if (
        !focusRequest ||
        handledFocusRequestReference.current === focusRequest
      ) {
        return;
      }

      const result = resolveFocusTarget(focusRequest, rowRefs.current, {
        addButton: addButtonRef.current ?? undefined,
        anchor: anchorRef.current ?? undefined,
      });

      if (!result.handled) {
        return;
      }

      handledFocusRequestReference.current = focusRequest;
      result.element?.focus();
    }, [addButtonRef, anchorRef, focusRequest, records, rowRefs]);

    // Release the mouse-press latch even when the release happens outside the
    // Row (or outside the window) — otherwise the next focus would silently
    // Skip painting the cursor once.
    useEffect(() => {
      const releaseMouseFocusSuppression =
        function releaseMouseFocusSuppression(): void {
          Reflect.set(mouseFocusSuppressRef, "current", false);
        };

      addEventListener("mouseup", releaseMouseFocusSuppression);
      return (): void => {
        removeEventListener("mouseup", releaseMouseFocusSuppression);
      };
    }, [mouseFocusSuppressRef]);
  },
  namedRecordsTableFocusModule = {
    namedRecordsColumnCount,
    useNamedRecordsFocusEffects,
  };

export default namedRecordsTableFocusModule;
