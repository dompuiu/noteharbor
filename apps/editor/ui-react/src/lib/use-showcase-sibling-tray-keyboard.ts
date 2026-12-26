"use no memo";

import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import resolveListboxMove from "./listbox-move";
import scrollIntoViewIfSupported from "./scroll-into-view";
import { useEffect } from "react";
import useFocusTrap from "./use-focus-trap";
import useWindowShortcuts from "./use-window-shortcuts";

// The Compare tray's focus stops: every enabled control, and the arrow walk
// Over the pinned photo and each selectable sibling. Disabled cards (already
// In this Showcase) are not stops, so the arrows never land on a dead control.
const TRAY_STOP = "[data-showcase-tray-stop]:not(:disabled)",
  trayStops = function trayStops(
    panel: LockedHTMLElement | undefined,
  ): HTMLElement[] {
    if (!panel) {
      return [];
    }

    return [...panel.querySelectorAll<HTMLElement>(TRAY_STOP)];
  },
  focusTrayStop = function focusTrayStop(
    stop: LockedHTMLElement | undefined,
  ): void {
    if (!stop) {
      return;
    }

    stop.focus({ preventScroll: true });
    scrollIntoViewIfSupported(
      stop.closest(".showcase-tray-card") ?? undefined,
      {
        block: "nearest",
        inline: "nearest",
      },
    );
  },
  focusTrayStopAt = function focusTrayStopAt(
    panel: LockedHTMLElement | undefined,
    index: number,
  ): void {
    const stops = trayStops(panel);

    if (stops.length === 0) {
      return;
    }

    {
      const clamped = Math.min(Math.max(index, 0), stops.length - 1);
      focusTrayStop(stops[clamped]);
    }
  },
  currentTrayStopIndex = function currentTrayStopIndex(
    stops: readonly LockedHTMLElement[],
  ): number {
    const { activeElement } = document;
    if (activeElement instanceof HTMLElement) {
      return stops.indexOf(activeElement);
    }
    return -1;
  },
  edgeTrayStopIndex = function edgeTrayStopIndex(
    offset: number,
    stopCount: number,
  ): number {
    if (offset > 0) {
      return 0;
    }
    return stopCount - 1;
  },
  focusTrayEntryStop = function focusTrayEntryStop(
    panel: LockedHTMLElement | undefined,
    stops: readonly LockedHTMLElement[],
    offset: number,
  ): void {
    // Enter hands focus to Replace note; an arrow brings it back to the pick
    // Instead of restarting the filmstrip. With no pick yet, the walking
    // Direction still decides which end to enter from.
    const selectedStop = panel?.querySelector<HTMLElement>(
      `.showcase-tray-card.is-selected ${TRAY_STOP}`,
    );

    if (selectedStop) {
      focusTrayStop(selectedStop);
      return;
    }

    focusTrayStopAt(panel, edgeTrayStopIndex(offset, stops.length));
  },
  // Clamped, not wrapped, matching the Showcase canvas walk. Arrows pressed in
  // The footer jump back to the filmstrip, so the selected sibling stays one key
  // Away after focus moves to Replace note.
  moveTrayFocus = function moveTrayFocus(
    panel: LockedHTMLElement | undefined,
    offset: number,
  ): void {
    const stops = trayStops(panel);

    if (stops.length === 0) {
      return;
    }

    {
      const currentIndex = currentTrayStopIndex(stops);
      if (currentIndex < 0) {
        focusTrayEntryStop(panel, stops, offset);
        return;
      }

      focusTrayStopAt(panel, currentIndex + offset);
    }
  },
  focusTrayEdgeStop = function focusTrayEdgeStop(
    panel: LockedHTMLElement | undefined,
    edge: "start" | "end",
  ): void {
    if (edge === "start") {
      focusTrayStopAt(panel, 0);
      return;
    }
    focusTrayStopAt(panel, trayStops(panel).length - 1);
  },
  applyTrayMove = function applyTrayMove(
    panel: LockedHTMLElement | undefined,
    move: NonNullable<ReturnType<typeof resolveListboxMove>>,
  ): void {
    if (move.type === "step") {
      moveTrayFocus(panel, move.delta);
    } else if (move.type === "edge") {
      focusTrayEdgeStop(panel, move.edge);
    }
  },
  isTrayArrowHandled = function isTrayArrowHandled(
    event: LockedDOMKeyboardEvent,
    panel: LockedHTMLElement | undefined,
  ): boolean {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
      return false;
    }
    const move = resolveListboxMove(event, { horizontal: true });
    if (!move) {
      return false;
    }
    event.preventDefault();
    applyTrayMove(panel, move);
    return true;
  },
  isUserFocusInsidePanel = function isUserFocusInsidePanel(
    panel: LockedHTMLElement,
  ): boolean {
    const active = document.activeElement;
    return (
      active instanceof Node &&
      domTypeGuards.requireElement(panel) !== active &&
      panel.contains(active)
    );
  },
  doesFocusFirstTrayStop = function doesFocusFirstTrayStop(
    panel: LockedHTMLElement,
  ): boolean {
    const first = panel.querySelector<HTMLElement>(
      `.showcase-tray-list ${TRAY_STOP}`,
    );

    if (first) {
      focusTrayStop(first);
      return true;
    }
    return false;
  },
  settleTrayFocus = function settleTrayFocus(
    panelReference: LockedReferenceObject<LockedHTMLElement | null>,
    isLoading: boolean,
  ): void {
    if (isLoading) {
      return;
    }

    const panel = panelReference.current;

    if (
      !panel ||
      isUserFocusInsidePanel(panel) ||
      doesFocusFirstTrayStop(panel)
    ) {
      return;
    }

    panel.focus({ preventScroll: true });
  },
  // The tray opens with the first available sibling focused, so the arrows
  // And a quick Enter work without a Tab. A reload (Try again) lands here too:
  // Its button unmounts, so focus would otherwise fall to the page behind the
  // Scrim. A user already moving inside the tray keeps their place. With no
  // Available sibling, or on an error, the panel takes focus and still owns
  // Esc and the Tab trap.
  useTrayPanelFocus = function useTrayPanelFocus(
    panelReference: LockedReferenceObject<LockedHTMLElement | null>,
    isLoading: boolean,
    siblings: readonly DomainTypes.Note[],
  ): void {
    useEffect(() => {
      panelReference.current?.focus({ preventScroll: true });
    }, [panelReference]);
    useEffect(() => {
      settleTrayFocus(panelReference, isLoading);
    }, [isLoading, panelReference, siblings]);
  },
  handleTrayShortcut = function handleTrayShortcut(
    panelReference: LockedReferenceObject<LockedHTMLElement | null>,
    isPreviewShown: boolean,
    event: LockedDOMKeyboardEvent,
  ): void {
    if (isPreviewShown) {
      // The Image popover owns Escape and its own focus while it is open.
      return;
    }
    isTrayArrowHandled(event, panelReference.current ?? undefined);
  },
  useTrayShortcuts = function useTrayShortcuts(
    panelReference: LockedReferenceObject<LockedHTMLElement | null>,
    isPreviewShown: boolean,
    onClose: () => void,
  ): void {
    const focusTrap = useFocusTrap(panelReference, {
      enabled: !isPreviewShown,
      onDismiss: () => {
        onClose();
      },
    });
    useWindowShortcuts([
      (event): void => {
        handleTrayShortcut(panelReference, isPreviewShown, event);
      },
      focusTrap,
    ]);
  },
  useShowcaseSiblingTrayKeyboard = function useShowcaseSiblingTrayKeyboard({
    loading,
    onClose,
    panelRef,
    previewIndex,
    previewOpen,
    siblings,
  }: UseShowcaseSiblingTrayKeyboardOptions): void {
    const previewShown = previewIndex !== undefined || previewOpen;
    useTrayPanelFocus(panelRef, loading, siblings);
    useTrayShortcuts(panelRef, previewShown, onClose);
  };

interface UseShowcaseSiblingTrayKeyboardOptions {
  readonly loading: boolean;
  readonly onClose: () => void;
  readonly panelRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly previewIndex: number | undefined;
  readonly previewOpen: boolean;
  readonly siblings: readonly DomainTypes.Note[];
}

export default useShowcaseSiblingTrayKeyboard;
