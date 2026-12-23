import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import anchoredPopoverPositionModule from "./anchored-popover-position";
import anchoredPopoverScrollModule from "./anchored-popover-scroll";
import { useLocation } from "react-router-dom";

const { positionPopover, positionWhenOpen } = anchoredPopoverPositionModule,
  { moveAnchorIntoView } = anchoredPopoverScrollModule,
  isNode = function isNode(
    target: LockedEventTarget | null | undefined,
  ): target is Node {
    return target instanceof Node;
  },
  closeOnOutsidePress = function closeOnOutsidePress(
    event: LockedDOMEvent,
    context: PopoverDismissContext,
  ): void {
    if (
      isNode(event.target) &&
      context.menuRef.current?.contains(event.target) === true
    ) {
      return;
    }

    if (
      isNode(event.target) &&
      context.buttonRef.current?.contains(event.target) === true
    ) {
      return;
    }

    context.setOpen(false);
  },
  closeOnMove = function closeOnMove(
    event: LockedDOMEvent,
    context: PopoverDismissContext,
  ): void {
    // The reveal that opened this menu moved these targets; ignore their
    // Scroll events so the menu is not dismissed the moment it appears.
    // Each target is dropped on its first event, so a later scroll by the
    // Collector still closes the menu.
    const targets = context.revealScrollTargetsRef.current;

    if (isNode(event.target) && targets.has(event.target)) {
      targets.delete(event.target);
      return;
    }

    context.setOpen(false);
  },
  useRouteChangeClose = function useRouteChangeClose(
    isCloseOnRouteChange: boolean,
    locationKey: string,
    setOpen: Dispatch<SetStateAction<boolean>>,
  ): void {
    const [previousLocationKey, setPreviousLocationKey] = useState(locationKey);

    if (previousLocationKey === locationKey) {
      return;
    }

    setPreviousLocationKey(locationKey);

    if (isCloseOnRouteChange) {
      setOpen(false);
    }
  },
  usePopoverDismiss = function usePopoverDismiss({
    buttonRef,
    menuRef,
    open,
    revealScrollTargetsRef,
    setOpen,
  }: PopoverDismissContext & { readonly open: boolean }): void {
    useEffect((): undefined | (() => void) => {
      if (!open) {
        return undefined;
      }

      const context = { buttonRef, menuRef, revealScrollTargetsRef, setOpen },
        handleOutsidePress = function handleOutsidePress(
          event: LockedDOMEvent,
        ): void {
          closeOnOutsidePress(event, context);
        },
        handleMove = function handleMove(event: LockedDOMEvent): void {
          closeOnMove(event, context);
        };

      document.addEventListener("mousedown", handleOutsidePress);
      document.addEventListener("touchstart", handleOutsidePress);
      window.addEventListener("scroll", handleMove, { capture: true });
      window.addEventListener("resize", handleMove);

      return (): void => {
        document.removeEventListener("mousedown", handleOutsidePress);
        document.removeEventListener("touchstart", handleOutsidePress);
        window.removeEventListener("scroll", handleMove, true);
        window.removeEventListener("resize", handleMove);
      };
    }, [buttonRef, menuRef, open, revealScrollTargetsRef, setOpen]);
  },
  usePopoverPositioning = function usePopoverPositioning({
    align,
    buttonRef,
    menuRef,
    open,
    setPosition,
  }: PopoverPositioningOptions): void {
    useLayoutEffect(() => {
      if (!open) {
        return;
      }

      const button = buttonRef.current,
        menu = menuRef.current;

      if (!button || !menu) {
        return;
      }

      setPosition(positionPopover(button, menu, align));
    }, [align, buttonRef, menuRef, open, setPosition]);
  },
  useAnchoredPopover = function useAnchoredPopover({
    align = "start",
    closeOnRouteChange = false,
    revealOnOpen = false,
  }: UseAnchoredPopoverOptions = {}): {
    buttonRef: RefObject<HTMLButtonElement | null>;
    menuRef: RefObject<HTMLDivElement | null>;
    open: boolean;
    openPopover: () => void;
    position: PopoverPosition | undefined;
    setOpen: Dispatch<SetStateAction<boolean>>;
  } {
    // Every open path goes through here so the anchor is in view before the
    // Menu measures and positions itself against it.
    const [open, setOpen] = useState<boolean>(false),
      [position, setPosition] = useState<PopoverPosition | undefined>(),
      buttonReference = useRef<HTMLButtonElement | null>(null),
      menuReference = useRef<HTMLDivElement | null>(null),
      revealScrollTargetsReference = useRef<Set<EventTarget>>(
        new Set<EventTarget>(),
      ),
      location = useLocation(),
      locationKey = `${location.pathname}${location.search}${location.hash}`,
      openPopover = function openPopover(): void {
        if (revealOnOpen) {
          revealScrollTargetsReference.current = moveAnchorIntoView(
            buttonReference.current ?? undefined,
          );
        } else {
          revealScrollTargetsReference.current = new Set<EventTarget>();
        }

        setOpen(true);
      };

    useRouteChangeClose(closeOnRouteChange, locationKey, setOpen);
    usePopoverDismiss({
      buttonRef: buttonReference,
      menuRef: menuReference,
      open,
      revealScrollTargetsRef: revealScrollTargetsReference,
      setOpen,
    });
    usePopoverPositioning({
      align,
      buttonRef: buttonReference,
      menuRef: menuReference,
      open,
      setPosition,
    });

    return {
      buttonRef: buttonReference,
      menuRef: menuReference,
      open,
      openPopover,
      position: positionWhenOpen(open, position),
      setOpen,
    };
  };

// Shared open state, positioning and dismissal for a button-anchored popover
// That is portalled into <body>. `align` chooses which button edge the menu
// Lines up with; `closeOnRouteChange` closes it when navigation would leave it
// Floating over a new screen; `revealOnOpen` scrolls the anchor into view
// First, for anchors that can sit outside the viewport when it opens.
interface UseAnchoredPopoverOptions {
  readonly align?: "start" | "end";
  readonly closeOnRouteChange?: boolean;
  readonly revealOnOpen?: boolean;
}

interface PopoverPosition {
  readonly left: number;
  readonly top: number;
}

interface PopoverDismissContext {
  readonly buttonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly revealScrollTargetsRef: LockedReferenceObject<
    Readonly<Set<LockedEventTarget>>
  >;
  readonly setOpen: Dispatch<SetStateAction<boolean>>;
}

interface PopoverPositioningOptions {
  readonly align: "start" | "end";
  readonly buttonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly open: boolean;
  readonly setPosition: Dispatch<SetStateAction<PopoverPosition | undefined>>;
}

export default useAnchoredPopover;
