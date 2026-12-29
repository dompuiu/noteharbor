/* oxlint-disable eslint/one-var -- Cursor stop helpers guard DOM lookups before reading dataset indexes. */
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
  sidebarCursorStopsModule = {
    stopFromActiveElement,
    stopFromCursorIndex,
  };

export default sidebarCursorStopsModule;
