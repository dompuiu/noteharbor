import type { CursorStop, RowScope, RowTarget } from "./sidebar-model";
import { useEffect, useEffectEvent } from "react";
import type DomainTypes from "../types/domain";
import sidebarCursorStopsModule from "./sidebar-cursor-stops";
import sidebarKeysModule from "./sidebar-keys";

const { shouldIgnoreSidebarKey } = sidebarKeysModule,
  { doesHandleSidebarArrow } = sidebarCursorStopsModule,
  useSidebarCursorEffects = function useSidebarCursorEffects({
    cursorIndex,
    cursorStops,
    linksRef,
    setCursorIndex,
  }: {
    readonly cursorIndex: number | undefined;
    readonly cursorStops: readonly CursorStop[];
    readonly linksRef: {
      readonly current: readonly (LockedHTMLElement | null)[];
    };
    readonly setCursorIndex: (value: number | undefined) => void;
  }): void {
    useEffect(() => {
      Reflect.set(linksRef.current, "length", cursorStops.length);
    }, [cursorStops.length, linksRef]);
    // Move DOM focus with the cursor so Tab/Escape and screen readers track it.
    // `preventScroll` matches every other focus call in the rail: without it
    // Each arrow press can scroll the navigating list, visibly shifting every
    // Row's text.
    useEffect(() => {
      if (cursorIndex === undefined) {
        return;
      }

      linksRef.current[cursorIndex]?.focus({ preventScroll: true });
    }, [cursorIndex, cursorStops.length, linksRef]);
    // The stops rebuild when the order reconciles. Clamp a cursor left past the
    // End so it never points at a stop that no longer exists.
    if (cursorIndex !== undefined && cursorIndex >= cursorStops.length) {
      setCursorIndex(cursorStops.length - 1);
    }
  },
  useLandPendingMoveFocus = function useLandPendingMoveFocus({
    collections,
    focusRowAfterMove,
    pendingMoveFocusRef,
    showcases,
  }: {
    readonly collections: readonly DomainTypes.Collection[];
    readonly focusRowAfterMove: (
      scope: RowScope,
      rowId: number | string | undefined,
    ) => void;
    readonly pendingMoveFocusRef: { readonly current: RowTarget | undefined };
    readonly showcases: readonly DomainTypes.Showcase[];
  }): void {
    const landPendingMoveFocus = useEffectEvent(() => {
      if (pendingMoveFocusRef.current === undefined) {
        return;
      }

      const moved = pendingMoveFocusRef.current;
      Reflect.set(pendingMoveFocusRef, "current", undefined);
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
    readonly handleCursorKey: (
      event: LockedDOMKeyboardEvent,
      isInSidebar: boolean,
    ) => void;
    readonly handleEscape: (
      event: LockedDOMKeyboardEvent,
      isInSidebar: boolean,
    ) => void;
    readonly handleJump: (direction: number) => boolean;
    readonly navRef: { readonly current: LockedHTMLElement | null };
  }): void {
    const handleSidebarKeyDown = useEffectEvent(
      (event: LockedDOMKeyboardEvent) => {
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
      },
    );

    useEffect(() => {
      addEventListener("keydown", handleSidebarKeyDown);
      return (): void => {
        removeEventListener("keydown", handleSidebarKeyDown);
      };
    }, []);
  },
  useDiscardPendingOnRoute = function useDiscardPendingOnRoute({
    discardPendingFor,
    pathname,
  }: {
    readonly discardPendingFor: (nextPath: string) => void;
    readonly pathname: string;
  }): void {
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
  useSidebarDragCleanup = function useSidebarDragCleanup({
    clearDrag,
    isDragActive,
    navRef,
  }: {
    readonly clearDrag: () => void;
    readonly isDragActive: boolean;
    readonly navRef: { readonly current: LockedHTMLElement | null };
  }): void {
    // A click outside the rail ends a drag that is still in flight (for example
    // After the gesture was cancelled by the browser, or after a pointer left
    // And clicked back on the page). A drop or Escape clear it too; hovering out
    // Never does.
    const handlePointerDown = useEffectEvent((event: LockedDOMPointerEvent) => {
      if (
        !(event.target instanceof Node) ||
        navRef.current?.contains(event.target) !== true
      ) {
        clearDrag();
      }
    });

    useEffect(() => {
      if (isDragActive) {
        document.addEventListener("pointerdown", handlePointerDown, {
          capture: true,
        });
      }

      return (): void => {
        document.removeEventListener("pointerdown", handlePointerDown, true);
      };
    }, [isDragActive]);
  },
  sidebarControllerEffectsModule = {
    useDiscardPendingOnRoute,
    useLandPendingMoveFocus,
    useSidebarCursorEffects,
    useSidebarDragCleanup,
    useSidebarKeyDown,
  };

export default sidebarControllerEffectsModule;
