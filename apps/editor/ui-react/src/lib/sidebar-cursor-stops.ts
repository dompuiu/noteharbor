import type { CursorItemStop, CursorStop } from "./sidebar-model";
import editableElementModule from "./editable-element";
import sidebarKeysModule from "./sidebar-keys";

interface RemainingCursorKeyOptions {
  readonly activateCursorStop: () => void;
  readonly command: Exclude<ReturnType<typeof sidebarKeyCommand>, "open">;
  readonly event: LockedDOMKeyboardEvent;
  readonly stepCursor: (
    command: "next" | "previous" | "first" | "last",
  ) => void;
}

const { ownsPrintableShortcut } = editableElementModule,
  { shiftArrowDirection, sidebarKeyCommand } = sidebarKeysModule,
  itemStopFrom = function itemStopFrom(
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
    const link = active
      .closest(".sidebar-row")
      ?.querySelector<HTMLElement>(".sidebar-link");
    if (!link) {
      return undefined;
    }
    {
      const index = Number(link.dataset.sidebarIndex);
      if (!Number.isInteger(index)) {
        return undefined;
      }
      return index;
    }
  },
  stopFromActiveElement = function stopFromActiveElement(
    cursorStops: readonly CursorStop[],
    navReference: { readonly current: LockedHTMLElement | null },
  ): CursorItemStop | undefined {
    const active = document.activeElement;
    if (
      !(active instanceof Element) ||
      navReference.current?.contains(active) !== true
    ) {
      return undefined;
    }
    {
      const index = activeSidebarStopIndex(active);
      if (index === undefined) {
        return undefined;
      }
      return itemStopFrom(cursorStops[index]);
    }
  },
  cursorStepFor = function cursorStepFor(
    command: "next" | "previous" | "first" | "last",
  ): number {
    if (command === "next") {
      return 1;
    }
    return -1;
  },
  steppedCursorIndex = function steppedCursorIndex(
    current: number | undefined,
    step: number,
    count: number,
  ): number {
    if (current === undefined) {
      return 0;
    }
    return (current + step + count) % count;
  },
  handleOpenKey = function handleOpenKey(
    event: LockedDOMKeyboardEvent,
    openCursor: () => void,
  ): void {
    if (ownsPrintableShortcut(document.activeElement ?? undefined)) {
      return;
    }
    event.preventDefault();
    openCursor();
  },
  handleRemainingCursorKey = function handleRemainingCursorKey({
    activateCursorStop,
    command,
    event,
    stepCursor,
  }: RemainingCursorKeyOptions): void {
    if (command === "none") {
      return;
    }
    event.preventDefault();
    if (command === "activate") {
      activateCursorStop();
      return;
    }
    stepCursor(command);
  },
  doesHandleSidebarArrow = function doesHandleSidebarArrow({
    event,
    handleJump,
    inSidebar,
  }: {
    readonly event: LockedDOMKeyboardEvent;
    readonly handleJump: (direction: number) => boolean;
    readonly inSidebar: boolean;
  }): boolean {
    const jump = shiftArrowDirection(event);
    if (jump === undefined || !inSidebar) {
      return false;
    }
    if (handleJump(jump)) {
      event.preventDefault();
    }
    return true;
  },
  sidebarCursorStopsModule = {
    cursorStepFor,
    doesHandleSidebarArrow,
    handleOpenKey,
    handleRemainingCursorKey,
    steppedCursorIndex,
    stopFromActiveElement,
    stopFromCursorIndex,
  };

export default sidebarCursorStopsModule;
