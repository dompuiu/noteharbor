import sidebarModelModule, {
  type CursorItemStop,
  type CursorStop,
  type SidebarItem,
} from "./sidebar-model";
import sidebarCursorStopsModule from "./sidebar-cursor-stops";

const { isReorderableItem } = sidebarModelModule,
  { stopFromActiveElement, stopFromCursorIndex } = sidebarCursorStopsModule,
  // The keyboard's drag and reorder shortcuts: Escape ends a drag or closes
  // The cursor; Shift+↑/↓ jumps the focused row to its group's edge.
  useSidebarKeyboardActions = function useSidebarKeyboardActions({
    clearDrag,
    cursorIndex,
    cursorStops,
    isDragActive,
    leaveCursor,
    moveRow,
    navRef,
  }: {
    readonly clearDrag: () => void;
    readonly cursorIndex: number | undefined;
    readonly cursorStops: readonly CursorStop[];
    readonly isDragActive: boolean;
    readonly leaveCursor: (options?: {
      readonly restoreFocus?: boolean;
    }) => void;
    readonly moveRow: (
      item: SidebarItem,
      direction: number,
      { jump }?: { readonly jump?: boolean },
    ) => Promise<void>;
    readonly navRef: { readonly current: LockedHTMLElement | null };
  }): {
    doesHandleJump: (direction: number) => boolean;
    handleEscape: (event: LockedDOMKeyboardEvent, isInSidebar: boolean) => void;
  } {
    const keyboardReorderStop = function keyboardReorderStop():
        | CursorItemStop
        | undefined {
        if (cursorIndex !== undefined) {
          return stopFromCursorIndex(cursorStops, cursorIndex);
        }
        return stopFromActiveElement(cursorStops, navRef);
      },
      handleEscape = function handleEscape(
        event: LockedDOMKeyboardEvent,
        isInSidebar: boolean,
      ): void {
        // Escape ends a drag even when the pointer started it and focus never
        // Entered the rail. When a keyboard cursor is also open, the same press
        // Closes it and hands focus back to the opener.
        if (isDragActive) {
          event.preventDefault();
          clearDrag();

          if (!isInSidebar || cursorIndex === undefined) {
            return;
          }
        }

        if (!isInSidebar) {
          return;
        }

        event.preventDefault();
        leaveCursor({ restoreFocus: true });
      },
      doesHandleJump = function doesHandleJump(direction: number): boolean {
        // Shift+↑/↓ jumps the focused row to the top or bottom of its group,
        // Beside the 24px Move up/down buttons that step one place at a time.
        // Rows that cannot reorder keep the browser's own shifted-key behavior.
        const stop = keyboardReorderStop();

        if (!stop || !isReorderableItem(stop.item)) {
          return false;
        }

        void moveRow(stop.item, direction, { jump: true });
        return true;
      };

    return { doesHandleJump, handleEscape };
  };

export default useSidebarKeyboardActions;
