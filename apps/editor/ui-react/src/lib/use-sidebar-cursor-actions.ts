/* oxlint-disable eslint/max-lines -- Sidebar cursor actions keep open, leave, and hover-focus transitions beside their shared focus references. */
import { type Dispatch, type SetStateAction, useRef } from "react";
import sidebarModelModule, {
  type CursorStop,
  type SidebarItem,
} from "./sidebar-model";
import type { NavigateFunction } from "react-router-dom";
import sidebarCursorStopsModule from "./sidebar-cursor-stops";
import sidebarFocusModule from "./sidebar-focus";
import sidebarKeysModule from "./sidebar-keys";
import sidebarRowTabModule from "./sidebar-row-tab";

interface UseSidebarCursorActionsOptions {
  readonly cursorIndex: number | undefined;
  readonly cursorStops: readonly CursorStop[];
  readonly discardPendingFor: (nextPath: string) => void;
  readonly linksRef: {
    readonly current: readonly (LockedHTMLElement | null)[];
  };
  readonly navRef: { readonly current: LockedHTMLElement | null };
  readonly navigate: NavigateFunction;
  readonly pageFocusRef:
    | LockedReferenceObject<LockedHTMLElement | null>
    | undefined;
  readonly pathname: string;
  readonly runNewAction: (actionKind: SidebarItem["actionKind"]) => void;
  readonly setCursorIndex: Dispatch<SetStateAction<number | undefined>>;
  readonly setHoverFocused: Dispatch<SetStateAction<boolean>>;
  readonly togglePinned: () => void;
}

interface SidebarCursorContext extends UseSidebarCursorActionsOptions {
  readonly returnFocusReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
}

interface SidebarCursorActionResult {
  readonly focusRowAfterMove: (
    scope: "collection" | "showcase",
    rowId: number | string | undefined,
  ) => void;
  readonly handleCursorKey: (
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ) => void;
  readonly handleLinkClick: (to: string) => void;
  readonly focusFromHover: () => void;
  readonly leaveCursor: (options?: { readonly restoreFocus?: boolean }) => void;
  readonly openCursor: () => void;
}

const {
    activeSidebarMoveButton,
    cursorStepFor,
    handleOpenKey,
    handleRemainingCursorKey,
    steppedCursorIndex,
  } = sidebarCursorStopsModule,
  { doesRestoreReturnFocus, focusPageFallback, isPageFocus, takeReturnFocus } =
    sidebarFocusModule,
  { sidebarKeyCommand } = sidebarKeysModule,
  { doesHandleSidebarRowTab } = sidebarRowTabModule,
  { activeStopIndex, stopIndexForRow } = sidebarModelModule,
  // Leaving the rail hands focus back to the control that opened it when there
  // Is one still on the page (a table row, the selection bar, a button), so the
  // Page keeps its place. Otherwise focus falls to the shell's inert focus
  // Anchor at the top of <main>, which keeps Tab inside the page rather than
  // On <body>.
  leaveCursor = function leaveCursor(
    context: Readonly<SidebarCursorContext>,
    { restoreFocus = false }: { readonly restoreFocus?: boolean } = {},
  ): void {
    context.setHoverFocused(false);
    context.setCursorIndex(undefined);
    const returnFocus = takeReturnFocus(
      restoreFocus,
      context.returnFocusReference,
    );
    if (returnFocus && doesRestoreReturnFocus(returnFocus)) {
      return;
    }
    focusPageFallback(context.pageFocusRef);
  },
  focusedStopIndex = function focusedStopIndex(): number {
    const active = document.activeElement;
    if (
      !(active instanceof HTMLElement) ||
      !active.matches(".sidebar-link, .sidebar-pin")
    ) {
      return -1;
    }
    {
      const index = Number(active.dataset.sidebarIndex);
      if (!Number.isInteger(index)) {
        return -1;
      }
      return index;
    }
  },
  focusFromHover = function focusFromHover(
    context: Readonly<SidebarCursorContext>,
  ): void {
    const active = document.activeElement,
      index = activeStopIndex(context.cursorStops, context.pathname),
      link = context.linksRef.current[index];
    if (isPageFocus(active, context.navRef.current)) {
      Reflect.set(context.returnFocusReference, "current", active);
    } else {
      Reflect.set(context.returnFocusReference, "current", undefined);
    }
    context.setHoverFocused(true);
    if (link) {
      link.focus({ preventScroll: true });
      return;
    }
    context.navRef.current?.focus({ preventScroll: true });
  },
  openCursor = function openCursor(
    context: Readonly<SidebarCursorContext>,
  ): void {
    const active = document.activeElement;
    context.setHoverFocused(false);
    if (isPageFocus(active, context.navRef.current)) {
      Reflect.set(context.returnFocusReference, "current", active);
    } else {
      Reflect.set(context.returnFocusReference, "current", undefined);
    }
    context.navRef.current?.focus({ preventScroll: true });
    if (context.cursorIndex !== undefined) {
      return;
    }
    context.setCursorIndex(
      activeStopIndex(context.cursorStops, context.pathname),
    );
  },
  activateItemStop = function activateItemStop(
    context: Readonly<SidebarCursorContext>,
    item: SidebarItem | undefined,
  ): void {
    if (item?.type === "action") {
      context.runNewAction(item.actionKind);
      return;
    }
    if (item?.to === undefined || item.to === "") {
      return;
    }
    context.discardPendingFor(item.to);
    void context.navigate(item.to);
  },
  // Land focus on a row's link by its own id, in whichever place it now sits.
  // In cursor mode the cursor index moves; in native Tab mode focus is handed
  // Directly without claiming the cursor.
  focusRowAfterMove = function focusRowAfterMove(
    context: Readonly<SidebarCursorContext>,
    scope: "collection" | "showcase",
    rowId: number | string | undefined,
  ): void {
    const nextIndex = stopIndexForRow(context.cursorStops, scope, rowId);
    if (nextIndex < 0) {
      return;
    }
    if (context.cursorIndex === undefined) {
      context.linksRef.current[nextIndex]?.focus({ preventScroll: true });
      return;
    }
    if (nextIndex !== context.cursorIndex) {
      context.setCursorIndex(nextIndex);
    }
  },
  nextIndex = function nextIndex(
    context: Readonly<SidebarCursorContext>,
    command: "next" | "previous",
    current: number | undefined,
  ): number {
    const count = context.cursorStops.length,
      step = cursorStepFor(command);
    if (current !== undefined) {
      return steppedCursorIndex(current, step, count);
    }
    {
      const focused = focusedStopIndex();
      if (focused === -1) {
        return 0;
      }
      return (focused + step + count) % count;
    }
  },
  stepCursor = function stepCursor(
    context: Readonly<SidebarCursorContext>,
    command: "next" | "previous" | "first" | "last",
  ): void {
    if (command === "first") {
      context.setCursorIndex(0);
      return;
    }
    if (command === "last") {
      context.setCursorIndex(context.cursorStops.length - 1);
      return;
    }
    context.setCursorIndex((current) => nextIndex(context, command, current));
  },
  doesHandleTabFor = function doesHandleTabFor(
    context: Readonly<SidebarCursorContext>,
    direction: number,
  ): boolean {
    return doesHandleSidebarRowTab({
      cursorIndex: context.cursorIndex,
      cursorStops: context.cursorStops,
      direction,
      links: context.linksRef.current,
      setCursorIndex: context.setCursorIndex,
      stepCursor: (step): void => {
        stepCursor(context, step);
      },
    });
  },
  activateCursorStop = function activateCursorStop(
    context: Readonly<SidebarCursorContext>,
  ): void {
    if (context.cursorIndex === undefined) {
      return;
    }
    const stop = context.cursorStops.at(context.cursorIndex);
    if (stop?.kind === "pin") {
      context.togglePinned();
      return;
    }
    activateItemStop(context, stop?.item);
  },
  createCursorKeyOptions = function createCursorKeyOptions(
    context: Readonly<SidebarCursorContext>,
    command: Exclude<
      ReturnType<typeof sidebarKeyCommand>,
      "open" | "tab-next" | "tab-previous"
    >,
    event: LockedDOMKeyboardEvent,
  ): Parameters<typeof handleRemainingCursorKey>[0] {
    return {
      activateCursorStop: (): void => {
        activateCursorStop(context);
      },
      command,
      event,
      stepCursor: (step): void => {
        stepCursor(context, step);
      },
    };
  },
  isMoveButtonActivation = function isMoveButtonActivation(
    command: ReturnType<typeof sidebarKeyCommand>,
  ): boolean {
    return (
      command === "activate" &&
      activeSidebarMoveButton(document.activeElement) !== undefined
    );
  },
  handleTabCommand = function handleTabCommand(
    context: Readonly<SidebarCursorContext>,
    command: "tab-next" | "tab-previous",
    event: LockedDOMKeyboardEvent,
  ): void {
    event.preventDefault();
    let direction = -1;
    if (command === "tab-next") {
      direction = 1;
    }
    if (doesHandleTabFor(context, direction)) {
      return;
    }
    if (direction > 0) {
      stepCursor(context, "next");
      return;
    }
    stepCursor(context, "previous");
  },
  // Text-entry controls keep the letter for typing.
  handleCursorKeyCommand = function handleCursorKeyCommand(
    context: Readonly<SidebarCursorContext>,
    command: ReturnType<typeof sidebarKeyCommand>,
    event: LockedDOMKeyboardEvent,
  ): void {
    if (command === "open") {
      handleOpenKey(event, (): void => {
        openCursor(context);
      });
      return;
    }
    if (isMoveButtonActivation(command)) {
      return;
    }
    if (command === "tab-next" || command === "tab-previous") {
      handleTabCommand(context, command, event);
      return;
    }
    handleRemainingCursorKey(createCursorKeyOptions(context, command, event));
  },
  handleCursorKey = function handleCursorKey(
    context: Readonly<SidebarCursorContext>,
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ): void {
    const command = sidebarKeyCommand(event, {
      cursorOpen: context.cursorIndex !== undefined,
      inSidebar: isInSidebar,
    });
    handleCursorKeyCommand(context, command, event);
  },
  // A click means "I'm leaving the rail". The browser focuses a clicked link, so
  // Without this the collapsed rail would keep keyboard focus and claim the
  // Arrow keys. Hand focus to the page. Leaving a draft route discards a
  // Not-yet-saved row and says so rather than vanishing wordlessly.
  handleLinkClick = function handleLinkClick(
    context: Readonly<SidebarCursorContext>,
    to: string,
  ): void {
    context.discardPendingFor(to);
    leaveCursor(context);
  },
  useSidebarCursorHandlers = function useSidebarCursorHandlers(
    context: Readonly<SidebarCursorContext>,
  ): SidebarCursorActionResult {
    return {
      focusFromHover: focusFromHover.bind(undefined, context),
      focusRowAfterMove: (scope, rowId): void => {
        focusRowAfterMove(context, scope, rowId);
      },
      handleCursorKey: (event, isInSidebar): void => {
        handleCursorKey(context, event, isInSidebar);
      },
      handleLinkClick: (to): void => {
        handleLinkClick(context, to);
      },
      leaveCursor: (options): void => {
        leaveCursor(context, options);
      },
      openCursor: openCursor.bind(undefined, context),
    };
  },
  // The rail's keyboard cursor: open and leave focus, walk stops, and hand
  // Link clicks and row moves back to the opener.
  useSidebarCursorActions = function useSidebarCursorActions(
    options: Readonly<UseSidebarCursorActionsOptions>,
  ): SidebarCursorActionResult {
    // The control that held focus when "b" opened the rail. Escape hands focus
    // Back to it so opening the menu never loses the page's place, whether that
    // Was a table row, the selection bar, or another control.
    const returnFocusReference = useRef<LockedHTMLElement | undefined>(
        undefined,
      ),
      context: SidebarCursorContext = { ...options, returnFocusReference };
    return useSidebarCursorHandlers(context);
  };

export default useSidebarCursorActions;
