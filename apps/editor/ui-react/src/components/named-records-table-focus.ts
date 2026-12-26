"use no memo";

import type { FocusRequest, NamedRecord } from "../lib/named-records";
import { useEffect, useEffectEvent, useRef } from "react";
import type NamedRecordsTableTypes from "./named-records-table-types";

type FocusTargetResult =
  NamedRecordsTableTypes<NamedRecord>["focusTargetResult"];

type NamedRecordsFocusEffectsOptions<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["focusEffectsOptions"];

interface FocusRequestApplyOptions {
  readonly addButtonRef: NamedRecordsFocusEffectsOptions<NamedRecord>["addButtonRef"];
  readonly anchorRef: NamedRecordsFocusEffectsOptions<NamedRecord>["anchorRef"];
  readonly focusRequest: FocusRequest | undefined;
  readonly records: readonly NamedRecord[];
  readonly rowRefs: NamedRecordsFocusEffectsOptions<NamedRecord>["rowRefs"];
}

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
    return { element, handled: element !== undefined };
  },
  useAddInputFocus = function useAddInputFocus(
    addInputReference: NamedRecordsFocusEffectsOptions<NamedRecord>["addInputRef"],
    isAdding: boolean,
  ): void {
    useEffect(() => {
      if (isAdding) {
        addInputReference.current?.focus();
      }
    }, [addInputReference, isAdding]);
  },
  useEditingInputFocus = function useEditingInputFocus(
    editingId: number | undefined,
    rowReferences: NamedRecordsFocusEffectsOptions<NamedRecord>["rowRefs"],
  ): void {
    useEffect(() => {
      if (editingId === undefined) {
        return;
      }
      const input = rowReferences.current
        .get(editingId)
        ?.querySelector<HTMLInputElement>(".named-records-name-input");
      input?.focus();
      input?.select();
    }, [editingId, rowReferences]);
  },
  buildFocusTargetOptions = function buildFocusTargetOptions(
    options: FocusRequestApplyOptions,
  ): Parameters<typeof resolveFocusTarget>[2] {
    return {
      addButton: options.addButtonRef.current ?? undefined,
      anchor: options.anchorRef.current ?? undefined,
    };
  },
  resolveFocusRequest = function resolveFocusRequest(
    options: FocusRequestApplyOptions,
    focusRequest: FocusRequest,
  ): ReturnType<typeof resolveFocusTarget> {
    return resolveFocusTarget(
      focusRequest,
      options.rowRefs.current,
      buildFocusTargetOptions(options),
    );
  },
  applyResolvedFocusRequest = function applyResolvedFocusRequest(
    options: FocusRequestApplyOptions,
    handledReference: LockedReferenceObject<FocusRequest | undefined>,
    focusRequest: FocusRequest,
  ): void {
    const result = resolveFocusRequest(options, focusRequest);
    if (!result.handled) {
      return;
    }
    Reflect.set(handledReference, "current", focusRequest);
    result.element?.focus();
  },
  applyFocusRequest = function applyFocusRequest(
    options: FocusRequestApplyOptions,
    handledReference: LockedReferenceObject<FocusRequest | undefined>,
  ): void {
    const { focusRequest } = options;
    if (
      focusRequest === undefined ||
      handledReference.current === focusRequest
    ) {
      return;
    }
    applyResolvedFocusRequest(options, handledReference, focusRequest);
  },
  useFocusRequestEffect = function useFocusRequestEffect(
    options: FocusRequestApplyOptions,
  ): void {
    const handledReference = useRef<FocusRequest | undefined>(undefined),
      applyCurrentFocusRequest = useEffectEvent((): void => {
        applyFocusRequest(options, handledReference);
      });
    useEffect(() => {
      applyCurrentFocusRequest();
    }, [
      options.addButtonRef,
      options.anchorRef,
      options.focusRequest,
      options.records,
      options.rowRefs,
    ]);
  },
  useMouseFocusSuppressionRelease = function useMouseFocusSuppressionRelease(
    mouseFocusSuppressReference: NamedRecordsFocusEffectsOptions<NamedRecord>["mouseFocusSuppressRef"],
  ): void {
    useEffect(() => {
      const releaseMouseFocusSuppression =
        function releaseMouseFocusSuppression(): void {
          Reflect.set(mouseFocusSuppressReference, "current", false);
        };
      addEventListener("mouseup", releaseMouseFocusSuppression);
      return (): void => {
        removeEventListener("mouseup", releaseMouseFocusSuppression);
      };
    }, [mouseFocusSuppressReference]);
  },
  useNamedRecordsFocusEffects = function useNamedRecordsFocusEffects<
    T extends NamedRecord,
  >(options: NamedRecordsFocusEffectsOptions<T>): void {
    useAddInputFocus(options.addInputRef, options.isAdding);
    useEditingInputFocus(options.editingId, options.rowRefs);
    useFocusRequestEffect(options);
    useMouseFocusSuppressionRelease(options.mouseFocusSuppressRef);
  },
  namedRecordsTableFocusModule = {
    namedRecordsColumnCount,
    useNamedRecordsFocusEffects,
  };

export default namedRecordsTableFocusModule;
