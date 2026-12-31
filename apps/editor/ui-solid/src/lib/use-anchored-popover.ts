/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Anchored popover hook owns open state, positioning, and dismissal with mutable element boxes. */
import {
  type Accessor,
  createEffect,
  createSignal,
  onCleanup,
  untrack,
} from "solid-js";
import anchoredPopoverPositionModule from "./anchored-popover-position";
import anchoredPopoverScrollModule from "./anchored-popover-scroll";
import { useLocation } from "@solidjs/router";

// Shared open state, positioning, and dismissal for a button-anchored popover.
interface UseAnchoredPopoverOptions {
  readonly align?: () => "start" | "end";
  readonly closeOnRouteChange?: () => boolean;
  readonly revealOnOpen?: () => boolean;
}

interface PopoverPosition {
  readonly left: number;
  readonly top: number;
}

interface ElementBox<T> {
  current?: T;
}

interface ScrollTargetBox {
  current: Set<EventTarget>;
}

interface PopoverDismissContext {
  readonly buttonReference: ElementBox<LockedHTMLButtonElement>;
  readonly menuReference: ElementBox<LockedHTMLDivElement>;
  readonly revealScrollTargetsReference: ScrollTargetBox;
  readonly setOpen: (isOpen: boolean) => void;
}

interface PopoverDismissHandlers {
  readonly handleMove: (event: Event) => void;
  readonly handleOutsidePress: (event: Event) => void;
}

interface AnchoredPopoverResult {
  readonly buttonReference: ElementBox<LockedHTMLButtonElement>;
  readonly menuReference: ElementBox<LockedHTMLDivElement>;
  readonly open: Accessor<boolean>;
  readonly openPopover: () => void;
  readonly position: Accessor<PopoverPosition | undefined>;
  readonly setOpen: (isOpen: boolean) => void;
}

const { positionPopover, positionWhenOpen } = anchoredPopoverPositionModule,
  { moveAnchorIntoView } = anchoredPopoverScrollModule,
  isNode = function isNode(
    target: LockedEventTarget | null | undefined,
  ): target is Node {
    return target instanceof Node;
  },
  closeOnOutsidePress = function closeOnOutsidePress(
    event: Event,
    context: PopoverDismissContext,
  ): void {
    if (
      isNode(event.target) &&
      context.menuReference.current?.contains(event.target) === true
    ) {
      return;
    }
    if (
      isNode(event.target) &&
      context.buttonReference.current?.contains(event.target) === true
    ) {
      return;
    }
    context.setOpen(false);
  },
  closeOnMove = function closeOnMove(
    event: Event,
    context: PopoverDismissContext,
  ): void {
    // Ignore the reveal's own first scroll events; a later scroll still closes.
    const targets = context.revealScrollTargetsReference.current;
    if (isNode(event.target) && targets.has(event.target)) {
      targets.delete(event.target);
      return;
    }
    context.setOpen(false);
  },
  createPopoverDismissHandlers = function createPopoverDismissHandlers(
    context: PopoverDismissContext,
  ): PopoverDismissHandlers {
    const handleMove = (event: Event): void => {
        closeOnMove(event, context);
      },
      handleOutsidePress = (event: Event): void => {
        closeOnOutsidePress(event, context);
      };
    return { handleMove, handleOutsidePress };
  },
  startPopoverDismiss = function startPopoverDismiss(
    handlers: PopoverDismissHandlers,
  ): () => void {
    const { handleMove, handleOutsidePress } = handlers,
      scrollOptions = { capture: true };
    document.addEventListener("mousedown", handleOutsidePress);
    document.addEventListener("touchstart", handleOutsidePress);
    window.addEventListener("scroll", handleMove, scrollOptions);
    window.addEventListener("resize", handleMove);
    return (): void => {
      document.removeEventListener("mousedown", handleOutsidePress);
      document.removeEventListener("touchstart", handleOutsidePress);
      window.removeEventListener("scroll", handleMove, true);
      window.removeEventListener("resize", handleMove);
    };
  },
  resolvePopoverLocation = function resolvePopoverLocation(
    shouldTrackRouteChangeSolid: boolean,
  ): ReturnType<typeof useLocation> | undefined {
    if (shouldTrackRouteChangeSolid) {
      return useLocation();
    }
    return undefined;
  },
  useAnchoredPopover = function useAnchoredPopover(
    options: UseAnchoredPopoverOptions = {},
  ): AnchoredPopoverResult {
    let isDisposed = false;
    // Menu anchors pass a mount-time closeOnRouteChange; skipping location
    // Subscriptions keeps closed menus from tracking router updates.
    const tracksRouteChange = untrack(
        (): boolean => options.closeOnRouteChange?.() === true,
      ),
      [openSignal, setOpenSignal] = createSignal(false),
      [rawPosition, setRawPosition] = createSignal<
        PopoverPosition | undefined
      >(),
      buttonReference: ElementBox<LockedHTMLButtonElement> = {},
      menuReference: ElementBox<LockedHTMLDivElement> = {},
      revealScrollTargetsReference: ScrollTargetBox = { current: new Set() },
      location = resolvePopoverLocation(tracksRouteChange),
      locationKey = function locationKey(): string {
        if (location === undefined) {
          return "";
        }
        return `${location.pathname}${location.search}${location.hash}`;
      },
      stopDismissReference: { current?: () => void } = {},
      stopDismiss = function stopDismiss(): void {
        stopDismissReference.current?.();
        stopDismissReference.current = undefined;
      },
      setOpen = function setOpen(isOpen: boolean): void {
        setOpenSignal(isOpen);
        stopDismiss();
        if (isOpen && !isDisposed) {
          stopDismissReference.current = startPopoverDismiss(
            createPopoverDismissHandlers({
              buttonReference,
              menuReference,
              revealScrollTargetsReference,
              setOpen,
            }),
          );
        }
      },
      openPopover = function openPopover(): void {
        if (options.revealOnOpen?.() === true) {
          revealScrollTargetsReference.current = moveAnchorIntoView(
            buttonReference.current ?? undefined,
          );
        } else {
          revealScrollTargetsReference.current = new Set();
        }
        setOpen(true);
      },
      position = function position(): PopoverPosition | undefined {
        return positionWhenOpen(openSignal(), rawPosition());
      },
      locationState: { key?: string } = {};
    onCleanup((): void => {
      isDisposed = true;
      stopDismiss();
    });
    if (tracksRouteChange) {
      createEffect(
        () => {
          const routeOptions = {
            closeOnRouteChange: options.closeOnRouteChange?.() === true,
            key: locationKey(),
          };
          return routeOptions;
        },
        (current) => {
          if (
            locationState.key !== undefined &&
            current.key !== locationState.key &&
            current.closeOnRouteChange
          ) {
            setOpen(false);
          }
          locationState.key = current.key;
        },
      );
    }
    createEffect(
      () => {
        const positionOptions = {
          align: options.align?.() ?? "start",
          open: openSignal(),
        };
        return positionOptions;
      },
      (current) => {
        if (!current.open) {
          return;
        }
        const button = buttonReference.current,
          menu = menuReference.current;
        if (!button || !menu) {
          return;
        }
        setRawPosition(positionPopover(button, menu, current.align));
      },
    );
    return {
      buttonReference,
      menuReference,
      open: openSignal,
      openPopover,
      position,
      setOpen,
    };
  };

export default useAnchoredPopover;
