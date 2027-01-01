/* oxlint-disable eslint/capitalized-comments -- jscpd markers wrap the React-parity keyboard helpers. */
// Solid port mirrors the React sidebar key helpers for behavior parity; jscpd skips the marked cross-app duplicate blocks.
/* jscpd:ignore-start */
// Shift+↑/↓ jumps a reorderable row to the matching edge of its group.
const SHIFT_ARROW_DIRECTIONS: Record<string, number> = {
    ArrowDown: 1,
    ArrowUp: -1,
  },
  outsideSidebarCommand = function outsideSidebarCommand(
    event: LockedDOMKeyboardEvent,
  ): SidebarKeyCommand {
    // "b" opens the rail from anywhere: table rows, the selection actions
    // Bar, buttons, links. Text-entry controls keep it for typing, and modal
    // Surfaces (dialogs, the Note editor, the Note slideshow) own their keys
    // Until dismissed. That check belongs to the caller, which can see focus.
    if (event.key === "b") {
      return "open";
    }
    return "none";
  },
  remainingSidebarCommand = function remainingSidebarCommand(
    event: LockedDOMKeyboardEvent,
  ): SidebarKeyCommand {
    if (event.key === "Home") {
      return "first";
    }
    if (event.key === "End") {
      return "last";
    }
    if (event.key === "Enter" || event.key === " ") {
      return "activate";
    }
    return "none";
  },
  isNextKey = function isNextKey(event: LockedDOMKeyboardEvent): boolean {
    return event.key === "ArrowDown" || event.key === "j";
  },
  isPreviousKey = function isPreviousKey(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return event.key === "ArrowUp" || event.key === "k";
  },
  tabCommand = function tabCommand(
    event: LockedDOMKeyboardEvent,
    isCursorOpen: boolean,
  ): SidebarKeyCommand | undefined {
    if (event.key !== "Tab" || !isCursorOpen) {
      return undefined;
    }
    if (event.shiftKey) {
      return "tab-previous";
    }
    return "tab-next";
  },
  insideSidebarCommand = function insideSidebarCommand(
    event: LockedDOMKeyboardEvent,
    isCursorOpen: boolean,
  ): SidebarKeyCommand {
    // Tab only takes over once the cursor is active ("b" opened the rail);
    // Otherwise it keeps its native tab order. With the cursor on, Tab first
    // Visits a row's move arrows and then wraps off the ends, so Escape is the
    // Way out.
    const tabCommandValue = tabCommand(event, isCursorOpen);
    if (tabCommandValue !== undefined) {
      return tabCommandValue;
    }
    if (isNextKey(event)) {
      return "next";
    }
    if (isPreviousKey(event)) {
      return "previous";
    }
    return remainingSidebarCommand(event);
  },
  shiftArrowDirection = function shiftArrowDirection(
    event: LockedDOMKeyboardEvent,
  ): number | undefined {
    if (event.shiftKey) {
      return SHIFT_ARROW_DIRECTIONS[event.key] ?? undefined;
    }
    return undefined;
  },
  // Shift is part of Shift+Tab and the Shift+↑/↓ row jump, which the rail
  // Handles; every other shifted key is left to the browser.
  shouldIgnoreSidebarKey = function shouldIgnoreSidebarKey(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return true;
    }
    if (!event.shiftKey || event.key === "Tab") {
      return false;
    }
    return shiftArrowDirection(event) === undefined;
  },
  // What a key means to the rail, given where focus sits. Escape is handled
  // Before this because it can both end a drag and close the cursor, and a
  // Shift+arrow jump is resolved first because it is not a cursor move.
  sidebarKeyCommand = function sidebarKeyCommand(
    event: LockedDOMKeyboardEvent,
    { cursorOpen, inSidebar }: SidebarKeyState,
  ): SidebarKeyCommand {
    if (!inSidebar) {
      return outsideSidebarCommand(event);
    }
    return insideSidebarCommand(event, cursorOpen);
  },
  isSidebarHoverEntryKey = function isSidebarHoverEntryKey(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return ["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp", "Tab"].includes(
      event.key,
    );
  },
  sidebarKeysModule = {
    isSidebarHoverEntryKey,
    shiftArrowDirection,
    shouldIgnoreSidebarKey,
    sidebarKeyCommand,
  };

type SidebarKeyCommand =
  | "none"
  | "open"
  | "next"
  | "previous"
  | "first"
  | "last"
  | "activate"
  | "tab-next"
  | "tab-previous";

interface SidebarKeyState {
  readonly cursorOpen: boolean;
  readonly inSidebar: boolean;
}

export default sidebarKeysModule;
/* jscpd:ignore-end */
