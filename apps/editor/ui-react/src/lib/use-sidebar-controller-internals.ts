/* oxlint-disable eslint/max-lines, eslint/max-params, eslint/max-lines-per-function -- Sidebar controller internals assembles its cursor, keyboard, and reorder bridges in one hook composition. */
"use no memo";

import sidebarModelModule, { type RowTarget } from "./sidebar-model";
import { useLocation, useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import editableElementModule from "./editable-element";
import sidebarControllerEffectsModule from "./sidebar-controller-effects";
import useSidebarCursorActions from "./use-sidebar-cursor-actions";
import useSidebarItemActions from "./use-sidebar-item-actions";
import useSidebarKeyboardActions from "./use-sidebar-keyboard-actions";
import useSidebarPin from "./use-sidebar-pin";
import useSidebarReorder from "./use-sidebar-reorder";

type SidebarItemActions = ReturnType<typeof useSidebarItemActions>;
type SidebarCursorActions = ReturnType<typeof useSidebarCursorActions>;
type SidebarReorderActions = ReturnType<typeof useSidebarReorder>;
type SidebarKeyboardActions = ReturnType<typeof useSidebarKeyboardActions>;

interface SidebarActionSet {
  readonly cursorActions: SidebarCursorActions;
  readonly itemActions: SidebarItemActions;
  readonly keyboardActions: SidebarKeyboardActions;
  readonly reorderActions: SidebarReorderActions;
}

type View = LockNode<SidebarRuntime>;
type Fields = SidebarControllerActionResult;
interface SidebarRuntime {
  readonly base: LockNode<SidebarBase>;
  readonly cursorActions: SidebarCursorActions;
  readonly itemActions: SidebarItemActions;
  readonly keyboardActions: SidebarKeyboardActions;
  readonly reorderActions: SidebarReorderActions;
}

const { ownsPrintableShortcut } = editableElementModule,
  { sidebarGroups, cursorStopsFor } = sidebarModelModule,
  {
    useDiscardPendingOnRoute,
    useLandPendingMoveFocus,
    useSidebarCursorEffects,
    useSidebarDragCleanup,
    useSidebarKeyDown,
  } = sidebarControllerEffectsModule,
  useSidebarModel = function useSidebarModel(
    options: Readonly<UseSidebarControllerOptions>,
  ): SidebarModel {
    const groups = sidebarGroups({
        collections: options.collections,
        pendingCollection: options.pendingCollection,
        showcases: options.showcases,
      }),
      cursorStops = cursorStopsFor(groups),
      stopIndexByKey = new Map(
        cursorStops.map((stop, index) => [stop.key, index]),
      );
    return { cursorStops, groups, pinIndex: 0, stopIndexByKey };
  },
  useSidebarCursorState = function useSidebarCursorState(): SidebarCursorState {
    const [cursorIndex, setCursorIndex] = useState<number | undefined>(),
      [hoverSuppressed, setHoverSuppressed] = useState(false),
      [hoverFocused, setHoverFocused] = useState(false),
      [pointerInside, setPointerInside] = useState(false),
      navReference = useRef<HTMLElement | null>(null),
      linksReference = useRef<(LockedHTMLElement | null)[]>([]),
      pendingMoveFocusReference = useRef<RowTarget | undefined>(undefined);
    return {
      cursorIndex,
      hoverFocused,
      hoverSuppressed,
      linksReference,
      navReference,
      pendingMoveFocusReference,
      pointerInside,
      setCursorIndex,
      setHoverFocused,
      setHoverSuppressed,
      setPointerInside,
    };
  },
  useSidebarBase = function useSidebarBase(
    options: Readonly<UseSidebarControllerOptions>,
  ): SidebarBase {
    const { pathname } = useLocation(),
      navigate = useNavigate(),
      model = useSidebarModel(options),
      cursorState = useSidebarCursorState(),
      { pinned, togglePinned } = useSidebarPin();
    return {
      ...options,
      ...model,
      ...cursorState,
      navigate,
      pathname,
      pinned,
      togglePinned,
    };
  },
  useSidebarItemBridge = function useSidebarItemBridge({
    beginPendingCollection,
    createShowcase,
    discardPendingCollection,
    navigate,
    toastHost,
  }: UseSidebarControllerOptions & {
    readonly navigate: SidebarNavigate;
  }): SidebarItemActions {
    return useSidebarItemActions({
      beginPendingCollection,
      createShowcase,
      discardPendingCollection,
      navigate,
      toastHost,
    });
  },
  useSidebarCursorBridge = function useSidebarCursorBridge(
    base: LockNode<SidebarBase>,
    itemActions: LockNode<SidebarItemActions>,
  ): SidebarCursorActions {
    return useSidebarCursorActions({
      cursorIndex: base.cursorIndex,
      cursorStops: base.cursorStops,
      discardPendingFor: itemActions.discardPendingFor,
      linksRef: base.linksReference,
      navRef: base.navReference,
      navigate: base.navigate,
      pageFocusRef: base.pageFocusRef,
      pathname: base.pathname,
      runNewAction: itemActions.runNewAction,
      setCursorIndex: base.setCursorIndex,
      setHoverFocused: base.setHoverFocused,
      togglePinned: base.togglePinned,
    });
  },
  useSidebarReorderBridge = function useSidebarReorderBridge(
    base: LockNode<SidebarBase>,
    itemActions: LockNode<SidebarItemActions>,
    cursorActions: LockNode<SidebarCursorActions>,
  ): SidebarReorderActions {
    return useSidebarReorder({
      collections: base.collections,
      focusRowAfterMove: cursorActions.focusRowAfterMove,
      navRef: base.navReference,
      pendingMoveFocusRef: base.pendingMoveFocusReference,
      reorderCollections: base.reorderCollections,
      reorderShowcases: base.reorderShowcases,
      showcases: base.showcases,
      toast: itemActions.toast,
    });
  },
  useSidebarKeyboardBridge = function useSidebarKeyboardBridge(
    base: LockNode<SidebarBase>,
    cursorActions: LockNode<SidebarCursorActions>,
    reorderActions: LockNode<SidebarReorderActions>,
  ): SidebarKeyboardActions {
    return useSidebarKeyboardActions({
      clearDrag: reorderActions.clearDrag,
      cursorIndex: base.cursorIndex,
      cursorStops: base.cursorStops,
      isDragActive: reorderActions.dragActive,
      leaveCursor: cursorActions.leaveCursor,
      moveRow: reorderActions.moveRow,
      navRef: base.navReference,
    });
  },
  useSidebarPendingMoveBridge = function useSidebarPendingMoveBridge(
    base: LockNode<SidebarBase>,
    cursorActions: LockNode<SidebarCursorActions>,
    keyboardActions: LockNode<SidebarKeyboardActions>,
    reorderActions: LockNode<SidebarReorderActions>,
  ): void {
    useLandPendingMoveFocus({
      collections: base.collections,
      focusRowAfterMove: cursorActions.focusRowAfterMove,
      pendingMoveFocusRef: base.pendingMoveFocusReference,
      showcases: base.showcases,
    });
    useSidebarKeyDown({
      canEnterFromHover:
        base.cursorIndex === undefined &&
        !base.pinned &&
        base.pointerInside &&
        !base.hoverSuppressed &&
        !reorderActions.dragActive,
      clearHoverFocus: (): void => {
        base.setHoverFocused(false);
      },
      enterFromHover: (): void => {
        base.setHoverSuppressed(false);
        cursorActions.openCursor();
      },
      handleCursorKey: cursorActions.handleCursorKey,
      handleEscape: keyboardActions.handleEscape,
      handleJump: keyboardActions.doesHandleJump,
      navRef: base.navReference,
    });
  },
  useSidebarRouteDragBridge = function useSidebarRouteDragBridge(
    base: LockNode<SidebarBase>,
    itemActions: LockNode<SidebarItemActions>,
    reorderActions: LockNode<SidebarReorderActions>,
  ): void {
    useDiscardPendingOnRoute({
      discardPendingFor: itemActions.discardPendingFor,
      pathname: base.pathname,
    });
    useSidebarDragCleanup({
      clearDrag: reorderActions.clearDrag,
      isDragActive: reorderActions.dragActive,
      navRef: base.navReference,
    });
  },
  useSidebarCursorEffectsBridge = function useSidebarCursorEffectsBridge(
    base: LockNode<SidebarBase>,
  ): void {
    useSidebarCursorEffects({
      cursorIndex: base.cursorIndex,
      cursorStops: base.cursorStops,
      linksRef: base.linksReference,
      setCursorIndex: base.setCursorIndex,
    });
  },
  buildSidebarStateResult = function buildSidebarStateResult(
    base: LockNode<SidebarBase>,
  ): SidebarControllerStateResult {
    return {
      cursorIndex: base.cursorIndex,
      groups: base.groups,
      hoverFocused: base.hoverFocused,
      hoverSuppressed: base.hoverSuppressed,
      linksRef: base.linksReference,
      navRef: base.navReference,
      pinIndex: base.pinIndex,
      pinned: base.pinned,
      pointerInside: base.pointerInside,
      setCursorIndex: base.setCursorIndex,
      setHoverFocused: base.setHoverFocused,
      setHoverSuppressed: base.setHoverSuppressed,
      setPointerInside: base.setPointerInside,
      stopIndexByKey: new Map(base.stopIndexByKey),
      togglePinned: base.togglePinned,
    };
  },
  shouldFocusFromHover = function shouldFocusFromHover(
    base: LockNode<SidebarBase>,
    reorderActions: LockNode<SidebarReorderActions>,
  ): boolean {
    const active = document.activeElement;
    return (
      base.cursorIndex === undefined &&
      !base.pinned &&
      !reorderActions.dragActive &&
      !ownsPrintableShortcut(active ?? undefined) &&
      !(
        active instanceof Node &&
        base.navReference.current?.contains(active) === true
      )
    );
  },
  buildSidebarActions = function buildSidebarActions(runtime: View): Fields {
    return {
      clearDrag: runtime.reorderActions.clearDrag,
      dragActive: runtime.reorderActions.dragActive,
      draggedRow: runtime.reorderActions.draggedRow,
      dropRow: runtime.reorderActions.dropRow,
      dropTarget: runtime.reorderActions.dropTarget,
      handleActionClick: (item): void => {
        runtime.itemActions.runNewAction(item.actionKind);
        runtime.cursorActions.leaveCursor();
      },
      handleDockMouseEnter: (): void => {
        runtime.base.setPointerInside(true);
        runtime.base.setHoverSuppressed(false);
        if (!shouldFocusFromHover(runtime.base, runtime.reorderActions)) {
          return;
        }
        runtime.cursorActions.focusFromHover();
      },
      handleDockMouseLeave: (): void => {
        runtime.base.setPointerInside(false);
        runtime.base.setHoverFocused(false);
        runtime.base.setHoverSuppressed(false);
        if (runtime.base.pinned || runtime.reorderActions.dragActive) {
          return;
        }
        const active = document.activeElement,
          hasSidebarFocus =
            runtime.base.cursorIndex !== undefined ||
            (active instanceof Node &&
              runtime.base.navReference.current?.contains(active) === true);
        if (!hasSidebarFocus) {
          return;
        }
        runtime.cursorActions.leaveCursor({ restoreFocus: true });
      },
      handleLinkClick: runtime.cursorActions.handleLinkClick,
      leaveDropTarget: runtime.reorderActions.leaveDropTarget,
      moveBounds: runtime.reorderActions.moveBounds,
      moveRow: runtime.reorderActions.moveRow,
      startDrag: runtime.reorderActions.startDrag,
      updateDropTarget: runtime.reorderActions.updateDropTarget,
    };
  },
  useSidebarActionPair = function useSidebarActionPair(
    base: LockNode<SidebarBase>,
  ): {
    readonly cursorActions: SidebarCursorActions;
    readonly itemActions: SidebarItemActions;
  } {
    const itemActions = useSidebarItemBridge(base),
      cursorActions = useSidebarCursorBridge(base, itemActions);
    return { cursorActions, itemActions };
  },
  useSidebarKeyboardPair = function useSidebarKeyboardPair(
    base: LockNode<SidebarBase>,
    actions: LockNode<Pick<SidebarActionSet, "cursorActions" | "itemActions">>,
  ): {
    readonly keyboardActions: SidebarKeyboardActions;
    readonly reorderActions: SidebarReorderActions;
  } {
    const reorderActions = useSidebarReorderBridge(
        base,
        actions.itemActions,
        actions.cursorActions,
      ),
      keyboardActions = useSidebarKeyboardBridge(
        base,
        actions.cursorActions,
        reorderActions,
      );
    return { keyboardActions, reorderActions };
  },
  useSidebarEffects = function useSidebarEffects(
    base: LockNode<SidebarBase>,
    actions: LockNode<SidebarActionSet>,
  ): void {
    useSidebarCursorEffectsBridge(base);
    useSidebarPendingMoveBridge(
      base,
      actions.cursorActions,
      actions.keyboardActions,
      actions.reorderActions,
    );
    useSidebarRouteDragBridge(
      base,
      actions.itemActions,
      actions.reorderActions,
    );
  },
  useSidebarRuntime = function useSidebarRuntime(
    base: LockNode<SidebarBase>,
  ): SidebarRuntime {
    const actionPair = useSidebarActionPair(base),
      keyboardPair = useSidebarKeyboardPair(base, actionPair),
      actions = { ...actionPair, ...keyboardPair };
    useSidebarEffects(base, actions);
    return { ...actions, base };
  },
  useSidebarControllerInternal = function useSidebarControllerInternal(
    options: Readonly<UseSidebarControllerOptions>,
  ): SidebarControllerResult {
    const base = useSidebarBase(options),
      runtime = useSidebarRuntime(base);
    return {
      ...buildSidebarStateResult(base),
      ...buildSidebarActions(runtime),
    };
  },
  sidebarControllerInternals = { useSidebarControllerInternal };

export default sidebarControllerInternals;
