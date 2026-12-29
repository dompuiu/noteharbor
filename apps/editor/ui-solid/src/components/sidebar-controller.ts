/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/one-var, eslint/prefer-destructuring, unicorn/no-useless-undefined, typescript/prefer-readonly-parameter-types -- Sidebar controller composes navigation, pin, and drag/reorder actions in one reactive controller.  */
import {
  type Accessor,
  type Setter,
  createEffect,
  createMemo,
  createSignal,
} from "solid-js";
import sidebarModelModule, {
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
import routesModule from "../lib/routes";
import showcasesModule from "../lib/showcases";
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
  readonly focusRowAfterMove: (
    scope: RowScope,
    rowId: number | string | undefined,
  ) => void;
  readonly inFlight: LockedReferenceObject<boolean>;
}

interface SidebarDropInput {
  readonly id: number | string;
  readonly placement: DropPlacement;
  readonly scope: RowScope;
}

interface SidebarController {
  readonly clearDrag: () => void;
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
  readonly isOpen: Accessor<boolean>;
  readonly leaveDropTarget: (scope: RowScope, id: number | string) => void;
  readonly linkClick: (to: string) => void;
  readonly moveBounds: (item: SidebarItem) => {
    readonly canMoveDown: boolean;
    readonly canMoveUp: boolean;
  };
  readonly moveRow: (item: SidebarItem, direction: number) => Promise<void>;
  readonly pathname: Accessor<string>;
  readonly pinned: Accessor<boolean>;
  readonly setFocused: (isFocused: boolean) => void;
  readonly setHovered: (isHovered: boolean) => void;
  readonly startDrag: (
    scope: RowScope,
    id: number | string,
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly togglePinned: () => void;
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
  { REORDER_FAILURE_MESSAGE, rowTarget, isSameRow, sidebarGroups } =
    sidebarModelModule,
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
  isPageFocus = function isPageFocus(): boolean {
    const active = document.activeElement,
      nav = document.querySelector("#app-sidebar");
    return (
      active instanceof HTMLElement &&
      active !== document.body &&
      nav?.contains(active) !== true
    );
  },
  reportReorderFailureFor = function reportReorderFailureFor(
    context: Readonly<SidebarActionContext>,
    state: Readonly<SidebarReorderState>,
    scope: RowScope,
    rowId: number | string | undefined,
  ): void {
    showSidebarToast(context.toast, REORDER_FAILURE_MESSAGE, "danger");
    if (!isPageFocus()) {
      state.focusRowAfterMove(scope, rowId);
    }
  },
  moveRowFor = async function moveRowFor(
    context: SidebarActionContext,
    state: Readonly<SidebarReorderState>,
    item: SidebarItem,
    direction: number,
  ): Promise<void> {
    if (state.inFlight.current) {
      return;
    }
    const target = rowTarget(item),
      { list, reorder } = scopeFor(context, target.scope),
      order = steppedOrder(list, target.id, direction);
    if (!order) {
      return;
    }
    const landed = await requestReorderFor(state, order, reorder);
    if (landed === false) {
      reportReorderFailureFor(context, state, target.scope, target.id);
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
      reportReorderFailureFor(context, state, input.scope, movedId);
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
  useSidebarOpenState = function useSidebarOpenState(): {
    readonly isOpen: Accessor<boolean>;
    readonly setFocused: (isFocused: boolean) => void;
    readonly setHovered: (isHovered: boolean) => void;
  } {
    const [hovered, setHoveredState] = createSignal(false),
      [focused, setFocusedState] = createSignal(false),
      isOpen = (): boolean => hovered() || focused();
    return {
      isOpen,
      setFocused: function setFocused(isFocused: boolean): void {
        setFocusedState(isFocused);
      },
      setHovered: function setHovered(isHovered: boolean): void {
        setHoveredState(isHovered);
      },
    };
  },
  stopIndexForRow = function stopIndexForRow(
    groups: readonly SidebarGroup[],
    scope: RowScope,
    rowId: number | string | undefined,
  ): number {
    if (rowId === undefined) {
      return 0;
    }
    let index = 1;
    for (const group of groups) {
      for (const item of group.items) {
        const target = rowTarget(item);
        if (target.scope === scope && String(target.id) === String(rowId)) {
          return index;
        }
        index += 1;
      }
    }
    return 0;
  },
  focusRowAtIndex = function focusRowAtIndex(index: number): void {
    if (index === 0) {
      return;
    }
    const rows = document.querySelectorAll(
      "#app-sidebar a[data-sidebar-index], #app-sidebar button[data-sidebar-index]",
    );
    for (const row of rows) {
      if (
        row instanceof HTMLElement &&
        row.dataset.sidebarIndex === String(index)
      ) {
        row.focus({ preventScroll: true });
        return;
      }
    }
  },
  makeDragPointerDownHandler = function makeDragPointerDownHandler(
    drag: Readonly<SidebarDragContext>,
  ): (event: Readonly<PointerEvent>) => void {
    return function handleDragPointerDown(event: Readonly<PointerEvent>): void {
      const nav = document.querySelector("#app-sidebar");
      if (
        !(event.target instanceof Node) ||
        nav?.contains(event.target) !== true
      ) {
        clearDragFor(drag);
      }
    };
  },
  stopIndexFor = function stopIndexFor(
    groups: readonly SidebarGroup[],
    key: string,
  ): number {
    let index = 1;
    for (const group of groups) {
      for (const item of group.items) {
        if (item.key === key) {
          return index;
        }
        index += 1;
      }
    }
    return 0;
  },
  // eslint-disable-next-line max-lines-per-function -- composes the sidebar's hooks and actions.
  createSidebarController = function createSidebarController(
    options: SidebarControllerOptions,
  ): SidebarController {
    const context = useSidebarData(),
      { pinned, togglePinned } = useSidebarPinState(),
      openState = useSidebarOpenState(),
      [draggedRow, setDraggedRow] = createSignal<RowTarget | undefined>(),
      [dropTarget, setDropTarget] = createSignal<
        SidebarDropTarget | undefined
      >(),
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
      focusRowAfterMove = function focusRowAfterMove(
        scope: RowScope,
        rowId: number | string | undefined,
      ): void {
        focusRowAtIndex(stopIndexForRow(groups(), scope, rowId));
      },
      reorderState: SidebarReorderState = {
        focusRowAfterMove,
        inFlight: { current: false },
      },
      discard = function discard(nextPath: string): void {
        discardPendingFor(context, nextPath);
      };
    createEffect(context.pathname, (current) => {
      discard(current);
    });
    createEffect(
      () => dragContext.draggedRow(),
      (draggedRow: RowTarget | undefined): (() => void) | undefined => {
        if (draggedRow === undefined) {
          return undefined;
        }
        const handlePointerDown = makeDragPointerDownHandler(dragContext);
        document.addEventListener("pointerdown", handlePointerDown, {
          capture: true,
        });
        return (): void => {
          document.removeEventListener("pointerdown", handlePointerDown, true);
        };
      },
    );
    return {
      clearDrag: function clearDrag(): void {
        clearDragFor(dragContext);
      },
      dragActive: (): boolean => dragContext.draggedRow() !== undefined,
      draggedRow: dragContext.draggedRow,
      dropRow: async function dropRow(
        scope: RowScope,
        id: number | string,
        placement: DropPlacement,
      ): Promise<void> {
        await dropRowFor(context, dragContext, reorderState, {
          id,
          placement,
          scope,
        });
      },
      dropTarget: dragContext.dropTarget,
      groups,
      handleAction: function handleAction(item: SidebarItem): void {
        handleActionFor(context, item);
      },
      isOpen: (): boolean => pinned() || openState.isOpen(),
      leaveDropTarget: function leaveDropTarget(
        scope: RowScope,
        id: number | string,
      ): void {
        leaveDropTargetFor(dragContext, scope, id);
      },
      linkClick: function linkClick(to: string): void {
        discard(to);
        options.focusPage();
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
      ): Promise<void> {
        await moveRowFor(context, reorderState, item, direction);
      },
      pathname: context.pathname,
      pinned,
      setFocused: openState.setFocused,
      setHovered: openState.setHovered,
      startDrag: function startDrag(
        scope: RowScope,
        id: number | string,
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void {
        startDragFor(dragContext, scope, id, event);
      },
      stopIndex: function stopIndex(key: string): number {
        return stopIndexFor(groups(), key);
      },
      togglePinned,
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
