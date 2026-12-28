/* oxlint-disable typescript/prefer-readonly-parameter-types -- Mutable element boxes and DOM events pass through these helpers by design. */
import { createEffect } from "solid-js";

interface ElementBox<T> {
  readonly current?: T;
}

interface UseDismissOnOutsideClickOptions {
  readonly containerReference: ElementBox<LockedHTMLElement>;
  readonly dropdownReference: ElementBox<LockedHTMLElement>;
  readonly isOpen: boolean | (() => boolean);
  readonly setOpen: (isOpen: boolean) => void;
}

// Closes a floating option list when a mousedown lands outside both the field
// And its portalled dropdown, while the list is open.
const isOutsideClick = function isOutsideClick(
    event: Event,
    containerReference: ElementBox<LockedHTMLElement>,
    dropdownReference: ElementBox<LockedHTMLElement>,
  ): boolean {
    if (!(event.target instanceof Node)) {
      return false;
    }
    return (
      containerReference.current?.contains(event.target) !== true &&
      dropdownReference.current?.contains(event.target) !== true
    );
  },
  createOutsideClickHandler = function createOutsideClickHandler(
    options: UseDismissOnOutsideClickOptions,
  ): (event: Event) => void {
    return function handleMouseDown(event: Event): void {
      if (
        isOutsideClick(
          event,
          options.containerReference,
          options.dropdownReference,
        )
      ) {
        options.setOpen(false);
      }
    };
  },
  isOpenFromOption = function isOpenFromOption(
    isOpen: boolean | (() => boolean),
  ): boolean {
    if (typeof isOpen === "function") {
      return isOpen();
    }
    return isOpen;
  },
  useDismissOnOutsideClick = function useDismissOnOutsideClick(
    options: UseDismissOnOutsideClickOptions,
  ): void {
    createEffect(
      () => isOpenFromOption(options.isOpen),
      (isOpen) => {
        if (!isOpen) {
          return (): void => undefined;
        }
        const handleMouseDown = createOutsideClickHandler(options);
        document.addEventListener("mousedown", handleMouseDown);
        return (): void => {
          document.removeEventListener("mousedown", handleMouseDown);
        };
      },
    );
  };

export default useDismissOnOutsideClick;
