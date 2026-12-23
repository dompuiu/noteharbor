import { useEffect } from "react";

interface UseDismissOnOutsideClickOptions {
  readonly containerRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly isOpen: boolean;
  readonly setOpen: (isOpen: boolean) => void;
}

// Closes a floating option list when a mousedown lands outside both the field
// And its portalled dropdown, while the list is open.
const useDismissOnOutsideClick = function useDismissOnOutsideClick({
  containerRef,
  dropdownRef,
  isOpen,
  setOpen,
}: UseDismissOnOutsideClickOptions): void {
  useEffect((): undefined | (() => void) => {
    if (!isOpen) {
      return undefined;
    }

    const handleMouseDown = (event: LockedDOMMouseEvent): void => {
      if (!(event.target instanceof Node)) {
        return;
      }

      if (
        containerRef.current?.contains(event.target) !== true &&
        dropdownRef.current?.contains(event.target) !== true
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    return (): void => {
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [containerRef, dropdownRef, isOpen, setOpen]);
};

export default useDismissOnOutsideClick;
