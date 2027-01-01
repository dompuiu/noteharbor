"use no memo";

import type { CursorStop, RowScope, RowTarget } from "./sidebar-model";
import { useEffect, useEffectEvent } from "react";
import type DomainTypes from "../types/domain";
import editableElementModule from "./editable-element";
import sidebarCursorStopsModule from "./sidebar-cursor-stops";
import sidebarKeysModule from "./sidebar-keys";

interface SidebarCursorEffectsOptions {
  readonly cursorIndex: number | undefined;
  readonly cursorStops: readonly CursorStop[];
  readonly linksRef: {
    readonly current: readonly (LockedHTMLElement | null)[];
  };
  readonly setCursorIndex: (value: number | undefined) => void;
}

interface LandPendingMoveFocusOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly focusRowAfterMove: (
    scope: RowScope,
    rowId: number | string | undefined,
  ) => void;
  readonly pendingMoveFocusRef: { readonly current: RowTarget | undefined };
  readonly showcases: readonly DomainTypes.Showcase[];
}

interface SidebarKeyDownOptions {
  readonly canEnterFromHover: boolean;
  readonly clearHoverFocused: () => void;
  readonly enterFromHover: () => void;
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
}

interface SidebarDragCleanupOptions {
  readonly clearDrag: () => void;
  readonly isDragActive: boolean;
  readonly navRef: { readonly current: LockedHTMLElement | null };
}

const { ownsPrintableShortcut } = editableElementModule,
  { isSidebarHoverEntryKey, shouldIgnoreSidebarKey } = sidebarKeysModule,
  { doesHandleSidebarArrow, hasActiveMoveButtonForStop } =
    sidebarCursorStopsModule,
  landPendingMoveFocus = function landPendingMoveFocus(
    options: LandPendingMoveFocusOptions,
  ): void {
    if (options.pendingMoveFocusRef.current === undefined) {
      return;
    }
    const moved = options.pendingMoveFocusRef.current;

    Reflect.set(options.pendingMoveFocusRef, "current", undefined);
    options.focusRowAfterMove(moved.scope, moved.id);
  },
  isSidebarEventTarget = function isSidebarEventTarget(
    event: LockedDOMKeyboardEvent,
    navReference: { readonly current: LockedHTMLElement | null },
  ): boolean {
    return (
      event.target instanceof Node &&
      Boolean(navReference.current?.contains(event.target))
    );
  },
  doesHandleSidebarArrowKey = function doesHandleSidebarArrowKey(
    options: SidebarKeyDownOptions,
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ): boolean {
    return doesHandleSidebarArrow({
      event,
      handleJump: options.handleJump,
      inSidebar: isInSidebar,
    });
  },
  shouldEnterFromHover = function shouldEnterFromHover(
    options: SidebarKeyDownOptions,
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ): boolean {
    return (
      !isInSidebar &&
      options.canEnterFromHover &&
      isSidebarHoverEntryKey(event) &&
      !ownsPrintableShortcut(document.activeElement ?? undefined)
    );
  },
  handleRemainingSidebarKey = function handleRemainingSidebarKey(
    options: SidebarKeyDownOptions,
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ): void {
    if (event.key === "Escape") {
      options.handleEscape(event, isInSidebar);
      return;
    }
    if (doesHandleSidebarArrowKey(options, event, isInSidebar)) {
      return;
    }
    options.handleCursorKey(event, isInSidebar);
  },
  handleSidebarKeyDownEvent = function handleSidebarKeyDownEvent(
    options: SidebarKeyDownOptions,
    event: LockedDOMKeyboardEvent,
  ): void {
    if (shouldIgnoreSidebarKey(event)) {
      return;
    }
    const isInSidebar = isSidebarEventTarget(event, options.navRef);
    if (isInSidebar) {
      options.clearHoverFocused();
    }
    if (shouldEnterFromHover(options, event, isInSidebar)) {
      event.preventDefault();
      options.enterFromHover();
      return;
    }
    handleRemainingSidebarKey(options, event, isInSidebar);
  },
  focusCursorLink = function focusCursorLink(
    cursorIndex: number | undefined,
    linksReference: {
      readonly current: readonly (LockedHTMLElement | null)[];
    },
  ): void {
    if (cursorIndex === undefined) {
      return;
    }
    const link = linksReference.current[cursorIndex];
    if (hasActiveMoveButtonForStop(link)) {
      return;
    }
    link?.focus({ preventScroll: true });
  },
  // Move DOM focus with the cursor so Tab/Escape and screen readers track it.
  // `preventScroll` matches every other focus call in the rail: without it
  // Each arrow press can scroll the navigating list, visibly shifting every
  // Row's text. The stops rebuild when the order reconciles. Clamp a cursor left
  // Past the end so it never points at a stop that no longer exists.
  useSidebarCursorEffects = function useSidebarCursorEffects(
    options: SidebarCursorEffectsOptions,
  ): void {
    const { cursorIndex, cursorStops, linksRef, setCursorIndex } = options;

    useEffect(() => {
      Reflect.set(linksRef.current, "length", cursorStops.length);
    }, [cursorStops.length, linksRef]);
    useEffect(() => {
      focusCursorLink(cursorIndex, linksRef);
    }, [cursorIndex, cursorStops.length, linksRef]);
    if (cursorIndex !== undefined && cursorIndex >= cursorStops.length) {
      setCursorIndex(cursorStops.length - 1);
    }
  },
  // After a move lands, focus follows the moved row's link in its new place.
  // The effect runs when the provider's order reconciles; a failure clears
  // The parked row and reports instead.
  useLandPendingMoveFocus = function useLandPendingMoveFocus(
    options: LandPendingMoveFocusOptions,
  ): void {
    const applyPendingMoveFocus = useEffectEvent(() => {
      landPendingMoveFocus(options);
    });

    useEffect(() => {
      applyPendingMoveFocus();
    }, [options.collections, options.showcases]);
  },
  useSidebarKeyDown = function useSidebarKeyDown(
    options: SidebarKeyDownOptions,
  ): void {
    const handleKeyDown = useEffectEvent(
      (event: LockedDOMKeyboardEvent): void => {
        handleSidebarKeyDownEvent(options, event);
      },
    );

    useEffect(() => {
      addEventListener("keydown", handleKeyDown);
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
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
  doesPointerMissRail = function doesPointerMissRail(
    options: SidebarDragCleanupOptions,
    event: LockedDOMPointerEvent,
  ): boolean {
    if (!(event.target instanceof Node)) {
      return true;
    }
    return options.navRef.current?.contains(event.target) !== true;
  },
  // A click outside the rail ends a drag that is still in flight (for example
  // After the gesture was cancelled by the browser, or after a pointer left
  // And clicked back on the page). A drop or Escape clear it too; hovering out
  // Never does.
  handleDragCleanupPointerDown = function handleDragCleanupPointerDown(
    options: SidebarDragCleanupOptions,
    event: LockedDOMPointerEvent,
  ): void {
    if (doesPointerMissRail(options, event)) {
      options.clearDrag();
    }
  },
  useSidebarDragCleanup = function useSidebarDragCleanup(
    options: SidebarDragCleanupOptions,
  ): void {
    const { isDragActive } = options,
      handlePointerDown = useEffectEvent(
        (event: LockedDOMPointerEvent): void => {
          handleDragCleanupPointerDown(options, event);
        },
      );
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
