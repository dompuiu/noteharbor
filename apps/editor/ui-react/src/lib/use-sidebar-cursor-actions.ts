import { type Dispatch, type SetStateAction, useRef } from "react";
import sidebarModelModule, {
  type CursorStop,
  type SidebarItem,
} from "./sidebar-model";
import type { NavigateFunction } from "react-router-dom";
import sidebarCursorStopsModule from "./sidebar-cursor-stops";
import sidebarFocusModule from "./sidebar-focus";
import sidebarKeysModule from "./sidebar-keys";

const {
    cursorStepFor,
    handleOpenKey,
    handleRemainingCursorKey,
    steppedCursorIndex,
  } = sidebarCursorStopsModule,
  { doesRestoreReturnFocus, focusPageFallback, isPageFocus, takeReturnFocus } =
    sidebarFocusModule,
  { sidebarKeyCommand } = sidebarKeysModule,
  { activeStopIndex, stopIndexForRow } = sidebarModelModule,
  // The rail's keyboard cursor: open and leave focus, walk stops, and hand
  // Link clicks and row moves back to the opener.
  useSidebarCursorActions = function useSidebarCursorActions({
    cursorIndex,
    cursorStops,
    discardPendingFor,
    linksRef,
    navRef,
    navigate,
    pageFocusRef,
    pathname,
    runNewAction,
    setCursorIndex,
    togglePinned,
  }: {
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
    readonly togglePinned: () => void;
  }): {
    focusRowAfterMove: (
      scope: "collection" | "showcase",
      rowId: number | string | undefined,
    ) => void;
    handleCursorKey: (
      event: LockedDOMKeyboardEvent,
      isInSidebar: boolean,
    ) => void;
    handleLinkClick: (to: string) => void;
    leaveCursor: (options?: { readonly restoreFocus?: boolean }) => void;
  } {
    // The control that held focus when "b" opened the rail. Escape hands focus
    // Back to it so opening the menu never loses the page's place, whether that
    // Was a table row, the selection bar, or another control.
    const returnFocusReference = useRef<LockedHTMLElement | undefined>(
      undefined,
    );

    {
      // Leaving the rail hands focus back to the control that opened it when
      // There is one still on the page (a table row, the selection bar, a button),
      // So the page keeps its place. Otherwise focus falls to the shell's inert
      // Focus anchor at the top of <main>, which keeps Tab inside the page rather
      // Than on <body>.
      const leaveCursor = function leaveCursor({
          restoreFocus = false,
        }: { readonly restoreFocus?: boolean } = {}): void {
          setCursorIndex(undefined);
          const returnFocus = takeReturnFocus(
            restoreFocus,
            returnFocusReference,
          );
          if (returnFocus && doesRestoreReturnFocus(returnFocus)) {
            return;
          }
          focusPageFallback(pageFocusRef);
        },
        openCursor = function openCursor(): void {
          const active = document.activeElement;
          if (isPageFocus(active, navRef.current)) {
            returnFocusReference.current = active;
          } else {
            returnFocusReference.current = undefined;
          }

          navRef.current?.focus({ preventScroll: true });

          if (cursorIndex !== undefined) {
            return;
          }

          setCursorIndex(activeStopIndex(cursorStops, pathname));
        },
        activateItemStop = function activateItemStop(
          item: SidebarItem | undefined,
        ): void {
          if (item?.type === "action") {
            runNewAction(item.actionKind);
            return;
          }

          if (item?.to === undefined || item.to === "") {
            return;
          }

          discardPendingFor(item.to);
          void navigate(item.to);
        },
        // Land focus on a row's link by its own id, in whichever place it now sits.
        // In cursor mode the cursor index moves; in native Tab mode focus is handed
        // Directly without claiming the cursor.
        focusRowAfterMove = function focusRowAfterMove(
          scope: "collection" | "showcase",
          rowId: number | string | undefined,
        ): void {
          const nextIndex = stopIndexForRow(cursorStops, scope, rowId);

          if (nextIndex < 0) {
            return;
          }

          if (cursorIndex === undefined) {
            linksRef.current[nextIndex]?.focus({ preventScroll: true });
            return;
          }

          if (nextIndex !== cursorIndex) {
            setCursorIndex(nextIndex);
          }
        },
        stepCursor = function stepCursor(
          command: "next" | "previous" | "first" | "last",
        ): void {
          if (command === "first") {
            setCursorIndex(0);
            return;
          }

          if (command === "last") {
            setCursorIndex(cursorStops.length - 1);
            return;
          }

          const count = cursorStops.length;

          setCursorIndex((current) =>
            steppedCursorIndex(current, cursorStepFor(command), count),
          );
        },
        activateCursorStop = function activateCursorStop(): void {
          if (cursorIndex === undefined) {
            return;
          }

          const stop = cursorStops.at(cursorIndex);

          if (stop?.kind === "pin") {
            togglePinned();
            return;
          }

          activateItemStop(stop?.item);
        },
        handleCursorKey = function handleCursorKey(
          event: LockedDOMKeyboardEvent,
          isInSidebar: boolean,
        ): void {
          const command = sidebarKeyCommand(event, {
            cursorOpen: cursorIndex !== undefined,
            inSidebar: isInSidebar,
          });

          if (command === "open") {
            // Text-entry controls keep the letter for typing.
            handleOpenKey(event, openCursor);
            return;
          }

          handleRemainingCursorKey({
            activateCursorStop,
            command,
            event,
            stepCursor,
          });
        },
        handleLinkClick = function handleLinkClick(to: string): void {
          // A click means "I'm leaving the rail". The browser focuses a clicked
          // Link, so without this the collapsed rail would keep keyboard focus and
          // Claim the arrow keys. Hand focus to the page. Leaving a draft route
          // Discards a not-yet-saved row so it never lingers, and the discard says
          // So rather than vanishing wordlessly.
          discardPendingFor(to);
          leaveCursor();
        };

      return {
        focusRowAfterMove,
        handleCursorKey,
        handleLinkClick,
        leaveCursor,
      };
    }
  };

export default useSidebarCursorActions;
