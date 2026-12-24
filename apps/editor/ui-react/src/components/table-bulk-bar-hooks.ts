import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import type TableBulkBarModelTypes from "./table-bulk-bar-model-types";
import tableBulkBarHelpersModule from "./table-bulk-bar-helpers";
import tableBulkBarMoveModule from "./table-bulk-bar-move";

type TableBulkBarProperties = TableBulkBarModelTypes["TableBulkBarProperties"];
type BulkBarDeleteState = TableBulkBarModelTypes["BulkBarDeleteState"];
type BulkBarMoveModel = TableBulkBarModelTypes["BulkBarMoveModel"];
type BulkBarCallbacks = TableBulkBarModelTypes["BulkBarCallbacks"];
type TableBulkBarModel = TableBulkBarModelTypes["TableBulkBarModel"];

const { handleBulkBarKeyDown, selectedNotesNoun } = tableBulkBarHelpersModule,
  { moveReason } = tableBulkBarMoveModule,
  useBulkWorkStarter = function useBulkWorkStarter(
    setWorking: Dispatch<SetStateAction<boolean>>,
    workingReference: LockedReferenceObject<boolean>,
  ): () => void {
    return (): void => {
      Reflect.set(workingReference, "current", true);
      setWorking(true);
    };
  },
  useBulkDeleteRunner = function useBulkDeleteRunner(
    onDelete: TableBulkBarProperties["onDelete"],
    setWorking: Dispatch<SetStateAction<boolean>>,
    workingReference: LockedReferenceObject<boolean>,
  ): () => Promise<void> {
    const reportWorkStarted = useBulkWorkStarter(setWorking, workingReference);
    return async function runBulkDelete(): Promise<void> {
      if (workingReference.current) {
        return;
      }
      try {
        await onDelete(reportWorkStarted);
      } finally {
        Reflect.set(workingReference, "current", false);
        setWorking(false);
      }
    };
  },
  useBulkBarDeleteState = function useBulkBarDeleteState(
    properties: TableBulkBarProperties,
  ): BulkBarDeleteState {
    const [working, setWorking] = useState(false),
      workingReference = useRef(false),
      handleDelete = useBulkDeleteRunner(
        properties.onDelete,
        setWorking,
        workingReference,
      );
    return {
      busy: working || (properties.ownershipSaving ?? false),
      handleDelete,
      working,
    };
  },
  canMoveSelection = function canMoveSelection(
    properties: TableBulkBarProperties,
    direction: "up" | "down",
  ): boolean {
    if (direction === "up") {
      return properties.canMoveSelectionUp ?? false;
    }
    return properties.canMoveSelectionDown ?? false;
  },
  barMoveReasonFor = function barMoveReasonFor(
    properties: TableBulkBarProperties,
    direction: "up" | "down",
  ): string | undefined {
    return moveReason({
      canMove: canMoveSelection(properties, direction),
      direction,
      saving: properties.saving ?? false,
      selectionContiguous: properties.selectionContiguous ?? false,
    });
  },
  useBulkBarMoveModel = function useBulkBarMoveModel(
    properties: TableBulkBarProperties,
    isBusy: boolean,
  ): BulkBarMoveModel {
    const moveReasonId = useId(),
      moveUpReason = barMoveReasonFor(properties, "up"),
      moveDownReason = barMoveReasonFor(properties, "down");
    return {
      moveDownDisabled: isBusy || moveDownReason !== undefined,
      moveDownReason,
      moveDownReasonId: `${moveReasonId}-down`,
      moveUpDisabled: isBusy || moveUpReason !== undefined,
      moveUpReason,
      moveUpReasonId: `${moveReasonId}-up`,
      selectedNoun: selectedNotesNoun(properties.selectedCount),
    };
  },
  useBarReferenceCallback = function useBarReferenceCallback(
    barReference: TableBulkBarProperties["barRef"],
  ): (element: LockedHTMLDivElement | null) => void {
    return useCallback(
      (element: LockedHTMLDivElement | null): void => {
        Reflect.set(barReference, "current", element);
      },
      [barReference],
    );
  },
  useButtonReferenceCallback = function useButtonReferenceCallback(
    reference: TableBulkBarProperties["tagsButtonRef"],
  ): (element: LockedHTMLButtonElement | null) => void {
    return useCallback(
      (element: LockedHTMLButtonElement | null): void => {
        if (typeof reference === "function") {
          reference(element);
        } else if (reference) {
          Reflect.set(reference, "current", element);
        }
      },
      [reference],
    );
  },
  useBulkBarCallbacks = function useBulkBarCallbacks(
    properties: TableBulkBarProperties,
  ): BulkBarCallbacks {
    return {
      barReferenceCallback: useBarReferenceCallback(properties.barRef),
      ownershipButtonReferenceCallback: useButtonReferenceCallback(
        properties.ownershipButtonRef,
      ),
      tagsButtonReferenceCallback: useButtonReferenceCallback(
        properties.tagsButtonRef,
      ),
    };
  },
  useBulkKeyDownHandler = function useBulkKeyDownHandler(
    properties: TableBulkBarProperties,
  ): (event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => void {
    return (event): void => {
      handleBulkBarKeyDown(event, {
        barRef: properties.barRef,
        onLeaveBackward: properties.onLeaveBackward,
        onLeaveForward: properties.onLeaveForward,
      });
    };
  },
  useTableBulkBarModel = function useTableBulkBarModel(
    properties: TableBulkBarProperties,
  ): TableBulkBarModel {
    const deleteState = useBulkBarDeleteState(properties),
      moveModel = useBulkBarMoveModel(properties, deleteState.busy),
      callbacks = useBulkBarCallbacks(properties),
      handleKeyDown = useBulkKeyDownHandler(properties);
    return { callbacks, deleteState, handleKeyDown, moveModel, properties };
  },
  tableBulkBarHooksModule = {
    useTableBulkBarModel,
  };

export default tableBulkBarHooksModule;
