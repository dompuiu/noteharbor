import sidebarModelModule, {
  type RowScope,
  type RowTarget,
  type SidebarDropTarget,
  type SidebarItem,
} from "./sidebar-model";
import { useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import reorderIdsModule from "./reorder-ids";
import sidebarFocusModule from "./sidebar-focus";

const { isPageFocus } = sidebarFocusModule,
  { REORDER_FAILURE_MESSAGE, rowTarget, sameRow } = sidebarModelModule,
  { dropPlacementAt, droppedOrder, steppedOrder } = reorderIdsModule,
  // Drag-to-reorder state and the reorder requests. One row drags at a time;
  // The scope says which provider owns the order.
  useSidebarReorder = function useSidebarReorder({
    collections,
    focusRowAfterMove,
    navRef,
    pendingMoveFocusRef,
    reorderCollections,
    reorderShowcases,
    showcases,
    toast,
  }: {
    readonly collections: readonly DomainTypes.Collection[];
    readonly focusRowAfterMove: (
      scope: RowScope,
      rowId: number | string | undefined,
    ) => void;
    readonly navRef: { readonly current: LockedHTMLElement | null };
    readonly pendingMoveFocusRef: { readonly current: RowTarget | undefined };
    readonly reorderCollections: (ids: readonly number[]) => Promise<unknown>;
    readonly reorderShowcases: (ids: readonly number[]) => Promise<unknown>;
    readonly showcases: readonly DomainTypes.Showcase[];
    readonly toast: (message: string, tone: "danger" | "info") => void;
  }): {
    clearDrag: () => void;
    dragActive: boolean;
    draggedRow: RowTarget | undefined;
    dropRow: (
      scope: RowScope,
      id: number | string,
      placement: "before" | "after",
    ) => Promise<void>;
    dropTarget: SidebarDropTarget | undefined;
    leaveDropTarget: (scope: RowScope, id: number | string) => void;
    moveBounds: (item: SidebarItem) => {
      canMoveDown: boolean;
      canMoveUp: boolean;
    };
    moveRow: (
      item: SidebarItem,
      direction: number,
      { jump }?: { readonly jump?: boolean },
    ) => Promise<void>;
    startDrag: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
    updateDropTarget: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
  } {
    const [draggedRow, setDraggedRow] = useState<RowTarget | undefined>(),
      [dropTarget, setDropTarget] = useState<SidebarDropTarget | undefined>(),
      reorderInFlightReference = useRef(false),
      isDragActive = draggedRow !== undefined;

    {
      // One message and one focus hand-back per failed request.
      const reportReorderFailure = function reportReorderFailure(
          scope: RowScope,
          rowId: number | string | undefined,
        ): void {
          Reflect.set(pendingMoveFocusRef, "current", undefined);
          toast(REORDER_FAILURE_MESSAGE, "danger");

          const active = document.activeElement,
            isFocusIsSettled = isPageFocus(active, navRef.current);

          if (!isFocusIsSettled) {
            focusRowAfterMove(scope, rowId);
          }
        },
        clearDrag = function clearDrag(): void {
          setDraggedRow(undefined);
          setDropTarget(undefined);
        },
        startDrag = function startDrag(
          scope: RowScope,
          id: number | string,
          event: LockedReactDragEvent<LockedHTMLElement>,
        ): void {
          event.stopPropagation();
          Reflect.set(event.dataTransfer, "effectAllowed", "move");
          event.dataTransfer.setData("text/plain", String(id));
          setDraggedRow({ id, scope });
          setDropTarget({ id, placement: "before", scope });
        },
        updateDropTarget = function updateDropTarget(
          scope: RowScope,
          id: number | string,
          event: LockedReactDragEvent<LockedHTMLElement>,
        ): void {
          // Only rows in the dragged row's own group take the hover.
          if (draggedRow?.scope !== scope) {
            return;
          }

          event.preventDefault();

          const placement = dropPlacementAt(event, event.currentTarget);

          setDropTarget((current) => {
            if (
              sameRow(current, scope, id) &&
              current?.placement === placement
            ) {
              return current;
            }
            return { id, placement, scope };
          });
        },
        // Clear only this row's marker; keep the placeholder under the pointer.
        leaveDropTarget = function leaveDropTarget(
          scope: RowScope,
          id: number | string,
        ): void {
          setDropTarget((current) => {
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
          ids: readonly number[],
          reorder: (ids: readonly number[]) => Promise<unknown>,
        ): Promise<boolean | undefined> {
          if (reorderInFlightReference.current) {
            return undefined;
          }

          reorderInFlightReference.current = true;
          let isLanded = true;

          try {
            await reorder(ids);
          } catch {
            isLanded = false;
          }
          reorderInFlightReference.current = false;
          return isLanded;
        },
        listFor = function listFor(
          scope: RowScope,
        ): readonly { readonly id: number }[] {
          if (scope === "showcase") {
            return showcases;
          }
          return collections;
        },
        reorderFor = function reorderFor(
          scope: RowScope,
        ): (ids: readonly number[]) => Promise<unknown> {
          if (scope === "showcase") {
            return reorderShowcases;
          }
          return reorderCollections;
        },
        runDropOrder = async function runDropOrder({
          movedId,
          order,
          scope,
        }: {
          readonly movedId: number | string;
          readonly order: readonly number[];
          readonly scope: RowScope;
        }): Promise<void> {
          const landed = await requestReorder(order, reorderFor(scope));

          if (landed === false) {
            reportReorderFailure(scope, movedId);
          }
        },
        runMoveOrder = async function runMoveOrder({
          id,
          order,
          scope,
        }: {
          readonly id: number;
          readonly order: readonly number[];
          readonly scope: RowScope;
        }): Promise<void> {
          const landed = await requestReorder(order, reorderFor(scope));

          // A failed request leaves the order unchanged; drop the parked focus.
          if (landed === true) {
            return;
          }

          Reflect.set(pendingMoveFocusRef, "current", undefined);

          if (landed === false) {
            reportReorderFailure(scope, id);
          }
        },
        // Commit a drop by handing the new id order to the provider.
        dropRow = async function dropRow(
          scope: RowScope,
          id: number | string,
          placement: "before" | "after",
        ): Promise<void> {
          if (!draggedRow || draggedRow.scope !== scope) {
            clearDrag();
            return;
          }

          const movedId = draggedRow.id,
            order = droppedOrder(listFor(scope), {
              draggedId: Number(movedId),
              placement,
              targetId: Number(id),
            });

          clearDrag();

          if (!order) {
            return;
          }

          await runDropOrder({ movedId, order, scope });
        },
        // One step (or, with `jump`, straight to an edge) for Move and Shift+↑/↓.
        moveRow = async function moveRow(
          item: SidebarItem,
          direction: number,
          { jump = false }: { readonly jump?: boolean } = {},
        ): Promise<void> {
          if (reorderInFlightReference.current) {
            return;
          }

          const { scope, id: rawId } = rowTarget(item),
            id = Number(rawId),
            order = steppedOrder(listFor(scope), id, { direction, jump });

          if (!order) {
            return;
          }

          Reflect.set(pendingMoveFocusRef, "current", rowTarget(item));
          await runMoveOrder({ id, order, scope });
        },
        // The Move buttons' enabled state for the row's place in its group.
        moveBounds = function moveBounds(item: SidebarItem): {
          canMoveDown: boolean;
          canMoveUp: boolean;
        } {
          const { scope, id } = rowTarget(item),
            list = listFor(scope),
            index = list.findIndex((entry) => entry.id === Number(id));

          return {
            canMoveDown: index !== -1 && index < list.length - 1,
            canMoveUp: index > 0,
          };
        };

      return {
        clearDrag,
        dragActive: isDragActive,
        draggedRow,
        dropRow,
        dropTarget,
        leaveDropTarget,
        moveBounds,
        moveRow,
        startDrag,
        updateDropTarget,
      };
    }
  };

export default useSidebarReorder;
