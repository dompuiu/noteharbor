/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import { onSettled } from "solid-js";
import keyboardModule, { type Direction } from "./keyboard";
import trapTabKey from "./dialog-focus";

type PreviewBoundaryHandler = () => boolean | undefined;

interface ImagePopoverKeyOptions {
  readonly keyHeldRef: LockedReferenceObject<boolean>;
  readonly onClose: () => void;
  readonly onNext: () => void;
  readonly onPan: (direction: Direction) => void;
  readonly onPreviewEnd?: PreviewBoundaryHandler;
  readonly onPreviewStart?: PreviewBoundaryHandler;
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
type ImagePopoverRule = (
  event: LockedDOMKeyboardEvent,
  direction: Direction | undefined,
  options: ImagePopoverKeyOptions,
) => boolean;

const { directionOf, hasModifierPressed } = keyboardModule,
  pageWithPanDirectionSolid = function pageWithPanDirectionSolid(
    eventSolid: LockedDOMKeyboardEvent,
    directionSolid: Direction,
    optionsSolid: ImagePopoverKeyOptions,
  ): void {
    if (directionSolid === "left") {
      optionsSolid.pageWithKey(eventSolid, optionsSolid.onPrevious);
    } else if (directionSolid === "right") {
      optionsSolid.pageWithKey(eventSolid, optionsSolid.onNext);
    }
  },
  shouldHandlePanRuleSolid = function shouldHandlePanRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    directionSolid: Direction | undefined,
    optionsSolid: ImagePopoverKeyOptions,
  ): boolean {
    const modifiedSolid =
      eventSolid.shiftKey || eventSolid.ctrlKey || eventSolid.metaKey;
    if (!directionSolid || !modifiedSolid || eventSolid.altKey) {
      return false;
    }
    if (optionsSolid.pannable) {
      optionsSolid.onPan(directionSolid);
      eventSolid.preventDefault();
      return true;
    }
    pageWithPanDirectionSolid(eventSolid, directionSolid, optionsSolid);
    return true;
  },
  shouldHandleEscapeRuleSolid = function shouldHandleEscapeRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: ImagePopoverKeyOptions,
  ): boolean {
    if (eventSolid.key !== "Escape") {
      return false;
    }
    if (optionsSolid.zoomed) {
      optionsSolid.onResetZoom();
      return true;
    }
    optionsSolid.onClose();
    return true;
  },
  shouldHandleZoomInRuleSolid = function shouldHandleZoomInRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: ImagePopoverKeyOptions,
  ): boolean {
    if (eventSolid.key !== "+") {
      return false;
    }
    eventSolid.preventDefault();
    optionsSolid.onZoomIn();
    return true;
  },
  shouldHandleZoomOutRuleSolid = function shouldHandleZoomOutRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: ImagePopoverKeyOptions,
  ): boolean {
    if (eventSolid.key !== "-" && eventSolid.key !== "_") {
      return false;
    }
    eventSolid.preventDefault();
    optionsSolid.onZoomOut();
    return true;
  },
  shouldHandlePageRuleSolid = function shouldHandlePageRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    directionSolid: Direction | undefined,
    optionsSolid: ImagePopoverKeyOptions,
  ): boolean {
    if (directionSolid === "right") {
      optionsSolid.pageWithKey(eventSolid, optionsSolid.onNext);
      return true;
    }
    if (directionSolid === "left") {
      optionsSolid.pageWithKey(eventSolid, optionsSolid.onPrevious);
      return true;
    }
    return false;
  },
  shouldHandleJumpRuleSolid = function shouldHandleJumpRuleSolid(
    eventSolid: LockedDOMKeyboardEvent,
    _directionSolid: Direction | undefined,
    optionsSolid: ImagePopoverKeyOptions,
  ): boolean {
    if (eventSolid.key !== "Home" && eventSolid.key !== "End") {
      return false;
    }
    let isMovedSolid = false;
    if (eventSolid.key === "Home") {
      isMovedSolid = optionsSolid.onPreviewStart?.() === true;
    } else {
      isMovedSolid = optionsSolid.onPreviewEnd?.() === true;
    }
    if (isMovedSolid) {
      eventSolid.preventDefault();
    }
    return true;
  },
  imagePopoverRulesSolid: readonly ImagePopoverRule[] = [
    shouldHandleEscapeRuleSolid,
    shouldHandleZoomInRuleSolid,
    shouldHandleZoomOutRuleSolid,
    shouldHandlePageRuleSolid,
    shouldHandleJumpRuleSolid,
  ],
  applyImagePopoverKeySolid = function applyImagePopoverKeySolid(
    eventSolid: LockedDOMKeyboardEvent,
    optionsSolid: ImagePopoverKeyOptions,
  ): void {
    const directionSolid = directionOf(eventSolid);
    if (directionSolid) {
      optionsSolid.keyHeldRef.current = true;
    }
    if (
      shouldHandlePanRuleSolid(eventSolid, directionSolid, optionsSolid) ||
      hasModifierPressed(eventSolid)
    ) {
      return;
    }
    for (const ruleSolid of imagePopoverRulesSolid) {
      if (ruleSolid(eventSolid, directionSolid, optionsSolid)) {
        return;
      }
    }
  },
  useImagePopoverKeysSolid = function useImagePopoverKeysSolid(
    getOptionsSolid: () => ImagePopoverKeyOptions,
  ): void {
    onSettled((): (() => void) => {
      const onKeyDownSolid = function onKeyDownSolid(
        eventSolid: LockedDOMKeyboardEvent,
      ): void {
        const optionsSolid = getOptionsSolid();
        if (
          eventSolid.defaultPrevented ||
          trapTabKey(eventSolid, optionsSolid.overlayRef.current ?? undefined)
        ) {
          return;
        }
        applyImagePopoverKeySolid(eventSolid, optionsSolid);
      };
      addEventListener("keydown", onKeyDownSolid);
      return (): void => {
        removeEventListener("keydown", onKeyDownSolid);
      };
    });
  };

export type { ImagePopoverKeyOptions };
export default useImagePopoverKeysSolid;
