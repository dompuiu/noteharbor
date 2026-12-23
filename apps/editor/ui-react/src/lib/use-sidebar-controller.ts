import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import sidebarModelModule, {
  type CursorStop,
  type IconName,
  type RowScope,
  type RowTarget,
  type SidebarDropTarget,
  type SidebarItem,
} from "./sidebar-model";
import { useLocation, useNavigate } from "react-router-dom";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import sidebarControllerEffectsModule from "./sidebar-controller-effects";
import useSidebarCursorActions from "./use-sidebar-cursor-actions";
import useSidebarItemActions from "./use-sidebar-item-actions";
import useSidebarKeyboardActions from "./use-sidebar-keyboard-actions";
import useSidebarPin from "./use-sidebar-pin";
import useSidebarReorder from "./use-sidebar-reorder";

interface UseSidebarControllerOptions {
  readonly beginPendingCollection: () => void;
  readonly collections: readonly DomainTypes.Collection[];
  readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
  readonly discardPendingCollection: () => boolean;
  readonly pageFocusRef?: LockedReferenceObject<LockedHTMLElement | null>;
  readonly pendingCollection: { readonly name: string } | undefined;
  readonly reorderCollections: (ids: readonly number[]) => Promise<unknown>;
  readonly reorderShowcases: (ids: readonly number[]) => Promise<unknown>;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

const { sidebarGroups, cursorStopsFor } = sidebarModelModule,
  {
    useDiscardPendingOnRoute,
    useLandPendingMoveFocus,
    useSidebarCursorEffects,
    useSidebarDragCleanup,
    useSidebarKeyDown,
  } = sidebarControllerEffectsModule,
  // The rail's behaviour: the keyboard cursor, the drag-to-reorder state and the
  // Two order requests. The component below only paints groups and rows from
  // What this returns.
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
  }: UseSidebarControllerOptions): {
    clearDrag: () => void;
    cursorIndex: number | undefined;
    dragActive: boolean;
    draggedRow: RowTarget | undefined;
    dropRow: (
      scope: RowScope,
      id: number | string,
      placement: "before" | "after",
    ) => Promise<void>;
    dropTarget: SidebarDropTarget | undefined;
    groups: readonly {
      readonly id: string;
      readonly icon: IconName;
      readonly label: string;
      readonly items: readonly SidebarItem[];
    }[];
    handleActionClick: (item: SidebarItem) => void;
    handleLinkClick: (to: string) => void;
    leaveDropTarget: (scope: RowScope, id: number | string) => void;
    linksRef: RefObject<(LockedHTMLElement | null)[]>;
    moveBounds: (item: SidebarItem) => {
      canMoveDown: boolean;
      canMoveUp: boolean;
    };
    moveRow: (
      item: SidebarItem,
      direction: number,
      { jump }?: { readonly jump?: boolean },
    ) => Promise<void>;
    navRef: RefObject<HTMLElement | null>;
    pinIndex: number;
    pinned: boolean;
    setCursorIndex: Dispatch<SetStateAction<number | undefined>>;
    startDrag: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
    stopIndexByKey: Map<string, number>;
    togglePinned: () => void;
    updateDropTarget: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
  } {
    const { pathname } = useLocation(),
      navigate = useNavigate(),
      { pinned, togglePinned } = useSidebarPin(),
      // The keyboard cursor, distinct from DOM focus. Undefined means the rail
      // Is not being navigated by keyboard.
      [cursorIndex, setCursorIndex] = useState<number | undefined>(),
      navReference = useRef<HTMLElement | null>(null),
      linksReference = useRef<(LockedHTMLElement | null)[]>([]),
      // After a keyboard move or jump the provider reconciles the order, which
      // Rebuilds the stops. Park the moved row so the next render can land the
      // Cursor on that row's link in its new place.
      pendingMoveFocusReference = useRef<RowTarget | undefined>(undefined),
      groups = sidebarGroups({ collections, pendingCollection, showcases }),
      cursorStops: readonly CursorStop[] = cursorStopsFor(groups),
      stopIndexByKey = new Map(
        cursorStops.map((stop, index) => [stop.key, index]),
      ),
      // The pin is the first stop, in the head above every group.
      pinIndex = 0;

    useSidebarCursorEffects({
      cursorIndex,
      cursorStops,
      linksRef: linksReference,
      setCursorIndex,
    });

    {
      const { discardPendingFor, runNewAction, toast } = useSidebarItemActions({
          beginPendingCollection,
          createShowcase,
          discardPendingCollection,
          navigate,
          toastHost,
        }),
        { focusRowAfterMove, handleCursorKey, handleLinkClick, leaveCursor } =
          useSidebarCursorActions({
            cursorIndex,
            cursorStops,
            discardPendingFor,
            linksRef: linksReference,
            navRef: navReference,
            navigate,
            pageFocusRef,
            pathname,
            runNewAction,
            setCursorIndex,
            togglePinned,
          }),
        {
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
        } = useSidebarReorder({
          collections,
          focusRowAfterMove,
          navRef: navReference,
          pendingMoveFocusRef: pendingMoveFocusReference,
          reorderCollections,
          reorderShowcases,
          showcases,
          toast,
        }),
        { doesHandleJump, handleEscape } = useSidebarKeyboardActions({
          clearDrag,
          cursorIndex,
          cursorStops,
          isDragActive,
          leaveCursor,
          moveRow,
          navRef: navReference,
        }),
        handleActionClick = function handleActionClick(
          item: SidebarItem,
        ): void {
          runNewAction(item.actionKind);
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

      useSidebarDragCleanup({
        clearDrag,
        isDragActive,
        navRef: navReference,
      });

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
