"use no memo";

import sidebarModelModule, {
  type RowScope,
  type RowTarget,
  type SidebarDropTarget,
  type SidebarItem,
} from "./sidebar-model";
import { useRef, useState } from "react";
import reorderIdsModule from "./reorder-ids";
import sidebarFocusModule from "./sidebar-focus";

const { isPageFocus } = sidebarFocusModule,
  { REORDER_FAILURE_MESSAGE, rowTarget, sameRow } = sidebarModelModule,
  { dropPlacementAt, droppedOrder, steppedOrder } = reorderIdsModule,
  // One message and one focus hand-back per failed request.
  reportReorderFailure = function reportReorderFailure(
    context: Readonly<SidebarReorderContext>,
    scope: RowScope,
    rowId: number | string | undefined,
  ): void {
    Reflect.set(context.pendingMoveFocusRef, "current", undefined);
    context.toast(REORDER_FAILURE_MESSAGE, "danger");
    const active = document.activeElement,
      isFocusIsSettled = isPageFocus(active, context.navRef.current);
    if (!isFocusIsSettled) {
      context.focusRowAfterMove(scope, rowId);
    }
  },
  clearDrag = function clearDrag(
    context: Readonly<SidebarReorderContext>,
  ): void {
    context.setDraggedRow(undefined);
    context.setDropTarget(undefined);
  },
  startDrag = function startDrag(
    context: Readonly<SidebarReorderContext>,
    target: RowTarget,
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): void {
    event.stopPropagation();
    Reflect.set(event.dataTransfer, "effectAllowed", "move");
    event.dataTransfer.setData("text/plain", String(target.id));
    context.setDraggedRow(target);
    context.setDropTarget({
      id: target.id,
      placement: "before",
      scope: target.scope,
    });
  },
  // Only rows in the dragged row's own group take the hover.
  updateDropTarget = function updateDropTarget(
    context: Readonly<SidebarReorderContext>,
    target: RowTarget,
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): void {
    if (context.draggedRow?.scope !== target.scope) {
      return;
    }
    event.preventDefault();
    const placement = dropPlacementAt(event, event.currentTarget);
    context.setDropTarget((current) => {
      if (
        sameRow(current, target.scope, target.id) &&
        current?.placement === placement
      ) {
        return current;
      }
      return { id: target.id, placement, scope: target.scope };
    });
  },
  // Clear only this row's marker; keep the placeholder under the pointer.
  leaveDropTarget = function leaveDropTarget(
    context: Readonly<SidebarReorderContext>,
    scope: RowScope,
    id: number | string,
  ): void {
    context.setDropTarget((current) => {
      let nextTarget = current;
      if (sameRow(current, scope, id)) {
        nextTarget = undefined;
      }
      return nextTarget;
    });
  },
  // One request at a time; true when landed, false on refusal, undefined
  // When skipped because another request is in flight.
  requestReorder = async function requestReorder(
    context: Readonly<SidebarReorderContext>,
    ids: readonly number[],
    reorder: (ids: readonly number[]) => Promise<unknown>,
  ): Promise<boolean | undefined> {
    if (context.reorderInFlightReference.current) {
      return undefined;
    }
    Reflect.set(context.reorderInFlightReference, "current", true);
    let isLanded = true;
    try {
      await reorder(ids);
    } catch {
      isLanded = false;
    }
    Reflect.set(context.reorderInFlightReference, "current", false);
    return isLanded;
  },
  listFor = function listFor(
    context: Readonly<SidebarReorderContext>,
    scope: RowScope,
  ): readonly SidebarOrderedList[] {
    if (scope === "showcase") {
      return context.showcases;
    }
    return context.collections;
  },
  reorderFor = function reorderFor(
    context: Readonly<SidebarReorderContext>,
    scope: RowScope,
  ): (ids: readonly number[]) => Promise<unknown> {
    if (scope === "showcase") {
      return context.reorderShowcases;
    }
    return context.reorderCollections;
  },
  runDropOrder = async function runDropOrder(
    context: Readonly<SidebarReorderContext>,
    input: SidebarDropOrderInput,
  ): Promise<void> {
    const landed = await requestReorder(
      context,
      input.order,
      reorderFor(context, input.scope),
    );
    if (landed === false) {
      reportReorderFailure(context, input.scope, input.movedId);
    }
  },
  // A failed request leaves the order unchanged; drop the parked focus.
  runMoveOrder = async function runMoveOrder(
    context: Readonly<SidebarReorderContext>,
    input: SidebarMoveOrderInput,
  ): Promise<void> {
    const landed = await requestReorder(
      context,
      input.order,
      reorderFor(context, input.scope),
    );
    if (landed === true) {
      return;
    }
    Reflect.set(context.pendingMoveFocusRef, "current", undefined);
    if (landed === false) {
      reportReorderFailure(context, input.scope, input.id);
    }
  },
  // Commit a drop by handing the new id order to the provider.
  dropRow = async function dropRow(
    context: Readonly<SidebarReorderContext>,
    input: SidebarDropRowInput,
  ): Promise<void> {
    if (!context.draggedRow || context.draggedRow.scope !== input.scope) {
      clearDrag(context);
      return;
    }
    const movedId = context.draggedRow.id,
      order = droppedOrder(listFor(context, input.scope), {
        draggedId: Number(movedId),
        placement: input.placement,
        targetId: Number(input.id),
      });
    clearDrag(context);
    if (!order) {
      return;
    }
    await runDropOrder(context, { movedId, order, scope: input.scope });
  },
  // One step (or, with `jump`, straight to an edge) for Move and Shift+↑/↓.
  moveRow = async function moveRow(
    context: Readonly<SidebarReorderContext>,
    input: SidebarRowMoveInput,
  ): Promise<void> {
    if (context.reorderInFlightReference.current) {
      return;
    }
    const target = rowTarget(input.item),
      id = Number(target.id),
      order = steppedOrder(listFor(context, target.scope), id, {
        direction: input.direction,
        jump: input.jump,
      });
    if (!order) {
      return;
    }
    Reflect.set(context.pendingMoveFocusRef, "current", target);
    await runMoveOrder(context, { id, order, scope: target.scope });
  },
  // The Move buttons' enabled state for the row's place in its group.
  moveBounds = function moveBounds(
    context: Readonly<SidebarReorderContext>,
    item: SidebarItem,
  ): { readonly canMoveDown: boolean; readonly canMoveUp: boolean } {
    const { scope, id } = rowTarget(item),
      list = listFor(context, scope),
      index = list.findIndex((entry) => entry.id === Number(id));
    return {
      canMoveDown: index !== -1 && index < list.length - 1,
      canMoveUp: index > 0,
    };
  },
  useSidebarDragState = function useSidebarDragState(
    context: Readonly<SidebarReorderContext>,
    isDragActive: boolean,
  ): Pick<
    SidebarReorderResult,
    "clearDrag" | "dragActive" | "draggedRow" | "dropTarget"
  > {
    return {
      clearDrag: (): void => {
        clearDrag(context);
      },
      dragActive: isDragActive,
      draggedRow: context.draggedRow,
      dropTarget: context.dropTarget,
    };
  },
  useSidebarDragActions = function useSidebarDragActions(
    context: Readonly<SidebarReorderContext>,
  ): Pick<
    SidebarReorderResult,
    "leaveDropTarget" | "startDrag" | "updateDropTarget"
  > {
    return {
      leaveDropTarget: (scope, id): void => {
        leaveDropTarget(context, scope, id);
      },
      startDrag: (scope, id, event): void => {
        startDrag(context, { id, scope }, event);
      },
      updateDropTarget: (scope, id, event): void => {
        updateDropTarget(context, { id, scope }, event);
      },
    };
  },
  useSidebarMoveResult = function useSidebarMoveResult(
    context: Readonly<SidebarReorderContext>,
  ): Pick<SidebarReorderResult, "dropRow" | "moveBounds" | "moveRow"> {
    return {
      dropRow: async (scope, id, placement): Promise<void> => {
        await dropRow(context, { id, placement, scope });
      },
      moveBounds: (item): { canMoveDown: boolean; canMoveUp: boolean } =>
        moveBounds(context, item),
      moveRow: async (
        item,
        direction,
        { jump = false } = {},
      ): Promise<void> => {
        await moveRow(context, { direction, item, jump });
      },
    };
  },
  useSidebarReorderResult = function useSidebarReorderResult(
    context: Readonly<SidebarReorderContext>,
    isDragActive: boolean,
  ): SidebarReorderResult {
    const dragState = useSidebarDragState(context, isDragActive),
      dragActions = useSidebarDragActions(context),
      moveResult = useSidebarMoveResult(context);
    return { ...dragState, ...dragActions, ...moveResult };
  },
  // Drag-to-reorder state and the reorder requests. One row drags at a time;
  // The scope says which provider owns the order.
  useSidebarReorder = function useSidebarReorder(
    options: Readonly<UseSidebarReorderOptions>,
  ): SidebarReorderResult {
    const [draggedRow, setDraggedRow] = useState<RowTarget | undefined>(),
      [dropTarget, setDropTarget] = useState<SidebarDropTarget | undefined>(),
      reorderInFlightReference = useRef(false),
      isDragActive = draggedRow !== undefined,
      context: SidebarReorderContext = {
        ...options,
        draggedRow,
        dropTarget,
        reorderInFlightReference,
        setDraggedRow,
        setDropTarget,
      },
      result = useSidebarReorderResult(context, isDragActive);
    return { ...result };
  };
export default useSidebarReorder;
