import {
  type DragEvent as ReactDragEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import sidebarModelModule, {
  type CursorItemStop,
  type CursorStop,
  type RowScope,
  type RowTarget,
  type SidebarDropTarget,
  type SidebarItem,
} from "./sidebar-model";
import { useLocation, useNavigate } from "react-router-dom";
import COLLECTION_DRAFT_DISCARDED from "./draft-messages";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import editableElementModule from "./editable-element";
import reorderIdsModule from "./reorder-ids";
import routesModule from "./routes";
import sidebarKeysModule from "./sidebar-keys";
import useSidebarPin from "./use-sidebar-pin";

interface UseSidebarControllerOptions {
  beginPendingCollection: () => void;
  collections: DomainTypes.Collection[];
  createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
  discardPendingCollection: () => boolean;
  pageFocusRef?: RefObject<HTMLElement | null>;
  pendingCollection: { name: string } | undefined;
  reorderCollections: (ids: number[]) => Promise<unknown>;
  reorderShowcases: (ids: number[]) => Promise<unknown>;
  showcases: DomainTypes.Showcase[];
  toastHost: RefObject<UiTypes.ToastHandle | null> | undefined;
}

// The rail's behaviour: the keyboard cursor, the drag-to-reorder state and the
// Two order requests. The component below only paints groups and rows from
// What this returns.
const { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  {
    REORDER_FAILURE_MESSAGE,
    activeStopIndex,
    cursorStopsFor,
    isReorderableItem,
    rowTarget,
    sameRow,
    sidebarGroups,
    stopIndexForRow,
  } = sidebarModelModule,
  { dropPlacementAt, droppedOrder, steppedOrder } = reorderIdsModule,
  { shiftArrowDirection, shouldIgnoreSidebarKey, sidebarKeyCommand } =
    sidebarKeysModule,
  { ownsPrintableShortcut } = editableElementModule,
  takeReturnFocus = function takeReturnFocus(
    isRestoreFocus: boolean,
    returnFocusReference: { current: HTMLElement | undefined },
  ): HTMLElement | undefined {
    let returnFocus;
    if (isRestoreFocus) {
      returnFocus = returnFocusReference.current;
    } else {
      returnFocus = undefined;
    }
    returnFocusReference.current = undefined;
    return returnFocus;
  },
  doesRestoreReturnFocus = function doesRestoreReturnFocus(
    returnFocus: HTMLElement,
  ): boolean {
    if (returnFocus.isConnected) {
      returnFocus.focus({ preventScroll: true });
      if (document.activeElement === returnFocus) {
        return true;
      }
    }
    return false;
  },
  focusPageFallback = function focusPageFallback(
    pageFocusReference: { current: HTMLElement | null } | undefined,
  ): void {
    if (pageFocusReference?.current) {
      pageFocusReference.current.focus({ preventScroll: true });
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },
  isPageFocus = function isPageFocus(
    active: Element | null,
    nav: HTMLElement | null,
  ): active is HTMLElement {
    return (
      active instanceof HTMLElement &&
      active !== document.body &&
      !nav?.contains(active)
    );
  },
  itemStopFrom = function itemStopFrom(
    stop: CursorStop | undefined,
  ): CursorItemStop | undefined {
    if (stop?.kind === "item") {
      return stop;
    }
    return;
  },
  stopFromCursorIndex = function stopFromCursorIndex(
    cursorStops: CursorStop[],
    cursorIndex: number,
  ): CursorItemStop | undefined {
    return itemStopFrom(cursorStops.at(cursorIndex));
  },
  activeSidebarStopIndex = function activeSidebarStopIndex(
    active: Element,
  ): number | undefined {
    const link = active
      .closest(".sidebar-row")
      ?.querySelector<HTMLElement>(".sidebar-link");
    if (!link) {
      return;
    }
    {
      const index = Number(link.dataset.sidebarIndex);
      if (!Number.isInteger(index)) {
        return;
      }
      return index;
    }
  },
  stopFromActiveElement = function stopFromActiveElement(
    cursorStops: CursorStop[],
    navReference: { current: HTMLElement | null },
  ): CursorItemStop | undefined {
    const active = document.activeElement;
    if (
      !(active instanceof Element) ||
      !navReference.current?.contains(active)
    ) {
      return;
    }
    {
      const index = activeSidebarStopIndex(active);
      if (index == undefined) {
        return;
      }
      return itemStopFrom(cursorStops[index]);
    }
  },
  cursorStepFor = function cursorStepFor(
    command: "next" | "previous" | "first" | "last",
  ): number {
    if (command === "next") {
      return 1;
    }
    return -1;
  },
  steppedCursorIndex = function steppedCursorIndex(
    current: number | undefined,
    step: number,
    count: number,
  ): number {
    if (current == undefined) {
      return 0;
    }
    return (current + step + count) % count;
  },
  handleOpenKey = function handleOpenKey(
    event: KeyboardEvent,
    openCursor: () => void,
  ): void {
    if (ownsPrintableShortcut(document.activeElement ?? undefined)) {
      return;
    }
    event.preventDefault();
    openCursor();
  },
  handleRemainingCursorKey = function handleRemainingCursorKey({
    activateCursorStop,
    command,
    event,
    stepCursor,
  }: {
    activateCursorStop: () => void;
    command: Exclude<ReturnType<typeof sidebarKeyCommand>, "open">;
    event: KeyboardEvent;
    stepCursor: (command: "next" | "previous" | "first" | "last") => void;
  }): void {
    if (command === "none") {
      return;
    }
    event.preventDefault();
    if (command === "activate") {
      activateCursorStop();
      return;
    }
    stepCursor(command);
  },
  doesHandleSidebarArrow = function doesHandleSidebarArrow({
    event,
    handleJump,
    inSidebar,
  }: {
    event: KeyboardEvent;
    handleJump: (direction: number) => boolean;
    inSidebar: boolean;
  }): boolean {
    const jump = shiftArrowDirection(event);
    if (jump == undefined || !inSidebar) {
      return false;
    }
    if (handleJump(jump)) {
      event.preventDefault();
    }
    return true;
  },
  useSidebarCursorEffects = function useSidebarCursorEffects({
    cursorIndex,
    cursorStops,
    linksRef,
    setCursorIndex,
  }: {
    cursorIndex: number | undefined;
    cursorStops: CursorStop[];
    linksRef: { current: (HTMLElement | null)[] };
    setCursorIndex: (value: number | undefined) => void;
  }) {
    useEffect(() => {
      linksRef.current.length = cursorStops.length;
    }, [cursorStops.length, linksRef]);
    // Move DOM focus with the cursor so Tab/Escape and screen readers track it.
    // `preventScroll` matches every other focus call in the rail: without it
    // Each arrow press can scroll the navigating list, visibly shifting every
    // Row's text.
    useEffect(() => {
      if (cursorIndex == undefined) {
        return;
      }

      linksRef.current[cursorIndex]?.focus({ preventScroll: true });
    }, [cursorIndex, cursorStops.length, linksRef]);
    // The stops rebuild when the order reconciles. Clamp a cursor left past the
    // End so it never points at a stop that no longer exists.
    if (cursorIndex != undefined && cursorIndex >= cursorStops.length) {
      setCursorIndex(cursorStops.length - 1);
    }
  },
  useLandPendingMoveFocus = function useLandPendingMoveFocus({
    collections,
    focusRowAfterMove,
    pendingMoveFocusRef,
    showcases,
  }: {
    collections: DomainTypes.Collection[];
    focusRowAfterMove: (
      scope: RowScope,
      rowId: number | string | undefined,
    ) => void;
    pendingMoveFocusRef: { current: RowTarget | undefined };
    showcases: DomainTypes.Showcase[];
  }) {
    const landPendingMoveFocus = useEffectEvent(() => {
      if (pendingMoveFocusRef.current == undefined) {
        return;
      }

      const moved = pendingMoveFocusRef.current;
      pendingMoveFocusRef.current = undefined;
      focusRowAfterMove(moved.scope, moved.id);
    });

    // After a move lands, focus follows the moved row's link in its new place.
    // The effect runs when the provider's order reconciles; a failure clears
    // The parked row and reports instead.
    useEffect(() => {
      landPendingMoveFocus();
    }, [collections, showcases]);
  },
  useSidebarKeyDown = function useSidebarKeyDown({
    handleCursorKey,
    handleEscape,
    handleJump,
    navRef,
  }: {
    handleCursorKey: (event: KeyboardEvent, isInSidebar: boolean) => void;
    handleEscape: (event: KeyboardEvent, isInSidebar: boolean) => void;
    handleJump: (direction: number) => boolean;
    navRef: { current: HTMLElement | null };
  }) {
    const handleSidebarKeyDown = useEffectEvent((event: KeyboardEvent) => {
      if (shouldIgnoreSidebarKey(event)) {
        return;
      }

      const { target } = event,
        inSidebar =
          target instanceof Node && Boolean(navRef.current?.contains(target));

      if (event.key === "Escape") {
        handleEscape(event, inSidebar);
        return;
      }

      if (doesHandleSidebarArrow({ event, handleJump, inSidebar })) {
        return;
      }

      handleCursorKey(event, inSidebar);
    });

    useEffect(() => {
      addEventListener("keydown", handleSidebarKeyDown);
      return () => removeEventListener("keydown", handleSidebarKeyDown);
    }, []);
  },
  useDiscardPendingOnRoute = function useDiscardPendingOnRoute({
    discardPendingFor,
    pathname,
  }: {
    discardPendingFor: (nextPath: string) => void;
    pathname: string;
  }) {
    const discardPendingOnRoute = useEffectEvent((nextPath: string) => {
      discardPendingFor(nextPath);
    });

    // Any route change away from a draft (browser back, typed URL, Cancel's
    // Own navigation already cleared it) drops the pending row and announces
    // It. The effect only watches the pathname so staging a draft and
    // Navigating to it in one click never discards itself mid-flight.
    useEffect(() => {
      discardPendingOnRoute(pathname);
    }, [pathname]);
  },
  useSidebarController = function useSidebarController({
    beginPendingCollection,
    collections,
    createShowcase,
    discardPendingCollection,
    pageFocusRef,
    pendingCollection,
    reorderCollections,
    reorderShowcases,
    showcases,
    toastHost,
  }: UseSidebarControllerOptions) {
    const { pathname } = useLocation(),
      navigate = useNavigate(),
      { pinned, togglePinned } = useSidebarPin(),
      // The keyboard cursor, distinct from DOM focus. Null means the rail is not
      // Being navigated by keyboard.
      [cursorIndex, setCursorIndex] = useState<number | undefined>(),
      // Drag-and-drop state for reordering rows. One row drags at a time; the
      // Scope says which provider owns the order.
      [draggedRow, setDraggedRow] = useState<RowTarget | undefined>(),
      [dropTarget, setDropTarget] = useState<SidebarDropTarget | undefined>(),
      isDragActive = draggedRow != undefined,
      // One reorder request at a time: a second request built from the same list
      // Would overwrite the first with a stale order when both land.
      reorderInFlightReference = useRef(false),
      navReference = useRef<HTMLElement | null>(null),
      linksReference = useRef<(HTMLElement | null)[]>([]),
      // The control that held focus when "b" opened the rail. Escape hands focus
      // Back to it so opening the menu never loses the page's place, whether that
      // Was a table row, the selection bar, or another control.
      returnFocusReference = useRef<HTMLElement | undefined>(undefined),
      // After a keyboard move or jump the provider reconciles the order, which
      // Rebuilds the stops. Park the moved row so the next render can land the
      // Cursor on that row's link in its new place.
      pendingMoveFocusReference = useRef<RowTarget | undefined>(undefined),
      groups = sidebarGroups({ collections, pendingCollection, showcases }),
      cursorStops: CursorStop[] = cursorStopsFor(groups),
      stopIndexByKey = new Map(
        cursorStops.map((stop, index) => [stop.key, index]),
      ),
      // The pin is the first stop, in the head above every group.
      pinIndex = 0,
      draftCollectionPath = CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      openCreatedShowcase = function openCreatedShowcase(
        created: Awaited<ReturnType<typeof createShowcase>>,
      ): void {
        const createdId = created.id as number | undefined;

        if (createdId != undefined) {
          void navigate(SHOWCASE_ROUTES.showcase(createdId));
        }
      };

    useSidebarCursorEffects({
      cursorIndex,
      cursorStops,
      linksRef: linksReference,
      setCursorIndex,
    });

    {
      const toast = function toast(message: string, tone: "danger" | "info") {
          toastHost?.current?.show(message, tone);
        },
        handleNewShowcase = async function handleNewShowcase() {
          // A showcase is a live document: create the row, then open its one
          // Editable view. There is no draft route to save.
          try {
            openCreatedShowcase(await createShowcase());
          } catch (error) {
            toast(
              (Error.isError(error) && error.message) ||
                "Could not create the showcase.",
              "danger",
            );
          }
        },
        handleNewCollection = function handleNewCollection() {
          // Deferred creation, mirroring showcases: stage a draft row and open its
          // Edit canvas. Nothing POSTs until Save; Cancel or leaving the route
          // Discards the draft.
          beginPendingCollection();
          void navigate(draftCollectionPath, { state: { justCreated: true } });
        },
        runNewAction = function runNewAction(
          actionKind: SidebarItem["actionKind"],
        ) {
          if (actionKind === "new-collection") {
            handleNewCollection();
            return;
          }

          void handleNewShowcase();
        },
        // Leaving the rail hands focus back to the control that opened it when
        // There is one still on the page (a table row, the selection bar, a button),
        // So the page keeps its place. Otherwise focus falls to the shell's inert
        // Focus anchor at the top of <main>, which keeps Tab inside the page rather
        // Than on <body>.
        leaveCursor = function leaveCursor({
          restoreFocus = false,
        }: { restoreFocus?: boolean } = {}): void {
          setCursorIndex(undefined);
          const returnFocus = takeReturnFocus(
            restoreFocus,
            returnFocusReference,
          );
          if (returnFocus && doesRestoreReturnFocus(returnFocus)) {
            return;
          }
          focusPageFallback(pageFocusRef);
        },
        handleActionClick = function handleActionClick(item: SidebarItem) {
          runNewAction(item.actionKind);
          leaveCursor();
        },
        // Leaving a collection draft route drops its staged row. Showcases have no
        // Draft route any more: a new one is a real server row from the start.
        discardPendingFor = function discardPendingFor(nextPath: string) {
          if (nextPath !== draftCollectionPath && discardPendingCollection()) {
            toast(COLLECTION_DRAFT_DISCARDED, "info");
          }
        },
        openCursor = function openCursor() {
          const active = document.activeElement;
          if (isPageFocus(active, navReference.current)) {
            returnFocusReference.current = active;
          } else {
            returnFocusReference.current = undefined;
          }

          navReference.current?.focus({ preventScroll: true });

          if (cursorIndex != undefined) {
            return;
          }

          setCursorIndex(activeStopIndex(cursorStops, pathname));
        },
        activateItemStop = function activateItemStop(
          item: SidebarItem | undefined,
        ) {
          if (item?.type === "action") {
            runNewAction(item.actionKind);
            return;
          }

          if (!item || !item.to) {
            return;
          }

          discardPendingFor(item.to);
          void navigate(item.to);
        },
        // Land focus on a row's link by its own id, in whichever place it now sits.
        // In cursor mode the cursor index moves; in native Tab mode focus is handed
        // Directly without claiming the cursor.
        focusRowAfterMove = function focusRowAfterMove(
          scope: RowScope,
          rowId: number | string | undefined,
        ): void {
          const nextIndex = stopIndexForRow(cursorStops, scope, rowId);

          if (nextIndex < 0) {
            return;
          }

          if (cursorIndex == undefined) {
            linksReference.current[nextIndex]?.focus({ preventScroll: true });
            return;
          }

          if (nextIndex !== cursorIndex) {
            setCursorIndex(nextIndex);
          }
        },
        // One message and one focus hand-back per failed request, whichever surface
        // Started it. The provider never applied the order, so the row is still
        // Where the collector left it. A request can take a while to fail: if focus
        // Has since moved to the page (a table control, say), the rail leaves it
        // There and only reports.
        reportReorderFailure = function reportReorderFailure(
          scope: RowScope,
          rowId: number | string | undefined,
        ): void {
          pendingMoveFocusReference.current = undefined;
          toast(REORDER_FAILURE_MESSAGE, "danger");

          const active = document.activeElement,
            isFocusIsSettled = isPageFocus(active, navReference.current);

          if (!isFocusIsSettled) {
            focusRowAfterMove(scope, rowId);
          }
        },
        clearDrag = function clearDrag() {
          setDraggedRow(undefined);
          setDropTarget(undefined);
        },
        startDrag = function startDrag(
          scope: RowScope,
          id: number | string,
          event: ReactDragEvent<HTMLElement>,
        ): void {
          event.stopPropagation();
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", String(id));
          setDraggedRow({ id, scope });
          setDropTarget({ id, placement: "before", scope });
        },
        updateDropTarget = function updateDropTarget(
          scope: RowScope,
          id: number | string,
          event: ReactDragEvent<HTMLElement>,
        ): void {
          // Any row in the dragged row's own group takes the hover; another group's
          // Rows leave the drop to the browser.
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
        // Moving the pointer out of a row clears only that row's marker; the
        // Placeholder under the pointer must not unmount mid-drag.
        leaveDropTarget = function leaveDropTarget(
          scope: RowScope,
          id: number | string,
        ): void {
          setDropTarget((current) => {
            if (sameRow(current, scope, id)) {
              return;
            }
            return current;
          });
        },
        // One request at a time: a second order built from the same list would
        // Otherwise overwrite the first in flight. Answers true when the server
        // Took the order, false when it refused it, and undefined when the request was
        // Skipped — a skipped request has nothing to report.
        requestReorder = async function requestReorder(
          ids: number[],
          reorder: (ids: number[]) => Promise<unknown>,
        ): Promise<boolean | undefined> {
          if (reorderInFlightReference.current) {
            return;
          }

          reorderInFlightReference.current = true;
          let isLanded: boolean;

          try {
            await reorder(ids);
            isLanded = true;
          } catch {
            isLanded = false;
          }
          reorderInFlightReference.current = false;
          return isLanded;
        },
        listFor = function listFor(scope: RowScope): { id: number }[] {
          if (scope === "showcase") {
            return showcases;
          }
          return collections;
        },
        reorderFor = function reorderFor(
          scope: RowScope,
        ): (ids: number[]) => Promise<unknown> {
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
          movedId: number | string;
          order: number[];
          scope: RowScope;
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
          id: number;
          order: number[];
          scope: RowScope;
        }): Promise<void> {
          const landed = await requestReorder(order, reorderFor(scope));

          // A failed request leaves the order unchanged, so no rebuild will consume
          // The parked focus; report it and drop the parked row before a later
          // Update steals focus.
          if (landed === true) {
            return;
          }

          pendingMoveFocusReference.current = undefined;

          if (landed === false) {
            reportReorderFailure(scope, id);
          }
        },
        // Commit a drop by handing the new id order to the provider. The sidebar
        // Never reorders its own copy; the provider applies the server's order, so a
        // Failed request leaves the visible order untouched.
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
        // One step (or, with `jump`, straight to an edge) for the row's Move buttons
        // And the Shift+↑/↓ accelerator. The rail never reorders its own copy: it
        // Hands the provider the new id order and lets the server's order land.
        moveRow = async function moveRow(
          item: SidebarItem,
          direction: number,
          { jump = false }: { jump?: boolean } = {},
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

          pendingMoveFocusReference.current = rowTarget(item);
          await runMoveOrder({ id, order, scope });
        },
        // The Shift+↑/↓ row comes from the keyboard cursor, or from a row that
        // Native Tab focused (including its move buttons) when no cursor is open.
        // The Move buttons' own enabled state: the first row cannot move up and the
        // Last cannot move down.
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
        },
        keyboardReorderStop = function keyboardReorderStop():
          | CursorItemStop
          | undefined {
          if (cursorIndex != undefined) {
            return stopFromCursorIndex(cursorStops, cursorIndex);
          }
          return stopFromActiveElement(cursorStops, navReference);
        },
        handleEscape = function handleEscape(
          event: KeyboardEvent,
          isInSidebar: boolean,
        ): void {
          // Escape ends a drag even when the pointer started it and focus never
          // Entered the rail. When a keyboard cursor is also open, the same press
          // Closes it and hands focus back to the opener.
          if (isDragActive) {
            event.preventDefault();
            clearDrag();

            if (!isInSidebar || cursorIndex == undefined) {
              return;
            }
          }

          if (!isInSidebar) {
            return;
          }

          event.preventDefault();
          leaveCursor({ restoreFocus: true });
        },
        doesHandleJump = function doesHandleJump(direction: number): boolean {
          // Shift+↑/↓ jumps the focused row to the top or bottom of its group,
          // Beside the 24px Move up/down buttons that step one place at a time.
          // Rows that cannot reorder keep the browser's own shifted-key behavior.
          const stop = keyboardReorderStop();

          if (!stop || !isReorderableItem(stop.item)) {
            return false;
          }

          void moveRow(stop.item, direction, { jump: true });
          return true;
        },
        stepCursor = function stepCursor(
          command: "next" | "previous" | "first" | "last",
        ): void {
          if (command === "first") {
            setCursorIndex(0);
            return;
          }

          if (command === "last") {
            setCursorIndex(cursorStops.length - 1);
            return;
          }

          const count = cursorStops.length;

          setCursorIndex((current) =>
            steppedCursorIndex(current, cursorStepFor(command), count),
          );
        },
        activateCursorStop = function activateCursorStop(): void {
          if (cursorIndex == undefined) {
            return;
          }

          const stop = cursorStops.at(cursorIndex);

          if (stop?.kind === "pin") {
            togglePinned();
            return;
          }

          activateItemStop(stop?.item);
        },
        handleCursorKey = function handleCursorKey(
          event: KeyboardEvent,
          isInSidebar: boolean,
        ): void {
          const command = sidebarKeyCommand(event, {
            cursorOpen: cursorIndex != undefined,
            inSidebar: isInSidebar,
          });

          if (command === "open") {
            // Text-entry controls keep the letter for typing.
            handleOpenKey(event, openCursor);
            return;
          }

          handleRemainingCursorKey({
            activateCursorStop,
            command,
            event,
            stepCursor,
          });
        },
        handleLinkClick = function handleLinkClick(to: string) {
          // A click means "I'm leaving the rail". The browser focuses a clicked
          // Link, so without this the collapsed rail would keep keyboard focus and
          // Claim the arrow keys. Hand focus to the page. Leaving a draft route
          // Discards a not-yet-saved row so it never lingers, and the discard says
          // So rather than vanishing wordlessly.
          discardPendingFor(to);
          leaveCursor();
        };

      // After a move lands, focus follows the moved row's link in its new place.
      // The effect runs when the provider's order reconciles; a failure clears
      // The parked row and reports instead.
      useLandPendingMoveFocus({
        collections,
        focusRowAfterMove,
        pendingMoveFocusRef: pendingMoveFocusReference,
        showcases,
      });

      useSidebarKeyDown({
        handleCursorKey,
        handleEscape,
        handleJump: doesHandleJump,
        navRef: navReference,
      });

      // Any route change away from a draft (browser back, typed URL, Cancel's
      // Own navigation already cleared it) drops the pending row and announces
      // It. The effect only watches the pathname so staging a draft and
      // Navigating to it in one click never discards itself mid-flight.
      useDiscardPendingOnRoute({
        discardPendingFor,
        pathname,
      });

      // A click outside the rail ends a drag that is still in flight (for example
      // After the gesture was cancelled by the browser, or after a pointer left
      // And clicked back on the page). A drop or Escape clear it too; hovering out
      // Never does.
      useEffect(() => {
        if (!isDragActive) {
          return;
        }

        const handlePointerDown = function handlePointerDown(
          event: PointerEvent,
        ) {
          if (
            event.target instanceof Node &&
            navReference.current?.contains(event.target)
          ) {
            return;
          }

          clearDrag();
        };

        document.addEventListener("pointerdown", handlePointerDown, {
          capture: true,
        });
        return () =>
          document.removeEventListener("pointerdown", handlePointerDown, true);
      }, [isDragActive]);

      return {
        clearDrag,
        cursorIndex,
        dragActive: isDragActive,
        draggedRow,
        dropRow,
        dropTarget,
        groups,
        handleActionClick,
        handleLinkClick,
        leaveDropTarget,
        linksRef: linksReference,
        moveBounds,
        moveRow,
        navRef: navReference,
        pinIndex,
        pinned,
        setCursorIndex,
        startDrag,
        stopIndexByKey,
        togglePinned,
        updateDropTarget,
      };
    }
  };

export default useSidebarController;
