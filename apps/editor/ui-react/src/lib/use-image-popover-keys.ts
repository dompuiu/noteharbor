import { useEffect, useLayoutEffect, useRef } from "react";
import type { Direction } from "./keyboard";
import type { RefObject } from "react";
import keyboardModule from "./keyboard";
import trapTabKey from "./dialog-focus";

interface ImagePopoverKeyOptions {
  keyHeldRef: RefObject<boolean>;
  onClose: () => void;
  onNext: () => void;
  onPan: (direction: Direction) => void;
  onPreviewEnd?: () => boolean | void;
  onPreviewStart?: () => boolean | void;
  onPrevious: () => void;
  onResetZoom: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  overlayRef: RefObject<HTMLElement | null>;
  pageWithKey: (event: KeyboardEvent, move: () => void) => void;
  pannable: boolean;
  zoomed: boolean;
}

type Rule = (
  event: KeyboardEvent,
  direction: Direction | undefined,
  options: ImagePopoverKeyOptions,
) => boolean;

// Ctrl, Cmd and Shift are interchangeable for the arrow intents, so the pan
// Rule runs before the modifier guard below. Alt is left for the platform.
let { directionOf, hasModifierPressed } = keyboardModule,
  pageWithPanDirection = function pageWithPanDirection(
    event: KeyboardEvent,
    direction: Direction,
    options: ImagePopoverKeyOptions,
  ): void {
    // Not pannable: horizontal presses fall back to paging, vertical ones are
    // Inert.
    if (direction === "left") {
      options.pageWithKey(event, options.onPrevious);
    } else if (direction === "right") {
      options.pageWithKey(event, options.onNext);
    }
  },
  panRule = function panRule(
    event: KeyboardEvent,
    direction: Direction | undefined,
    options: ImagePopoverKeyOptions,
  ): boolean {
    const modified = event.shiftKey || event.ctrlKey || event.metaKey;

    if (!direction || !modified || event.altKey) {
      return false;
    }

    if (options.pannable) {
      options.onPan(direction);
      event.preventDefault();
      return true;
    }

    pageWithPanDirection(event, direction, options);

    return true;
  },
  // The first Escape steps back to Fit and only the next one closes, the same
  // Two-stage unwind the scrim uses.
  escapeRule = function escapeRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: ImagePopoverKeyOptions,
  ): boolean {
    if (event.key !== "Escape") {
      return false;
    }

    if (options.zoomed) {
      options.onResetZoom();
      return true;
    }

    options.onClose();
    return true;
  },
  zoomInRule = function zoomInRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: ImagePopoverKeyOptions,
  ): boolean {
    if (event.key !== "+") {
      return false;
    }

    event.preventDefault();
    options.onZoomIn();
    return true;
  },
  zoomOutRule = function zoomOutRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: ImagePopoverKeyOptions,
  ): boolean {
    if (event.key !== "-" && event.key !== "_") {
      return false;
    }

    event.preventDefault();
    options.onZoomOut();
    return true;
  },
  pageRule = function pageRule(
    event: KeyboardEvent,
    direction: Direction | undefined,
    options: ImagePopoverKeyOptions,
  ): boolean {
    if (direction === "right") {
      options.pageWithKey(event, options.onNext);
      return true;
    }

    if (direction === "left") {
      options.pageWithKey(event, options.onPrevious);
      return true;
    }

    return false;
  },
  jumpRule = function jumpRule(
    event: KeyboardEvent,
    _direction: Direction | undefined,
    options: ImagePopoverKeyOptions,
  ): boolean {
    if (event.key !== "Home" && event.key !== "End") {
      return false;
    }

    // A jump across notes resets through the noteKey effect; a jump to the same
    // Note's other face keeps the zoom like paging does.
    let moved;
    if (event.key === "Home") {
      moved = options.onPreviewStart?.();
    } else {
      moved = options.onPreviewEnd?.();
    }

    if (moved) {
      event.preventDefault();
    }

    return true;
  },
  imagePopoverRules: Rule[] = [
    escapeRule,
    zoomInRule,
    zoomOutRule,
    pageRule,
    jumpRule,
  ],
  applyImagePopoverKey = function applyImagePopoverKey(
    event: KeyboardEvent,
    options: ImagePopoverKeyOptions,
  ): void {
    const direction = directionOf(event);

    if (direction) {
      options.keyHeldRef.current = true;
    }

    // Ctrl, Cmd and Shift are interchangeable for the arrow intents. The pan
    // Rule runs before the modifier guard below so those presses land.
    if (panRule(event, direction, options)) {
      return;
    }

    if (hasModifierPressed(event)) {
      return;
    }

    for (const rule of imagePopoverRules) {
      if (rule(event, direction, options)) {
        return;
      }
    }
  };

const useImagePopoverKeys = function useImagePopoverKeys(
  options: ImagePopoverKeyOptions,
): void {
  // The listener subscribes once and reads the latest options through a ref,
  // So a pointer-move re-render does not tear down the window handler.
  const optionsRef = useRef(options);

  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    const onKeyDown = function onKeyDown(event: KeyboardEvent): void {
      const { current } = optionsRef;

      if (event.defaultPrevented) {
        return;
      }

      if (trapTabKey(event, current.overlayRef.current ?? undefined)) {
        return;
      }

      applyImagePopoverKey(event, current);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};

export default useImagePopoverKeys;
