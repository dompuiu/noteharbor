/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/one-var, eslint/prefer-destructuring, unicorn/no-useless-undefined, typescript/prefer-readonly-parameter-types -- Sidebar controller composes navigation, keyboard cursor, pin, and drag/reorder actions in one reactive controller. */
import {
  type Accessor,
  type Setter,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
  untrack,
} from "solid-js";
import sidebarModelModule, {
  type CursorItemStop,
  type CursorStop,
  type RowScope,
  type RowTarget,
  type SidebarDropTarget,
  type SidebarGroup,
  type SidebarItem,
} from "./sidebar-model";
import sidebarReorderModule, {
  type DropPlacement,
} from "../lib/sidebar-reorder";
import { useLocation, useNavigate } from "@solidjs/router";
import type UiTypes from "../types/ui";
import collectionsModule from "../lib/collections";
import draftMessage from "../lib/draft-messages";
import editableElementModule from "../lib/editable-element";
import routesModule from "../lib/routes";
import showcasesModule from "../lib/showcases";
import sidebarCursorStopsModule from "../lib/sidebar-cursor-stops";
import sidebarFocusModule from "../lib/sidebar-focus";
import sidebarKeysModule from "../lib/sidebar-keys";
import sidebarPinModule from "../lib/sidebar-pin";
import toastModule from "./toast";

interface SidebarControllerOptions {
  readonly focusPage: () => void;
}

type CollectionsContextValue = ReturnType<
  typeof collectionsModule.useCollections
>;
type ShowcasesContextValue = ReturnType<typeof showcasesModule.useShowcases>;

interface SidebarActionContext {
  readonly collections: CollectionsContextValue;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly pathname: Accessor<string>;
  readonly showcases: ShowcasesContextValue;
  readonly toast: UiTypes.ToastHandle | undefined;
}

interface SidebarDragContext {
  readonly draggedRow: Accessor<RowTarget | undefined>;
  readonly dropTarget: Accessor<SidebarDropTarget | undefined>;
  readonly setDraggedRow: Setter<RowTarget | undefined>;
  readonly setDropTarget: Setter<SidebarDropTarget | undefined>;
}

interface SidebarReorderState {
  readonly inFlight: LockedReferenceObject<boolean>;
  readonly pendingMoveFocus: LockedReferenceObject<RowTarget | undefined>;
}

interface SidebarCursorContext {
  readonly cursorIndex: Accessor<number | undefined>;
  readonly navReference: LockedReferenceObject<LockedHTMLElement | undefined>;
  readonly returnFocus: LockedReferenceObject<LockedHTMLElement | undefined>;
  readonly setCursorIndex: Setter<number | undefined>;
  readonly stopElements: Map<string, LockedHTMLElement>;
  readonly stops: Accessor<readonly CursorStop[]>;
}

interface SidebarCursorLeaveContext {
  readonly cursor: Readonly<SidebarCursorContext>;
  readonly pageFocus: () => void;
  readonly returnFocus: LockedReferenceObject<LockedHTMLElement | undefined>;
  readonly setHoverFocused: Setter<boolean>;
}

interface SidebarDropInput {
  readonly id: number | string;
  readonly placement: DropPlacement;
  readonly scope: RowScope;
}

interface SidebarController {
  readonly clearDrag: () => void;
  readonly cursorIndex: Accessor<number | undefined>;
  readonly dragActive: Accessor<boolean>;
  readonly draggedRow: Accessor<RowTarget | undefined>;
  readonly dropRow: (
    scope: RowScope,
    id: number | string,
    placement: DropPlacement,
  ) => Promise<void>;
  readonly dropTarget: Accessor<SidebarDropTarget | undefined>;
  readonly groups: Accessor<readonly SidebarGroup[]>;
  readonly handleAction: (item: SidebarItem) => void;
  readonly handleCursorKey: (
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ) => void;
  readonly handleEscape: (
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ) => void;
  readonly handleLinkClick: (to: string) => void;
  readonly handleNavBlur: (event: LockedDOMFocusEvent) => void;
  readonly handleNavFocus: () => void;
  readonly handlePinClick: () => void;
  readonly handlePointerEnter: () => void;
  readonly handlePointerLeave: () => void;
  readonly hoverFocused: Accessor<boolean>;
  readonly hoverSuppressed: Accessor<boolean>;
  readonly isOpen: Accessor<boolean>;
  readonly leaveDropTarget: (scope: RowScope, id: number | string) => void;
  readonly moveBounds: (item: SidebarItem) => {
    readonly canMoveDown: boolean;
    readonly canMoveUp: boolean;
  };
  readonly moveRow: (
    item: SidebarItem,
    direction: number,
    options?: { readonly jump?: boolean },
  ) => Promise<void>;
  readonly pathname: Accessor<string>;
  readonly pinned: Accessor<boolean>;
  readonly registerNav: (element: LockedHTMLElement | null) => void;
  readonly registerStop: (
    key: string,
    element: LockedHTMLElement | null,
  ) => void;
  readonly startDrag: (
    scope: RowScope,
    id: number | string,
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly stopIndex: (key: string) => number;
  readonly updateDropTarget: (
    scope: RowScope,
    id: number | string,
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ) => void;
}

const { useCollections } = collectionsModule,
  { useShowcases } = showcasesModule,
  { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  { dropPlacementAt, droppedOrder, steppedOrder } = sidebarReorderModule,
  { loadSidebarPinned, saveSidebarPinned } = sidebarPinModule,
  { useToastHost } = toastModule,
  {
    REORDER_FAILURE_MESSAGE,
    activeStopIndex,
    cursorStopsFor,
    isReorderableItem,
    isSameRow,
    rowTarget,
    sidebarGroups,
    stopIndexForRow,
  } = sidebarModelModule,
  {
    activeSidebarMoveButton,
    enabledMoveButtonsForStop,
    hasActiveMoveButtonForStop,
    stopFromActiveElement,
    stopFromCursorIndex,
  } = sidebarCursorStopsModule,
  { doesRestoreReturnFocus, focusPageFallback, isPageFocus, takeReturnFocus } =
    sidebarFocusModule,
  {
    isSidebarHoverEntryKey,
    shiftArrowDirection,
    shouldIgnoreSidebarKey,
    sidebarKeyCommand,
  } = sidebarKeysModule,
  { ownsPrintableShortcut } = editableElementModule,
  showSidebarToast = function showSidebarToast(
    handle: UiTypes.ToastHandle | undefined,
    message: string,
    tone: UiTypes.ToastTone,
  ): void {
    handle?.show(message, tone);
  },
  showcaseErrorMessage = function showcaseErrorMessage(error: unknown): string {
    if (Error.isError(error) && error.message !== "") {
      return error.message;
    }
    return "Could not create the showcase.";
  },
  scopeFor = function scopeFor(
    context: SidebarActionContext,
    scope: RowScope,
  ): {
    readonly list: readonly { readonly id: number }[];
    readonly reorder: (ids: readonly number[]) => Promise<unknown>;
  } {
    if (scope === "showcase") {
      return {
        list: context.showcases.showcases,
        reorder: context.showcases.reorderShowcases,
      };
    }
    return {
      list: context.collections.collections,
      reorder: context.collections.reorderCollections,
    };
  },
  requestReorderFor = async function requestReorderFor(
    state: Readonly<SidebarReorderState>,
    order: readonly number[],
    reorder: (ids: readonly number[]) => Promise<unknown>,
  ): Promise<boolean | undefined> {
    if (state.inFlight.current) {
      return undefined;
    }
    state.inFlight.current = true;
    let isLanded = true;
    try {
      await reorder(order);
    } catch {
      isLanded = false;
    }
    state.inFlight.current = false;
    return isLanded;
  },
  stopElement = function stopElement(
    cursor: Readonly<SidebarCursorContext>,
    index: number,
  ): LockedHTMLElement | undefined {
    const stop = cursor.stops().at(index);
    if (!stop) {
      return undefined;
    }
    return cursor.stopElements.get(stop.key);
  },
  focusStop = function focusStop(
    cursor: Readonly<SidebarCursorContext>,
    index: number,
  ): void {
    stopElement(cursor, index)?.focus({ preventScroll: true });
  },
  focusRowAfterMoveFor = function focusRowAfterMoveFor(
    cursor: Readonly<SidebarCursorContext>,
    scope: RowScope,
    rowId: number | string | undefined,
  ): void {
    const nextIndex = stopIndexForRow(cursor.stops(), scope, rowId);
    if (nextIndex < 0) {
      return;
    }
    const current = cursor.cursorIndex();
    if (current === undefined) {
      focusStop(cursor, nextIndex);
      return;
    }
    if (nextIndex !== current) {
      cursor.setCursorIndex(nextIndex);
    }
  },
  reportReorderFailureFor = function reportReorderFailureFor(
    context: Readonly<SidebarActionContext>,
    state: Readonly<SidebarReorderState>,
    cursor: Readonly<SidebarCursorContext>,
    scope: RowScope,
    rowId: number | string | undefined,
  ): void {
    state.pendingMoveFocus.current = undefined;
    showSidebarToast(context.toast, REORDER_FAILURE_MESSAGE, "danger");
    if (!isPageFocus(document.activeElement, cursor.navReference.current)) {
      focusRowAfterMoveFor(cursor, scope, rowId);
    }
  },
  startNewCollection = function startNewCollection(
    context: SidebarActionContext,
  ): void {
    context.collections.beginPendingCollection();
    context.navigate(CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID), {
      state: { justCreated: true },
    });
  },
  startNewShowcase = async function startNewShowcase(
    context: SidebarActionContext,
  ): Promise<void> {
    try {
      const created = await context.showcases.createShowcase();
      context.navigate(SHOWCASE_ROUTES.showcase(created.id));
    } catch (error) {
      showSidebarToast(context.toast, showcaseErrorMessage(error), "danger");
    }
  },
  handleActionFor = function handleActionFor(
    context: SidebarActionContext,
    item: SidebarItem,
  ): void {
    if (item.actionKind === "new-collection") {
      startNewCollection(context);
      return;
    }
    void startNewShowcase(context);
  },
  discardPendingFor = function discardPendingFor(
    context: SidebarActionContext,
    nextPath: string,
  ): void {
    if (
      nextPath !== CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID) &&
      context.collections.discardPendingCollection()
    ) {
      showSidebarToast(context.toast, draftMessage, "info");
    }
  },
  clearDragFor = function clearDragFor(
    drag: Readonly<SidebarDragContext>,
  ): void {
    drag.setDraggedRow(undefined);
    drag.setDropTarget(undefined);
  },
  startDragFor = function startDragFor(
    drag: Readonly<SidebarDragContext>,
    scope: RowScope,
    id: number | string,
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ): void {
    event.stopPropagation();
    const dataTransfer = event.dataTransfer;
    if (dataTransfer) {
      Reflect.set(dataTransfer, "effectAllowed", "move");
      dataTransfer.setData("text/plain", String(id));
    }
    drag.setDraggedRow({ id, scope });
    drag.setDropTarget({ id, placement: "before", scope });
  },
  updateDropTargetFor = function updateDropTargetFor(
    drag: Readonly<SidebarDragContext>,
    scope: RowScope,
    id: number | string,
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ): void {
    if (drag.draggedRow()?.scope !== scope) {
      return;
    }
    event.preventDefault();
    const element = event.currentTarget;
    if (!(element instanceof HTMLElement)) {
      return;
    }
    const placement = dropPlacementAt(event, element);
    drag.setDropTarget((current) => {
      if (
        current?.scope === scope &&
        current.id === id &&
        current.placement === placement
      ) {
        return current;
      }
      return { id, placement, scope };
    });
  },
  leaveDropTargetFor = function leaveDropTargetFor(
    drag: Readonly<SidebarDragContext>,
    scope: RowScope,
    id: number | string,
  ): void {
    drag.setDropTarget((current) => {
      if (isSameRow(current, scope, id)) {
        return undefined;
      }
      return current;
    });
  },
  dropRowFor = async function dropRowFor(
    context: Readonly<SidebarActionContext>,
    drag: Readonly<SidebarDragContext>,
    state: Readonly<SidebarReorderState>,
    cursor: Readonly<SidebarCursorContext>,
    input: Readonly<SidebarDropInput>,
  ): Promise<void> {
    const dragged = drag.draggedRow();
    if (!dragged || dragged.scope !== input.scope) {
      clearDragFor(drag);
      return;
    }
    const movedId = dragged.id,
      { list, reorder } = scopeFor(context, input.scope),
      order = droppedOrder(list, {
        draggedId: Number(movedId),
        placement: input.placement,
        targetId: Number(input.id),
      });
    clearDragFor(drag);
    if (!order) {
      return;
    }
    const landed = await requestReorderFor(state, order, reorder);
    if (landed === false) {
      reportReorderFailureFor(context, state, cursor, input.scope, movedId);
    }
  },
  moveRowFor = async function moveRowFor(
    context: SidebarActionContext,
    state: Readonly<SidebarReorderState>,
    cursor: Readonly<SidebarCursorContext>,
    item: SidebarItem,
    direction: number,
    isJump: boolean,
  ): Promise<void> {
    if (state.inFlight.current) {
      return;
    }
    const target = rowTarget(item),
      { list, reorder } = scopeFor(context, target.scope),
      order = steppedOrder(list, target.id, { direction, jump: isJump });
    if (!order) {
      return;
    }
    state.pendingMoveFocus.current = target;
    const landed = await requestReorderFor(state, order, reorder);
    if (landed === true) {
      return;
    }
    state.pendingMoveFocus.current = undefined;
    if (landed === false) {
      reportReorderFailureFor(context, state, cursor, target.scope, target.id);
    }
  },
  boundsFor = function boundsFor(
    context: SidebarActionContext,
    item: SidebarItem,
  ): { readonly canMoveDown: boolean; readonly canMoveUp: boolean } {
    const target = rowTarget(item),
      { list } = scopeFor(context, target.scope),
      index = list.findIndex((entry) => entry.id === Number(target.id));
    return {
      canMoveDown: index !== -1 && index < list.length - 1,
      canMoveUp: index > 0,
    };
  },
  useSidebarData = function useSidebarData(): SidebarActionContext {
    const collections = useCollections(),
      showcases = useShowcases(),
      location = useLocation(),
      navigate = useNavigate(),
      pathname = (): string => location.pathname;
    return {
      collections,
      navigate,
      pathname,
      showcases,
      toast: useToastHost(),
    };
  },
  useSidebarPinState = function useSidebarPinState(): {
    readonly pinned: Accessor<boolean>;
    readonly togglePinned: () => void;
  } {
    const [pinned, setPinned] = createSignal(loadSidebarPinned()),
      togglePinned = function togglePinned(): void {
        const isNext = !pinned();
        setPinned(isNext);
        saveSidebarPinned(isNext);
      };
    return { pinned, togglePinned };
  },
  makeDragPointerDownHandler = function makeDragPointerDownHandler(
    drag: Readonly<SidebarDragContext>,
    navReference: LockedReferenceObject<LockedHTMLElement | undefined>,
  ): (event: Readonly<PointerEvent>) => void {
    return function handleDragPointerDown(event: Readonly<PointerEvent>): void {
      const nav = navReference.current;
      if (
        !(event.target instanceof Node) ||
        nav?.contains(event.target) !== true
      ) {
        clearDragFor(drag);
      }
    };
  },
  stopIndexFor = function stopIndexFor(
    stops: readonly CursorStop[],
    key: string,
  ): number {
    const index = stops.findIndex((stop) => stop.key === key);
    if (index === -1) {
      return 0;
    }
    return index;
  },
  leaveCursorFor = function leaveCursorFor(
    context: Readonly<SidebarCursorLeaveContext>,
    { restoreFocus = false }: { readonly restoreFocus?: boolean } = {},
  ): void {
    context.setHoverFocused(false);
    context.cursor.setCursorIndex(undefined);
    const returnFocus = takeReturnFocus(restoreFocus, context.returnFocus);
    if (returnFocus && doesRestoreReturnFocus(returnFocus)) {
      return;
    }
    focusPageFallback({ focus: context.pageFocus });
  },
  focusSidebarFromHoverFor = function focusSidebarFromHoverFor(
    context: Readonly<SidebarActionContext>,
    cursor: Readonly<SidebarCursorContext>,
  ): void {
    const active = document.activeElement;
    if (isPageFocus(active, cursor.navReference.current)) {
      cursor.returnFocus.current = active;
    } else {
      cursor.returnFocus.current = undefined;
    }
    const index = activeStopIndex(cursor.stops(), context.pathname()),
      element = stopElement(cursor, index);
    if (element) {
      element.focus({ preventScroll: true });
      return;
    }
    cursor.navReference.current?.focus({ preventScroll: true });
  },
  openCursorFor = function openCursorFor(
    context: Readonly<SidebarActionContext>,
    cursor: Readonly<SidebarCursorContext>,
  ): void {
    const active = document.activeElement;
    if (isPageFocus(active, cursor.navReference.current)) {
      cursor.returnFocus.current = active;
    } else {
      cursor.returnFocus.current = undefined;
    }
    cursor.navReference.current?.focus({ preventScroll: true });
    if (cursor.cursorIndex() !== undefined) {
      return;
    }
    cursor.setCursorIndex(activeStopIndex(cursor.stops(), context.pathname()));
  },
  activateItemStop = function activateItemStop(
    context: Readonly<SidebarActionContext>,
    item: SidebarItem | undefined,
  ): void {
    if (item?.type === "action") {
      handleActionFor(context, item);
      return;
    }
    if (item?.to === undefined || item.to === "") {
      return;
    }
    discardPendingFor(context, item.to);
    context.navigate(item.to);
  },
  activateCursorStopFor = function activateCursorStopFor(
    context: Readonly<SidebarActionContext>,
    cursor: Readonly<SidebarCursorContext>,
    togglePinned: () => void,
  ): void {
    const current = cursor.cursorIndex();
    if (current === undefined) {
      return;
    }
    const stop = cursor.stops().at(current);
    if (stop?.kind === "pin") {
      togglePinned();
      return;
    }
    activateItemStop(context, stop?.item);
  },
  focusedSidebarStopIndex = function focusedSidebarStopIndex(
    cursor: Readonly<SidebarCursorContext>,
  ): number {
    const active = document.activeElement;
    if (
      !(active instanceof HTMLElement) ||
      !active.matches(".sidebar-link, .sidebar-pin")
    ) {
      return -1;
    }
    for (const [index, stop] of cursor.stops().entries()) {
      const element = cursor.stopElements.get(stop.key);
      if (
        element !== undefined &&
        (element === active ||
          element.closest(".sidebar-row")?.contains(active) === true)
      ) {
        return index;
      }
    }
    return -1;
  },
  stepCursorFor = function stepCursorFor(
    cursor: Readonly<SidebarCursorContext>,
    command: "next" | "previous" | "first" | "last",
  ): void {
    const count = cursor.stops().length;
    if (command === "first") {
      cursor.setCursorIndex(0);
      return;
    }
    if (command === "last") {
      cursor.setCursorIndex(count - 1);
      return;
    }
    cursor.setCursorIndex((current) => {
      let index = current;
      if (index === undefined) {
        index = focusedSidebarStopIndex(cursor);
        if (index === -1) {
          return 0;
        }
      }
      if (command === "next") {
        return (index + 1 + count) % count;
      }
      return (index - 1 + count) % count;
    });
  },
  doesHandleTabFor = function doesHandleTabFor(
    cursor: Readonly<SidebarCursorContext>,
    direction: number,
  ): boolean {
    const active = document.activeElement;
    if (!(active instanceof Element)) {
      return false;
    }
    const activeMoveButton = activeSidebarMoveButton(active);
    if (activeMoveButton) {
      const buttons = enabledMoveButtonsForStop(activeMoveButton),
        index = buttons.indexOf(activeMoveButton),
        targetIndex = index + direction,
        nextButton = buttons.at(targetIndex);
      if (targetIndex >= 0 && nextButton) {
        nextButton.focus({ preventScroll: true });
        return true;
      }
      if (direction < 0) {
        const rowLink = activeMoveButton
          .closest(".sidebar-row")
          ?.querySelector(".sidebar-link");
        if (rowLink instanceof HTMLElement) {
          rowLink.focus({ preventScroll: true });
          return true;
        }
      }
      if (direction > 0) {
        stepCursorFor(cursor, "next");
        return true;
      }
      stepCursorFor(cursor, "previous");
      return true;
    }
    if (!active.matches(".sidebar-link, .sidebar-pin")) {
      return false;
    }
    const buttons = enabledMoveButtonsForStop(active);
    if (direction > 0) {
      const firstButton = buttons.at(0);
      if (firstButton) {
        firstButton.focus({ preventScroll: true });
        return true;
      }
      stepCursorFor(cursor, "next");
      return true;
    }
    const current = cursor.cursorIndex();
    if (current !== undefined) {
      const count = cursor.stops().length,
        previousIndex = (current - 1 + count) % count,
        previousStop = cursor.stops().at(previousIndex);
      if (previousStop?.kind === "item") {
        const previousLink = stopElement(cursor, previousIndex),
          previousButton = enabledMoveButtonsForStop(previousLink).at(-1);
        if (previousButton) {
          previousLink?.focus({ preventScroll: true });
          previousButton.focus({ preventScroll: true });
          cursor.setCursorIndex(previousIndex);
          return true;
        }
      }
    }
    stepCursorFor(cursor, "previous");
    return true;
  },
  handleCursorKeyFor = function handleCursorKeyFor(
    context: Readonly<SidebarActionContext>,
    cursor: Readonly<SidebarCursorContext>,
    togglePinned: () => void,
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ): void {
    const command = sidebarKeyCommand(event, {
      cursorOpen: cursor.cursorIndex() !== undefined,
      inSidebar: isInSidebar,
    });
    if (command === "open") {
      if (ownsPrintableShortcut(document.activeElement ?? undefined)) {
        return;
      }
      event.preventDefault();
      openCursorFor(context, cursor);
      return;
    }
    if (command === "none") {
      return;
    }
    if (
      command === "activate" &&
      activeSidebarMoveButton(document.activeElement) !== undefined
    ) {
      return;
    }
    event.preventDefault();
    if (command === "activate") {
      activateCursorStopFor(context, cursor, togglePinned);
      return;
    }
    if (command === "tab-next" || command === "tab-previous") {
      let direction = -1;
      if (command === "tab-next") {
        direction = 1;
      }
      if (!doesHandleTabFor(cursor, direction)) {
        if (direction > 0) {
          stepCursorFor(cursor, "next");
          return;
        }
        stepCursorFor(cursor, "previous");
      }
      return;
    }
    stepCursorFor(cursor, command);
  },
  keyboardReorderStop = function keyboardReorderStop(
    cursor: Readonly<SidebarCursorContext>,
  ): CursorItemStop | undefined {
    const current = cursor.cursorIndex();
    if (current !== undefined) {
      return stopFromCursorIndex(cursor.stops(), current);
    }
    return stopFromActiveElement(cursor.stops(), cursor.navReference);
  },
  doesHandleJumpFor = function doesHandleJumpFor(
    context: Readonly<SidebarActionContext>,
    cursor: Readonly<SidebarCursorContext>,
    state: Readonly<SidebarReorderState>,
    direction: number,
  ): boolean {
    const stop = keyboardReorderStop(cursor);
    if (!stop || !isReorderableItem(stop.item)) {
      return false;
    }
    void moveRowFor(context, state, cursor, stop.item, direction, true);
    return true;
  },
  handleEscapeFor = function handleEscapeFor(
    drag: Readonly<SidebarDragContext>,
    context: Readonly<SidebarCursorLeaveContext>,
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ): void {
    if (drag.draggedRow() !== undefined) {
      event.preventDefault();
      clearDragFor(drag);
      if (!isInSidebar || context.cursor.cursorIndex() === undefined) {
        return;
      }
    }
    if (!isInSidebar) {
      return;
    }
    event.preventDefault();
    leaveCursorFor(context, { restoreFocus: true });
  },
  // eslint-disable-next-line max-lines-per-function -- composes the sidebar's hooks and actions.
  createSidebarController = function createSidebarController(
    options: SidebarControllerOptions,
  ): SidebarController {
    const context = useSidebarData(),
      { pinned, togglePinned } = useSidebarPinState(),
      [cursorIndex, setCursorIndex] = createSignal<number | undefined>(),
      [draggedRow, setDraggedRow] = createSignal<RowTarget | undefined>(),
      [dropTarget, setDropTarget] = createSignal<
        SidebarDropTarget | undefined
      >(),
      [pointerInside, setPointerInside] = createSignal(false),
      [hoverSuppressed, setHoverSuppressed] = createSignal(false),
      [hoverFocused, setHoverFocused] = createSignal(false),
      navReference: LockedReferenceObject<LockedHTMLElement | undefined> = {
        current: undefined,
      },
      returnFocus: LockedReferenceObject<LockedHTMLElement | undefined> = {
        current: undefined,
      },
      dragContext: SidebarDragContext = {
        draggedRow,
        dropTarget,
        setDraggedRow,
        setDropTarget,
      },
      groups = createMemo(() => {
        const nextGroups = sidebarGroups({
          collections: context.collections.collections,
          pendingCollection: context.collections.pendingCollection,
          showcases: context.showcases.showcases,
        });
        return nextGroups;
      }),
      stops = createMemo(() => cursorStopsFor(groups())),
      stopElements = new Map<string, LockedHTMLElement>(),
      cursorContext: SidebarCursorContext = {
        cursorIndex,
        navReference,
        returnFocus,
        setCursorIndex,
        stopElements,
        stops,
      },
      pendingMoveFocus: LockedReferenceObject<RowTarget | undefined> = {
        current: undefined,
      },
      reorderState: SidebarReorderState = {
        inFlight: { current: false },
        pendingMoveFocus,
      },
      cursorLeaveContext: SidebarCursorLeaveContext = {
        cursor: cursorContext,
        pageFocus: options.focusPage,
        returnFocus,
        setHoverFocused,
      },
      handleNavBlur = function handleNavBlur(event: LockedDOMFocusEvent): void {
        let next: Node | null = document.activeElement;
        if (event.relatedTarget instanceof Node) {
          next = event.relatedTarget;
        }
        const isFocusLeft =
          next === null || !event.currentTarget.contains(next);
        if (!isFocusLeft) {
          return;
        }
        setHoverFocused(false);
        if (cursorIndex() !== undefined) {
          setCursorIndex(undefined);
        }
        if (pointerInside()) {
          setHoverSuppressed(true);
        }
      },
      handleNavFocus = function handleNavFocus(): void {
        setHoverSuppressed(false);
      },
      handlePointerEnter = function handlePointerEnter(): void {
        setPointerInside(true);
        setHoverSuppressed(false);
        const active = document.activeElement;
        if (
          pinned() ||
          cursorIndex() !== undefined ||
          dragContext.draggedRow() !== undefined ||
          ownsPrintableShortcut(active ?? undefined) ||
          (active instanceof Node &&
            navReference.current?.contains(active) === true)
        ) {
          return;
        }
        focusSidebarFromHoverFor(context, cursorContext);
        setHoverFocused(true);
      },
      handlePointerLeave = function handlePointerLeave(): void {
        setPointerInside(false);
        setHoverSuppressed(false);
        if (pinned() || dragContext.draggedRow() !== undefined) {
          return;
        }
        const active = document.activeElement,
          hasSidebarFocus =
            cursorIndex() !== undefined ||
            (active instanceof Node &&
              navReference.current?.contains(active) === true);
        if (!hasSidebarFocus) {
          return;
        }
        leaveCursorFor(cursorLeaveContext, { restoreFocus: true });
      },
      handlePinClick = function handlePinClick(): void {
        setHoverFocused(false);
        if (cursorIndex() !== undefined) {
          setCursorIndex(0);
        }
        togglePinned();
      },
      handleLinkClick = function handleLinkClick(to: string): void {
        discardPendingFor(context, to);
        leaveCursorFor(cursorLeaveContext);
      },
      handleAction = function handleAction(item: SidebarItem): void {
        handleActionFor(context, item);
        leaveCursorFor(cursorLeaveContext);
      },
      handleCursorKey = function handleCursorKey(
        event: LockedDOMKeyboardEvent,
        isInSidebar: boolean,
      ): void {
        handleCursorKeyFor(
          context,
          cursorContext,
          togglePinned,
          event,
          isInSidebar,
        );
      },
      handleEscape = function handleEscape(
        event: LockedDOMKeyboardEvent,
        isInSidebar: boolean,
      ): void {
        handleEscapeFor(dragContext, cursorLeaveContext, event, isInSidebar);
      },
      discard = function discard(nextPath: string): void {
        discardPendingFor(context, nextPath);
      };
    createEffect(context.pathname, (current) => {
      discard(current);
    });
    createEffect(
      () => [context.collections.collections, context.showcases.showcases],
      (): void => {
        const moved = pendingMoveFocus.current;
        if (moved === undefined) {
          return;
        }
        pendingMoveFocus.current = undefined;
        untrack((): void => {
          focusRowAfterMoveFor(cursorContext, moved.scope, moved.id);
        });
      },
    );
    createEffect(
      () => dragContext.draggedRow(),
      (draggedRowValue: RowTarget | undefined): (() => void) | undefined => {
        if (draggedRowValue === undefined) {
          return undefined;
        }
        const handlePointerDown = makeDragPointerDownHandler(
          dragContext,
          navReference,
        );
        document.addEventListener("pointerdown", handlePointerDown, {
          capture: true,
        });
        return (): void => {
          document.removeEventListener("pointerdown", handlePointerDown, true);
        };
      },
    );
    createEffect(
      () => {
        const stopList = stops(),
          count = stopList.length,
          cursor = cursorIndex();
        let stop: CursorStop | undefined = undefined;
        if (cursor !== undefined) {
          stop = stopList.at(cursor);
        }
        let element: LockedHTMLElement | undefined = undefined;
        if (stop !== undefined) {
          element = stopElements.get(stop.key);
        }
        return {
          count,
          cursor,
          element,
        };
      },
      ({ count, cursor, element }): void => {
        if (cursor === undefined) {
          return;
        }
        if (cursor >= count) {
          if (count > 0) {
            setCursorIndex(count - 1);
          }
          return;
        }
        if (hasActiveMoveButtonForStop(element)) {
          return;
        }
        element?.focus({ preventScroll: true });
      },
    );
    onSettled((): (() => void) => {
      // eslint-disable-next-line unicorn/consistent-function-scoping -- Listener closes over the controller actions, cursor, and reorder state.
      const handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (hoverFocused()) {
          setHoverFocused(false);
        }
        if (shouldIgnoreSidebarKey(event)) {
          return;
        }
        const isInSidebar =
          event.target instanceof Node &&
          navReference.current?.contains(event.target) === true;
        if (
          !isInSidebar &&
          cursorIndex() === undefined &&
          dragContext.draggedRow() === undefined &&
          !pinned() &&
          pointerInside() &&
          !hoverSuppressed() &&
          isSidebarHoverEntryKey(event) &&
          !ownsPrintableShortcut(document.activeElement ?? undefined)
        ) {
          event.preventDefault();
          setHoverSuppressed(false);
          openCursorFor(context, cursorContext);
          return;
        }
        if (event.key === "Escape") {
          handleEscape(event, isInSidebar);
          return;
        }
        if (event.shiftKey) {
          const direction = shiftArrowDirection(event);
          if (direction !== undefined && isInSidebar) {
            if (
              doesHandleJumpFor(context, cursorContext, reorderState, direction)
            ) {
              event.preventDefault();
            }
            return;
          }
        }
        handleCursorKey(event, isInSidebar);
      };
      addEventListener("keydown", handleKeyDown);
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
    });
    return {
      clearDrag: function clearDrag(): void {
        clearDragFor(dragContext);
      },
      cursorIndex,
      dragActive: (): boolean => dragContext.draggedRow() !== undefined,
      draggedRow: dragContext.draggedRow,
      dropRow: async function dropRow(
        scope: RowScope,
        id: number | string,
        placement: DropPlacement,
      ): Promise<void> {
        await dropRowFor(context, dragContext, reorderState, cursorContext, {
          id,
          placement,
          scope,
        });
      },
      dropTarget: dragContext.dropTarget,
      groups,
      handleAction,
      handleCursorKey,
      handleEscape,
      handleLinkClick,
      handleNavBlur,
      handleNavFocus,
      handlePinClick,
      handlePointerEnter,
      handlePointerLeave,
      hoverFocused,
      hoverSuppressed,
      isOpen: (): boolean =>
        cursorIndex() !== undefined || dragContext.draggedRow() !== undefined,
      leaveDropTarget: function leaveDropTarget(
        scope: RowScope,
        id: number | string,
      ): void {
        leaveDropTargetFor(dragContext, scope, id);
      },
      moveBounds: function moveBounds(item: SidebarItem): {
        readonly canMoveDown: boolean;
        readonly canMoveUp: boolean;
      } {
        return boundsFor(context, item);
      },
      moveRow: async function moveRow(
        item: SidebarItem,
        direction: number,
        moveOptions: { readonly jump?: boolean } = {},
      ): Promise<void> {
        const isJump = moveOptions.jump === true;
        await moveRowFor(
          context,
          reorderState,
          cursorContext,
          item,
          direction,
          isJump,
        );
      },
      pathname: context.pathname,
      pinned,
      registerNav: function registerNav(
        element: LockedHTMLElement | null,
      ): void {
        if (element) {
          navReference.current = element;
          return;
        }
        navReference.current = undefined;
      },
      registerStop: function registerStop(
        key: string,
        element: LockedHTMLElement | null,
      ): void {
        if (element) {
          stopElements.set(key, element);
          return;
        }
        stopElements.delete(key);
      },
      startDrag: function startDrag(
        scope: RowScope,
        id: number | string,
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void {
        startDragFor(dragContext, scope, id, event);
      },
      stopIndex: function stopIndex(key: string): number {
        return stopIndexFor(stops(), key);
      },
      updateDropTarget: function updateDropTarget(
        scope: RowScope,
        id: number | string,
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void {
        updateDropTargetFor(dragContext, scope, id, event);
      },
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { SidebarController };
export default createSidebarController;
