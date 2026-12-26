"use no memo";

import { useEffect, useEffectEvent } from "react";

interface UseDismissOnOutsideClickOptions {
  readonly containerRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly isOpen: boolean;
  readonly setOpen: (isOpen: boolean) => void;
}

// Closes a floating option list when a mousedown lands outside both the field
// And its portalled dropdown, while the list is open.
const isOutsideClick = function isOutsideClick(
    event: LockedDOMMouseEvent,
    containerReference: LockedReferenceObject<LockedHTMLElement | null>,
    dropdownReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): boolean {
    if (!(event.target instanceof Node)) {
      return false;
    }
    return (
      containerReference.current?.contains(event.target) !== true &&
      dropdownReference.current?.contains(event.target) !== true
    );
  },
  startOutsideClickDismiss = function startOutsideClickDismiss(
    options: UseDismissOnOutsideClickOptions,
  ): undefined | (() => void) {
    if (!options.isOpen) {
      return undefined;
    }
    const handleMouseDown = (event: LockedDOMMouseEvent): void => {
      if (isOutsideClick(event, options.containerRef, options.dropdownRef)) {
        options.setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return (): void => {
      document.removeEventListener("mousedown", handleMouseDown);
    };
  },
  useDismissOnOutsideClick = function useDismissOnOutsideClick(
    options: UseDismissOnOutsideClickOptions,
  ): void {
    const startDismiss = useEffectEvent(() =>
      startOutsideClickDismiss(options),
    );

    useEffect(
      () => startDismiss(),
      [
        options.containerRef,
        options.dropdownRef,
        options.isOpen,
        options.setOpen,
      ],
    );
  };

export default useDismissOnOutsideClick;
