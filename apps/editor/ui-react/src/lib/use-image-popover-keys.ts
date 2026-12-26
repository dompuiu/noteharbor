"use no memo";

import keyboardModule, { type Direction } from "./keyboard";
import { useEffect, useLayoutEffect, useRef } from "react";
import trapTabKey from "./dialog-focus";

interface ImagePopoverKeyOptions {
  readonly keyHeldRef: LockedReferenceObject<boolean>;
  readonly onClose: () => void;
  readonly onNext: () => void;
  readonly onPan: (direction: Direction) => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly onPrevious: () => void;
  readonly onResetZoom: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly pageWithKey: (
    event: LockedDOMKeyboardEvent,
    move: () => void,
  ) => void;
  readonly pannable: boolean;
  readonly zoomed: boolean;
}

type Rule = (
  event: LockedDOMKeyboardEvent,
  direction: Direction | undefined,
  options: ImagePopoverKeyOptions,
) => boolean;

// Ctrl, Cmd and Shift are interchangeable for the arrow intents, so the pan
// Rule runs before the modifier guard below. Alt is left for the platform.
const { directionOf, hasModifierPressed } = keyboardModule,
  pageWithPanDirection = function pageWithPanDirection(
    event: LockedDOMKeyboardEvent,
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
  shouldHandlePanRule = function shouldHandlePanRule(
    event: LockedDOMKeyboardEvent,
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
  shouldHandleEscapeRule = function shouldHandleEscapeRule(
    event: LockedDOMKeyboardEvent,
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
  shouldHandleZoomInRule = function shouldHandleZoomInRule(
    event: LockedDOMKeyboardEvent,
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
  shouldHandleZoomOutRule = function shouldHandleZoomOutRule(
    event: LockedDOMKeyboardEvent,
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
  shouldHandlePageRule = function shouldHandlePageRule(
    event: LockedDOMKeyboardEvent,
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
  // A jump across notes resets through the noteKey effect; a jump to the same
  // Note's other face keeps the zoom like paging does.
  shouldHandleJumpRule = function shouldHandleJumpRule(
    event: LockedDOMKeyboardEvent,
    _direction: Direction | undefined,
    options: ImagePopoverKeyOptions,
  ): boolean {
    if (event.key !== "Home" && event.key !== "End") {
      return false;
    }
    let isMoved = false;
    if (event.key === "Home") {
      isMoved = options.onPreviewStart?.() === true;
    } else {
      isMoved = options.onPreviewEnd?.() === true;
    }
    if (isMoved) {
      event.preventDefault();
    }
    return true;
  },
  imagePopoverRules: Rule[] = [
    shouldHandleEscapeRule,
    shouldHandleZoomInRule,
    shouldHandleZoomOutRule,
    shouldHandlePageRule,
    shouldHandleJumpRule,
  ],
  // Ctrl, Cmd and Shift are interchangeable for the arrow intents. The pan
  // Rule runs before the modifier guard so those presses land.
  applyImagePopoverKey = function applyImagePopoverKey(
    event: LockedDOMKeyboardEvent,
    options: ImagePopoverKeyOptions,
  ): void {
    const direction = directionOf(event);
    if (direction) {
      Reflect.set(options.keyHeldRef, "current", true);
    }
    if (
      shouldHandlePanRule(event, direction, options) ||
      hasModifierPressed(event)
    ) {
      return;
    }
    for (const rule of imagePopoverRules) {
      if (rule(event, direction, options)) {
        return;
      }
    }
  },
  onImagePopoverKeyDown = function onImagePopoverKeyDown(
    event: LockedDOMKeyboardEvent,
    optionsReference: LockedReferenceObject<ImagePopoverKeyOptions>,
  ): void {
    const { current } = optionsReference;

    if (
      event.defaultPrevented ||
      trapTabKey(event, current.overlayRef.current ?? undefined)
    ) {
      return;
    }
    applyImagePopoverKey(event, current);
  },
  // The listener subscribes once and reads the latest options through a ref,
  // So a pointer-move re-render does not tear down the window handler.
  useImagePopoverKeys = function useImagePopoverKeys(
    options: ImagePopoverKeyOptions,
  ): void {
    const optionsReference = useRef(options);
    useLayoutEffect(() => {
      optionsReference.current = options;
    });
    useEffect(() => {
      const onKeyDown = function onKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        onImagePopoverKeyDown(event, optionsReference);
      };

      addEventListener("keydown", onKeyDown);
      return (): void => {
        removeEventListener("keydown", onKeyDown);
      };
    }, []);
  };

export default useImagePopoverKeys;
