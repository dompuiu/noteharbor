import { useEffect } from "react";
import type { RefObject } from "react";
import { isEditableElement } from "./editableElement";

interface UseShowcasePickerModalOptions {
  embedded: boolean;
  filterBarRef: RefObject<{ focus: () => void } | null>;
  onClose: () => void;
  panelRef: RefObject<HTMLDivElement | null>;
}

// The picker's window-level keys. `/` reaches the one filter input from
// anywhere in the popup; standalone, Escape dismisses the modal and Tab stays
// inside it. Embedded, the Add dialog owns both.
export function useShowcasePickerModal({
  embedded,
  filterBarRef,
  onClose,
  panelRef,
}: UseShowcasePickerModalOptions) {
  // The picker filter bar owns the only filter input, so `/` focuses it from
  // anywhere in the popup except a field the user is already typing in.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const typing = isEditableElement(event.target);

      if (
        event.key !== "/" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        typing
      ) {
        return;
      }

      event.preventDefault();
      filterBarRef.current?.focus();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filterBarRef]);

  useEffect(() => {
    if (embedded) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      const panel = panelRef.current;

      if (event.key !== "Tab" || !panel) {
        return;
      }

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), [href], select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);

      if (!focusables.length) {
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [embedded, onClose, panelRef]);
}
