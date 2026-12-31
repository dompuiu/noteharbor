/* oxlint-disable eslint/capitalized-comments, eslint/one-var -- Cursor stop helpers guard DOM lookups before reading dataset indexes. */
import type SidebarTypes from "../types/sidebar";

type CursorItemStop = SidebarTypes.CursorItemStop;
type CursorStop = SidebarTypes.CursorStop;

const itemStopFrom = function itemStopFrom(
    stop: CursorStop | undefined,
  ): CursorItemStop | undefined {
    if (stop?.kind === "item") {
      return stop;
    }
    return undefined;
  },
  stopFromCursorIndex = function stopFromCursorIndex(
    cursorStops: readonly CursorStop[],
    cursorIndex: number,
  ): CursorItemStop | undefined {
    return itemStopFrom(cursorStops.at(cursorIndex));
  },
  activeSidebarStopIndex = function activeSidebarStopIndex(
    active: LockedElement,
  ): number | undefined {
    const link = active.closest(".sidebar-row")?.querySelector(".sidebar-link");
    if (!(link instanceof HTMLElement)) {
      return undefined;
    }
    const index = Number(link.dataset.sidebarIndex),
      isIndexInteger = Number.isInteger(index);
    if (!isIndexInteger) {
      return undefined;
    }
    return index;
  },
  stopFromActiveElement = function stopFromActiveElement(
    cursorStops: readonly CursorStop[],
    navReference: Readonly<{ current: LockedHTMLElement | undefined }>,
  ): CursorItemStop | undefined {
    const active = document.activeElement;
    if (
      !(active instanceof Element) ||
      navReference.current?.contains(active) !== true
    ) {
      return undefined;
    }
    const index = activeSidebarStopIndex(active);
    if (index === undefined) {
      return undefined;
    }
    return itemStopFrom(cursorStops[index]);
  },
  /* jscpd:ignore-start */
  // Solid port mirrors the React sidebar row-tab focus helpers for behavior parity; jscpd skips the marked cross-app duplicate block.
  enabledMoveButtonsForStop = function enabledMoveButtonsForStop(
    stopElement: LockedElement | null | undefined,
  ): readonly LockedHTMLElement[] {
    const row = stopElement?.closest(".sidebar-row");
    if (!row) {
      return [];
    }
    const buttons: LockedHTMLElement[] = [];
    for (const button of row.querySelectorAll(
      "button.sidebar-move-button:not(:disabled)",
    )) {
      if (button instanceof HTMLElement) {
        buttons.push(button);
      }
    }
    return buttons;
  },
  activeSidebarMoveButton = function activeSidebarMoveButton(
    active: LockedElement | null | undefined,
  ): LockedHTMLElement | undefined {
    if (
      active instanceof HTMLElement &&
      active.matches("button.sidebar-move-button")
    ) {
      return active;
    }
    return undefined;
  },
  hasActiveMoveButtonForStop = function hasActiveMoveButtonForStop(
    stopElement: LockedElement | null | undefined,
  ): boolean {
    const stopRow = stopElement?.closest(".sidebar-row"),
      activeButton = activeSidebarMoveButton(document.activeElement);
    if (!stopRow || !activeButton) {
      return false;
    }
    return activeButton.closest(".sidebar-row") === stopRow;
  },
  /* jscpd:ignore-end */
  sidebarCursorStopsModule = {
    activeSidebarMoveButton,
    enabledMoveButtonsForStop,
    hasActiveMoveButtonForStop,
    stopFromActiveElement,
    stopFromCursorIndex,
  };

export default sidebarCursorStopsModule;
