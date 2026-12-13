import { SHIFT_ARROW_DIRECTIONS } from "./sidebarModel";

export type SidebarKeyCommand =
  | "none"
  | "open"
  | "jump-down"
  | "jump-up"
  | "next"
  | "previous"
  | "first"
  | "last"
  | "activate";

interface SidebarKeyState {
  cursorOpen: boolean;
  inSidebar: boolean;
}

// Shift is part of Shift+Tab and the Shift+↑/↓ row jump, which the rail
// handles; every other shifted key is left to the browser.
export function shouldIgnoreSidebarKey(event: KeyboardEvent): boolean {
  const jump = event.shiftKey
    ? SHIFT_ARROW_DIRECTIONS[event.key] != null
    : true;

  return (
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    (event.shiftKey && event.key !== "Tab" && !jump)
  );
}

export function shiftArrowDirection(event: KeyboardEvent): number | null {
  return event.shiftKey ? (SHIFT_ARROW_DIRECTIONS[event.key] ?? null) : null;
}

// What a key means to the rail, given where focus sits. Escape is handled
// before this because it can both end a drag and close the cursor.
export function sidebarKeyCommand(
  event: KeyboardEvent,
  { cursorOpen, inSidebar }: SidebarKeyState,
): SidebarKeyCommand {
  if (!inSidebar) {
    // "b" opens the rail from anywhere: table rows, the selection actions
    // bar, buttons, links. Text-entry controls keep it for typing, and modal
    // surfaces (dialogs, the Note editor, the Note slideshow) own their keys
    // until dismissed. That check belongs to the caller, which can see focus.
    return event.key === "b" ? "open" : "none";
  }

  // Tab only takes over once the cursor is active ("b" opened the rail);
  // otherwise it keeps its native tab order. With the cursor on, Tab mirrors
  // the arrows and wraps off the ends, so Escape is the way out.
  const tabActive = event.key === "Tab" && cursorOpen;

  if (event.key === "ArrowDown" || event.key === "j" || (tabActive && !event.shiftKey)) {
    return "next";
  }

  if (event.key === "ArrowUp" || event.key === "k" || (tabActive && event.shiftKey)) {
    return "previous";
  }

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
}
