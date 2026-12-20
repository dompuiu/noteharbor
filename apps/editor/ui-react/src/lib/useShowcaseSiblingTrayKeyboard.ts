import { useEffect } from "react";
import type { RefObject } from "react";
import { resolveListboxMove } from "./listboxMove";
import { scrollIntoViewIfSupported } from "./scrollIntoView";
import { useFocusTrap } from "./useFocusTrap";
import { useWindowShortcuts } from "./useWindowShortcuts";
import type { Note } from "../types/domain";

// The Compare tray's focus stops: every enabled control, and the arrow walk
// over the pinned photo and each selectable sibling. Disabled cards (already
// in this Showcase) are not stops, so the arrows never land on a dead control.
const TRAY_STOP = "[data-showcase-tray-stop]:not(:disabled)";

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

  return [...panel.querySelectorAll<HTMLElement>(TRAY_STOP)];
}

function focusTrayStop(stop: HTMLElement | null) {
  if (!stop) {
    return;
  }

  stop.focus({ preventScroll: true });
  scrollIntoViewIfSupported(stop.closest(".showcase-tray-card"), {
    block: "nearest",
    inline: "nearest",
  });
}

function focusTrayStopAt(panel: HTMLElement | null, index: number) {
  const stops = trayStops(panel);

  if (stops.length === 0) {
    return;
  }

  {
    const clamped = Math.min(Math.max(index, 0), stops.length - 1);
    focusTrayStop(stops[clamped]);
  }
}

// Clamped, not wrapped, matching the Showcase canvas walk. Arrows pressed in
// the footer jump back to the filmstrip, so the selected sibling stays one key
// away after focus moves to Replace note.
function moveTrayFocus(panel: HTMLElement | null, offset: number) {
  const stops = trayStops(panel);

  if (stops.length === 0) {
    return;
  }

  {
    const { activeElement } = document,
      currentIndex =
        activeElement instanceof HTMLElement
          ? stops.indexOf(activeElement)
          : -1;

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
}

function handleTrayArrow(event: KeyboardEvent, panel: HTMLElement | null) {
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
    focusTrayStopAt(
      panel,
      move.edge === "start" ? 0 : trayStops(panel).length - 1,
    );
  }

  return true;
}

export function useShowcaseSiblingTrayKeyboard({
  loading,
  onClose,
  panelRef,
  previewIndex,
  previewOpen,
  siblings,
}: UseShowcaseSiblingTrayKeyboardOptions) {
  const previewShown = previewIndex != null || previewOpen;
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

    {
      const active = document.activeElement,
        userInsideTray =
          active instanceof Node && panel !== active && panel.contains(active);

      if (userInsideTray) {
        return;
      }
    }

    {
      const first = panel.querySelector<HTMLElement>(
        `.showcase-tray-list ${TRAY_STOP}`,
      );

      if (first) {
        focusTrayStop(first);
        return;
      }
    }

    panel.focus({ preventScroll: true });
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

        handleTrayArrow(event, panelRef.current);
      },
      focusTrap,
    ]);
  }
}
