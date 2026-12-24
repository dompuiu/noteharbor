import sidebarModelModule, {
  type CursorItemStop,
  type CursorStop,
  type SidebarItem,
} from "./sidebar-model";
import sidebarCursorStopsModule from "./sidebar-cursor-stops";

interface UseSidebarKeyboardActionsOptions {
  readonly clearDrag: () => void;
  readonly cursorIndex: number | undefined;
  readonly cursorStops: readonly CursorStop[];
  readonly isDragActive: boolean;
  readonly leaveCursor: (options?: { readonly restoreFocus?: boolean }) => void;
  readonly moveRow: (
    item: SidebarItem,
    direction: number,
    { jump }?: { readonly jump?: boolean },
  ) => Promise<void>;
  readonly navRef: { readonly current: LockedHTMLElement | null };
}

interface SidebarKeyboardActionsResult {
  readonly doesHandleJump: (direction: number) => boolean;
  readonly handleEscape: (
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ) => void;
}

const { isReorderableItem } = sidebarModelModule,
  { stopFromActiveElement, stopFromCursorIndex } = sidebarCursorStopsModule,
  keyboardReorderStop = function keyboardReorderStop(
    options: UseSidebarKeyboardActionsOptions,
  ): CursorItemStop | undefined {
    if (options.cursorIndex !== undefined) {
      return stopFromCursorIndex(options.cursorStops, options.cursorIndex);
    }
    return stopFromActiveElement(options.cursorStops, options.navRef);
  },
  // Escape ends a drag even when the pointer started it and focus never
  // Entered the rail. When a keyboard cursor is also open, the same press
  // Closes it and hands focus back to the opener.
  handleEscapeFor = function handleEscapeFor(
    options: UseSidebarKeyboardActionsOptions,
    event: LockedDOMKeyboardEvent,
    isInSidebar: boolean,
  ): void {
    if (options.isDragActive) {
      event.preventDefault();
      options.clearDrag();
      if (!isInSidebar || options.cursorIndex === undefined) {
        return;
      }
    }
    if (!isInSidebar) {
      return;
    }
    event.preventDefault();
    options.leaveCursor({ restoreFocus: true });
  },
  // Shift+↑/↓ jumps the focused row to the top or bottom of its group,
  // Beside the 24px Move up/down buttons that step one place at a time.
  // Rows that cannot reorder keep the browser's own shifted-key behavior.
  doesHandleJumpFor = function doesHandleJumpFor(
    options: UseSidebarKeyboardActionsOptions,
    direction: number,
  ): boolean {
    const stop = keyboardReorderStop(options);
    if (!stop || !isReorderableItem(stop.item)) {
      return false;
    }
    void options.moveRow(stop.item, direction, { jump: true });
    return true;
  },
  // The keyboard's drag and reorder shortcuts: Escape ends a drag or closes
  // The cursor; Shift+↑/↓ jumps the focused row to its group's edge.
  useSidebarKeyboardActions = function useSidebarKeyboardActions(
    options: UseSidebarKeyboardActionsOptions,
  ): SidebarKeyboardActionsResult {
    return {
      doesHandleJump: doesHandleJumpFor.bind(undefined, options),
      handleEscape: handleEscapeFor.bind(undefined, options),
    };
  };

export default useSidebarKeyboardActions;
