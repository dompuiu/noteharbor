import type { CursorStop } from "./sidebar-model";
import sidebarCursorStopsModule from "./sidebar-cursor-stops";

interface SidebarRowTabOptions {
  readonly cursorIndex: number | undefined;
  readonly cursorStops: readonly CursorStop[];
  readonly direction: number;
  readonly links: readonly (LockedHTMLElement | null)[];
  readonly setCursorIndex: (index: number) => void;
  readonly stepCursor: (step: "next" | "previous") => void;
}

interface PreviousStopMoveButton {
  readonly button: LockedHTMLElement;
  readonly index: number;
  readonly link: LockedHTMLElement | null | undefined;
}

const { activeSidebarMoveButton, enabledMoveButtonsForStop } =
    sidebarCursorStopsModule,
  stepForDirection = function stepForDirection(
    direction: number,
  ): "next" | "previous" {
    if (direction > 0) {
      return "next";
    }
    return "previous";
  },
  doesFocusMoveButton = function doesFocusMoveButton(
    button: LockedHTMLElement | undefined,
  ): boolean {
    if (!button) {
      return false;
    }
    button.focus({ preventScroll: true });
    return true;
  },
  doesFocusRowLink = function doesFocusRowLink(
    moveButton: LockedHTMLElement,
  ): boolean {
    const rowLink = moveButton
      .closest(".sidebar-row")
      ?.querySelector(".sidebar-link");
    if (!(rowLink instanceof HTMLElement)) {
      return false;
    }
    rowLink.focus({ preventScroll: true });
    return true;
  },
  doesHandleMoveButtonTab = function doesHandleMoveButtonTab(
    options: Readonly<SidebarRowTabOptions>,
    moveButton: LockedHTMLElement,
  ): boolean {
    const buttons = enabledMoveButtonsForStop(moveButton),
      index = buttons.indexOf(moveButton),
      targetIndex = index + options.direction,
      nextButton = buttons.at(targetIndex);
    if (targetIndex >= 0 && doesFocusMoveButton(nextButton)) {
      return true;
    }
    if (options.direction < 0 && doesFocusRowLink(moveButton)) {
      return true;
    }
    options.stepCursor(stepForDirection(options.direction));
    return true;
  },
  previousStopMoveButton = function previousStopMoveButton(
    options: Readonly<SidebarRowTabOptions>,
  ): PreviousStopMoveButton | undefined {
    if (options.cursorIndex === undefined) {
      return undefined;
    }
    const count = options.cursorStops.length,
      previousIndex = (options.cursorIndex - 1 + count) % count,
      previousStop = options.cursorStops.at(previousIndex),
      previousLink = options.links.at(previousIndex),
      previousButton = enabledMoveButtonsForStop(previousLink ?? undefined).at(
        -1,
      );
    if (previousStop?.kind !== "item" || !previousButton) {
      return undefined;
    }
    return { button: previousButton, index: previousIndex, link: previousLink };
  },
  doesHandleForwardRowTab = function doesHandleForwardRowTab(
    options: Readonly<SidebarRowTabOptions>,
    rowElement: LockedElement,
  ): boolean {
    const firstButton = enabledMoveButtonsForStop(rowElement).at(0);
    if (doesFocusMoveButton(firstButton)) {
      return true;
    }
    options.stepCursor("next");
    return true;
  },
  doesHandleBackwardRowTab = function doesHandleBackwardRowTab(
    options: Readonly<SidebarRowTabOptions>,
  ): boolean {
    const previous = previousStopMoveButton(options);
    if (previous) {
      previous.link?.focus({ preventScroll: true });
      previous.button.focus({ preventScroll: true });
      options.setCursorIndex(previous.index);
      return true;
    }
    options.stepCursor("previous");
    return true;
  },
  doesHandleRowTab = function doesHandleRowTab(
    options: Readonly<SidebarRowTabOptions>,
    rowElement: LockedElement,
  ): boolean {
    if (options.direction > 0) {
      return doesHandleForwardRowTab(options, rowElement);
    }
    return doesHandleBackwardRowTab(options);
  },
  doesHandleSidebarRowTab = function doesHandleSidebarRowTab(
    options: Readonly<SidebarRowTabOptions>,
  ): boolean {
    const active = document.activeElement,
      moveButton = activeSidebarMoveButton(active);
    if (moveButton) {
      return doesHandleMoveButtonTab(options, moveButton);
    }
    if (
      !(active instanceof Element) ||
      !active.matches(".sidebar-link, .sidebar-pin")
    ) {
      return false;
    }
    return doesHandleRowTab(options, active);
  },
  sidebarRowTabModule = {
    doesHandleSidebarRowTab,
  };

export default sidebarRowTabModule;
