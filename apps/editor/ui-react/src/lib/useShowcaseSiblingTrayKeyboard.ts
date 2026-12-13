import { useEffect } from "react";
import type { RefObject } from "react";
import type { Note } from "../types/domain";

// The Compare tray's focus stops: every enabled control, and the arrow walk
// over the pinned photo and each selectable sibling. Disabled cards (already
// in this Showcase) are not stops, so the arrows never land on a dead control.
const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled), [href], select, textarea, [tabindex]:not([tabindex="-1"])';
const TRAY_STOP = '[data-showcase-tray-stop]:not(:disabled)';

interface UseShowcaseSiblingTrayKeyboardOptions {
  loading: boolean;
  onClose: () => void;
  panelRef: RefObject<HTMLElement | null>;
  previewIndex: number | null;
  previewOpen: boolean;
  siblings: Note[];
}

function trayStops(panel: HTMLElement | null) {
  if (!panel) {
    return [];
  }

  return Array.from(panel.querySelectorAll<HTMLElement>(TRAY_STOP));
}

function focusTrayStop(stop: HTMLElement | null) {
  if (!stop) {
    return;
  }

  stop.focus({ preventScroll: true });
  stop
    .closest(".showcase-tray-card")
    ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

function focusTrayStopAt(panel: HTMLElement | null, index: number) {
  const stops = trayStops(panel);

  if (!stops.length) {
    return;
  }

  const clamped = Math.min(Math.max(index, 0), stops.length - 1);
  focusTrayStop(stops[clamped]);
}

// Clamped, not wrapped, matching the Showcase canvas walk. Arrows pressed in
// the footer jump back to the filmstrip, so the selected sibling stays one key
// away after focus moves to Replace note.
function moveTrayFocus(panel: HTMLElement | null, offset: number) {
  const stops = trayStops(panel);

  if (!stops.length) {
    return;
  }

  const activeElement = document.activeElement;
  const currentIndex =
    activeElement instanceof HTMLElement ? stops.indexOf(activeElement) : -1;

  if (currentIndex < 0) {
    // Enter hands focus to Replace note; an arrow brings it back to the pick
    // instead of restarting the filmstrip. With no pick yet, the walking
    // direction still decides which end to enter from.
    const selectedStop = panel?.querySelector<HTMLElement>(
      `.showcase-tray-card.is-selected ${TRAY_STOP}`,
    );

    if (selectedStop) {
      focusTrayStop(selectedStop);
      return;
    }

    focusTrayStopAt(panel, offset > 0 ? 0 : stops.length - 1);
    return;
  }

  focusTrayStopAt(panel, currentIndex + offset);
}

function handleTrayArrow(event: KeyboardEvent, panel: HTMLElement | null) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
    return false;
  }

  const next = event.key === "ArrowRight" || event.key === "l";
  const previous = event.key === "ArrowLeft" || event.key === "h";
  const down = event.key === "ArrowDown" || event.key === "j";
  const up = event.key === "ArrowUp" || event.key === "k";

  if (next || down) {
    event.preventDefault();
    moveTrayFocus(panel, 1);
    return true;
  }

  if (previous || up) {
    event.preventDefault();
    moveTrayFocus(panel, -1);
    return true;
  }

  if (event.key === "Home") {
    event.preventDefault();
    focusTrayStopAt(panel, 0);
    return true;
  }

  if (event.key === "End") {
    event.preventDefault();
    focusTrayStopAt(panel, trayStops(panel).length - 1);
    return true;
  }

  return false;
}

function handleTrayTab(event: KeyboardEvent, panel: HTMLElement | null) {
  if (event.key !== "Tab" || !panel) {
    return;
  }

  const focusables = Array.from(
    panel.querySelectorAll<HTMLElement>(FOCUSABLE),
  );

  if (!focusables.length) {
    return;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  // Focus starts on the panel itself, so Shift+Tab there must wrap to the
  // last control inside the tray, not escape behind the scrim.
  const atPanel = document.activeElement === panel;

  if (event.shiftKey && (atPanel || document.activeElement === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function useShowcaseSiblingTrayKeyboard({
  loading,
  onClose,
  panelRef,
  previewIndex,
  previewOpen,
  siblings,
}: UseShowcaseSiblingTrayKeyboardOptions) {
  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, [panelRef]);

  // The tray opens with the first available sibling focused, so the arrows
  // and a quick Enter work without a Tab. A reload (Try again) lands here too:
  // its button unmounts, so focus would otherwise fall to the page behind the
  // scrim. A user already moving inside the tray keeps their place. With no
  // available sibling, or on an error, the panel takes focus and still owns
  // Esc and the Tab trap.
  useEffect(() => {
    if (loading) {
      return;
    }

    const panel = panelRef.current;

    if (!panel) {
      return;
    }

    const active = document.activeElement;
    const userInsideTray =
      active instanceof Node && panel !== active && panel.contains(active);

    if (userInsideTray) {
      return;
    }

    const first = panel.querySelector<HTMLElement>(
      `.showcase-tray-list ${TRAY_STOP}`,
    );

    if (first) {
      focusTrayStop(first);
      return;
    }

    panel.focus({ preventScroll: true });
  }, [loading, panelRef, siblings]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (previewIndex != null || previewOpen) {
        // The Image popover owns Escape and its own focus while it is open.
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
        return;
      }

      const panel = panelRef.current;

      if (handleTrayArrow(event, panel)) {
        return;
      }

      handleTrayTab(event, panel);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, panelRef, previewIndex, previewOpen]);
}
