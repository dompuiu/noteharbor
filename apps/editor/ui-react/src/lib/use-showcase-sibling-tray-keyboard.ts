import { type RefObject, useEffect } from "react";
import type DomainTypes from "../types/domain";
import resolveListboxMove from "./listbox-move";
import scrollIntoViewIfSupported from "./scroll-into-view";
import useFocusTrap from "./use-focus-trap";
import useWindowShortcuts from "./use-window-shortcuts";

// The Compare tray's focus stops: every enabled control, and the arrow walk
// Over the pinned photo and each selectable sibling. Disabled cards (already
// In this Showcase) are not stops, so the arrows never land on a dead control.
const TRAY_STOP = "[data-showcase-tray-stop]:not(:disabled)",
  trayStops = function trayStops(panel: HTMLElement | undefined) {
    if (!panel) {
      return [];
    }

    return [...panel.querySelectorAll<HTMLElement>(TRAY_STOP)];
  },
  focusTrayStop = function focusTrayStop(stop: HTMLElement | undefined) {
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
    panel: HTMLElement | undefined,
    index: number,
  ) {
    const stops = trayStops(panel);

    if (stops.length === 0) {
      return;
    }

    {
      const clamped = Math.min(Math.max(index, 0), stops.length - 1);
      focusTrayStop(stops[clamped]);
    }
  },
  currentTrayStopIndex = function currentTrayStopIndex(stops: HTMLElement[]) {
    const { activeElement } = document;
    if (activeElement instanceof HTMLElement) {
      return stops.indexOf(activeElement);
    }
    return -1;
  },
  edgeTrayStopIndex = function edgeTrayStopIndex(
    offset: number,
    stopCount: number,
  ) {
    if (offset > 0) {
      return 0;
    }
    return stopCount - 1;
  },
  focusTrayEntryStop = function focusTrayEntryStop(
    panel: HTMLElement | undefined,
    stops: HTMLElement[],
    offset: number,
  ) {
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
    panel: HTMLElement | undefined,
    offset: number,
  ) {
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
    panel: HTMLElement | undefined,
    edge: "start" | "end",
  ) {
    let value;
    if (edge === "start") {
      value = 0;
    } else {
      value = trayStops(panel).length - 1;
    }
    focusTrayStopAt(panel, value);
  },
  handleTrayArrow = function handleTrayArrow(
    event: KeyboardEvent,
    panel: HTMLElement | undefined,
  ) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
      return false;
    }

    const move = resolveListboxMove(event, { horizontal: true });

    if (!move) {
      return false;
    }

    event.preventDefault();

    if (move.type === "step") {
      moveTrayFocus(panel, move.delta);
    } else if (move.type === "edge") {
      focusTrayEdgeStop(panel, move.edge);
    }

    return true;
  },
  panelHasUserFocus = function panelHasUserFocus(panel: HTMLElement) {
    const active = document.activeElement;
    return active instanceof Node && panel !== active && panel.contains(active);
  },
  focusFirstTrayStop = function focusFirstTrayStop(panel: HTMLElement) {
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
    panelReference: RefObject<HTMLElement | null>,
    isLoading: boolean,
  ) {
    if (isLoading) {
      return;
    }

    const panel = panelReference.current;

    if (!panel) {
      return;
    }

    if (panelHasUserFocus(panel)) {
      return;
    }

    if (focusFirstTrayStop(panel)) {
      return;
    }

    panel.focus({ preventScroll: true });
  },
  useShowcaseSiblingTrayKeyboard = function useShowcaseSiblingTrayKeyboard({
    loading,
    onClose,
    panelRef,
    previewIndex,
    previewOpen,
    siblings,
  }: UseShowcaseSiblingTrayKeyboardOptions) {
    const previewShown = previewIndex != undefined || previewOpen;
    useEffect(() => {
      panelRef.current?.focus({ preventScroll: true });
    }, [panelRef]);

    // The tray opens with the first available sibling focused, so the arrows
    // And a quick Enter work without a Tab. A reload (Try again) lands here too:
    // Its button unmounts, so focus would otherwise fall to the page behind the
    // Scrim. A user already moving inside the tray keeps their place. With no
    // Available sibling, or on an error, the panel takes focus and still owns
    // Esc and the Tab trap.
    useEffect(() => {
      settleTrayFocus(panelRef, loading);
    }, [loading, panelRef, siblings]);

    {
      const focusTrap = useFocusTrap(panelRef, {
        enabled: !previewShown,
        onDismiss: () => onClose(),
      });
      useWindowShortcuts([
        (event) => {
          if (previewShown) {
            // The Image popover owns Escape and its own focus while it is open.
            return;
          }

          handleTrayArrow(event, panelRef.current ?? undefined);
        },
        focusTrap,
      ]);
    }
  };

interface UseShowcaseSiblingTrayKeyboardOptions {
  loading: boolean;
  onClose: () => void;
  panelRef: RefObject<HTMLElement | null>;
  previewIndex: number | undefined;
  previewOpen: boolean;
  siblings: DomainTypes.Note[];
}

export default useShowcaseSiblingTrayKeyboard;
