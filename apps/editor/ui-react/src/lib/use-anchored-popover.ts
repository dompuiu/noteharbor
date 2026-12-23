import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import domTypeGuards from "./dom-guards";
import { useLocation } from "react-router-dom";

// Gap between the anchor button and the floating menu, and the margin the
// Menu keeps from the viewport edges when it flips or slides into view.
const menuOffset = 6,
  viewportMargin = 12,
  // Breathing room the reveal leaves between the anchor and the scrollport edge.
  // The table floats its scrollbar over the right-hand 10px, so a minimal
  // `inline: "nearest"` reveal would leave the actions button half covered.
  revealMargin = 32,
  // `scrollIntoView` is only guaranteed to bring the anchor flush with the
  // Scrollport, which the table's floating scrollbar then covers. Pan any
  // Horizontal scroller further until the anchor keeps `revealMargin` on the
  // Side it landed closest to (clamped by the scroller's own scroll range).
  revealNodeHorizontally = function revealNodeHorizontally(
    node: LockedHTMLElement,
    anchorBox: LockedDOMRect,
  ): void {
    if (node.scrollWidth <= node.clientWidth) {
      return;
    }

    const box = node.getBoundingClientRect(),
      shortfallRight = anchorBox.right + revealMargin - box.right;

    if (shortfallRight > 0) {
      Reflect.set(node, "scrollLeft", node.scrollLeft + shortfallRight);
      return;
    }

    {
      const shortfallLeft = box.left + revealMargin - anchorBox.left;

      if (shortfallLeft > 0) {
        Reflect.set(node, "scrollLeft", node.scrollLeft - shortfallLeft);
      }
    }
  },
  addRevealMargin = function addRevealMargin(
    anchor: LockedHTMLElement,
    ancestors: readonly LockedHTMLElement[],
  ): void {
    const anchorBox = anchor.getBoundingClientRect();

    for (const node of ancestors) {
      revealNodeHorizontally(node, anchorBox);
    }
  },
  collectAncestors = function collectAncestors(
    anchor: LockedHTMLElement,
  ): readonly LockedHTMLElement[] {
    const ancestors: LockedHTMLElement[] = [];

    for (let node = anchor.parentElement; node; node = node.parentElement) {
      ancestors.push(node);
    }

    return ancestors;
  },
  recordMovedAncestors = function recordMovedAncestors(
    ancestors: readonly LockedHTMLElement[],
    before: readonly (readonly [number, number])[],
    targets: Readonly<Set<LockedEventTarget>>,
  ): void {
    const movedAncestors = ancestors.filter(
      function hasMoved(node, index): boolean {
        return (
          node.scrollLeft !== before[index][0] ||
          node.scrollTop !== before[index][1]
        );
      },
    );

    for (const node of movedAncestors) {
      targets.add(node);

      // A document scroll dispatches its event with the document as target,
      // Not its scrolling element.
      if (domTypeGuards.requireElement(node) === document.scrollingElement) {
        targets.add(document);
      }
    }
  },
  scrollAnchorIntoView = function scrollAnchorIntoView(
    anchor: LockedHTMLElement,
    targets: Readonly<Set<LockedEventTarget>>,
  ): void {
    const ancestors = collectAncestors(anchor),
      before = ancestors.map((node): readonly [number, number] => {
        const returnValue: [number, number] = [node.scrollLeft, node.scrollTop];
        return returnValue;
      });

    anchor.scrollIntoView({ block: "nearest", inline: "nearest" });
    addRevealMargin(anchor, ancestors);
    recordMovedAncestors(ancestors, before, targets);
  },
  // Scrolls an off-screen anchor into view and returns the scroll targets that
  // Actually moved. Their scroll events arrive after this call, so while the
  // Menu opens they record the reveal rather than the collector panning away
  // From it.
  moveAnchorIntoView = function moveAnchorIntoView(
    anchor: LockedHTMLElement | undefined,
  ): Set<EventTarget> {
    const targets = new Set<EventTarget>();

    if (!anchor?.scrollIntoView) {
      return targets;
    }

    scrollAnchorIntoView(anchor, targets);

    return targets;
  },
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
  popoverTop = function popoverTop(
    buttonRect: LockedDOMRect,
    menuRect: LockedDOMRect,
  ): number {
    let top = buttonRect.bottom + menuOffset;

    if (top + menuRect.height > window.innerHeight - viewportMargin) {
      top = Math.max(
        viewportMargin,
        buttonRect.top - menuRect.height - menuOffset,
      );
    }

    return top;
  },
  popoverLeft = function popoverLeft(
    buttonRect: LockedDOMRect,
    menuRect: LockedDOMRect,
    align: "start" | "end",
  ): number {
    let desiredLeft = buttonRect.left;

    if (align === "end") {
      desiredLeft = buttonRect.right - menuRect.width;
    }

    return Math.min(
      Math.max(viewportMargin, desiredLeft),
      Math.max(
        viewportMargin,
        window.innerWidth - menuRect.width - viewportMargin,
      ),
    );
  },
  positionPopover = function positionPopover(
    button: LockedHTMLButtonElement,
    menu: LockedHTMLDivElement,
    align: "start" | "end",
  ): PopoverPosition {
    const buttonRect = button.getBoundingClientRect(),
      menuRect = menu.getBoundingClientRect();

    return {
      left: popoverLeft(buttonRect, menuRect, align),
      top: popoverTop(buttonRect, menuRect),
    };
  },
  positionWhenOpen = function positionWhenOpen(
    isOpen: boolean,
    position: PopoverPosition | undefined,
  ): PopoverPosition | undefined {
    if (isOpen) {
      return position;
    }

    return undefined;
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
