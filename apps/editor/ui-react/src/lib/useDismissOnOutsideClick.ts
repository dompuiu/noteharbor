import type { RefObject } from "react";
import { useEffect } from "react";

// Closes a floating option list when a mousedown lands outside both the field
// And its portalled dropdown, while the list is open.
const useDismissOnOutsideClick = function useDismissOnOutsideClick(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  dropdownRef: RefObject<HTMLElement | null>,
  setOpen: (open: boolean) => void,
) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) {
        return;
      }

      if (
        !containerRef.current?.contains(event.target) &&
        !dropdownRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [containerRef, dropdownRef, isOpen, setOpen]);
};

export default useDismissOnOutsideClick;
