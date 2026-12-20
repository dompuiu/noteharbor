import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router-dom";

// Gap between the anchor button and the floating menu, and the margin the
// Menu keeps from the viewport edges when it flips or slides into view.
let menuOffset = 6,
  viewportMargin = 12,
  // Breathing room the reveal leaves between the anchor and the scrollport edge.
  // The table floats its scrollbar over the right-hand 10px, so a minimal
  // `inline: "nearest"` reveal would leave the actions button half covered.
  revealMargin = 32,
  // `scrollIntoView` is only guaranteed to bring the anchor flush with the
  // Scrollport, which the table's floating scrollbar then covers. Pan any
  // Horizontal scroller further until the anchor keeps `revealMargin` on the
  // Side it landed closest to (clamped by the scroller's own scroll range).
  addRevealMargin = function addRevealMargin(
    anchor: HTMLElement,
    ancestors: HTMLElement[],
  ): void {
    const anchorBox = anchor.getBoundingClientRect();

    for (const node of ancestors) {
      if (node.scrollWidth <= node.clientWidth) {
        continue;
      }

      const box = node.getBoundingClientRect(),
        shortfallRight = anchorBox.right + revealMargin - box.right;

      if (shortfallRight > 0) {
        node.scrollLeft += shortfallRight;
        continue;
      }

      {
        const shortfallLeft = box.left + revealMargin - anchorBox.left;

        if (shortfallLeft > 0) {
          node.scrollLeft -= shortfallLeft;
        }
      }
    }
  },
  // Scrolls an off-screen anchor into view and returns the scroll targets that
  // Actually moved. Their scroll events arrive after this call, so while the
  // Menu opens they record the reveal rather than the collector panning away
  // From it.
  moveAnchorIntoView = function moveAnchorIntoView(
    anchor: HTMLElement | undefined,
  ): Set<EventTarget> {
    const targets = new Set<EventTarget>();

    if (!anchor?.scrollIntoView) {
      return targets;
    }

    {
      const ancestors: HTMLElement[] = [];
      for (let node = anchor.parentElement; node; node = node.parentElement) {
        ancestors.push(node);
      }

      {
        const before = ancestors.map((node): [number, number] => [
          node.scrollLeft,
          node.scrollTop,
        ]);
        anchor.scrollIntoView({ block: "nearest", inline: "nearest" });
        addRevealMargin(anchor, ancestors);

        ancestors.forEach((node, index) => {
          if (
            node.scrollLeft !== before[index][0] ||
            node.scrollTop !== before[index][1]
          ) {
            targets.add(node);

            // A document scroll dispatches its event with the document as target,
            // Not its scrolling element.
            if (node === document.scrollingElement) {
              targets.add(document);
            }
          }
        });
      }
    }

    return targets;
  },
  isNode = function isNode(
    target: EventTarget | null | undefined,
  ): target is Node {
    return target instanceof Node;
  };

export const useAnchoredPopover = function useAnchoredPopover({
  align = "start",
  closeOnRouteChange = false,
  revealOnOpen = false,
}: UseAnchoredPopoverOptions = {}) {
  const [open, setOpen] = useState<boolean>(false),
    [position, setPosition] = useState<PopoverPosition | undefined>(undefined),
    buttonRef = useRef<HTMLButtonElement | null>(null),
    menuRef = useRef<HTMLDivElement | null>(null),
    revealScrollTargetsRef = useRef<Set<EventTarget>>(new Set<EventTarget>()),
    location = useLocation(),
    locationKey = `${location.pathname}${location.search}${location.hash}`;
  // Every open path goes through here so the anchor is in view before the
  // Menu measures and positions itself against it.
  {
    const openPopover = useCallback(() => {
        if (revealOnOpen) {
          revealScrollTargetsRef.current = moveAnchorIntoView(
            buttonRef.current ?? undefined,
          );
        } else {
          revealScrollTargetsRef.current = new Set<EventTarget>();
        }

        setOpen(true);
      }, [revealOnOpen]),
      [previousLocationKey, setPreviousLocationKey] = useState(locationKey);
    if (previousLocationKey !== locationKey) {
      setPreviousLocationKey(locationKey);
      if (closeOnRouteChange) {
        setOpen(false);
      }
    }

    useEffect(() => {
      if (!open) {
        return;
      }

      const closeOnOutsidePress = function closeOnOutsidePress(
          event: Event,
        ): void {
          if (isNode(event.target) && menuRef.current?.contains(event.target)) {
            return;
          }

          if (
            isNode(event.target) &&
            buttonRef.current?.contains(event.target)
          ) {
            return;
          }

          setOpen(false);
        },
        closeOnMove = function closeOnMove(event: Event): void {
          // The reveal that opened this menu moved these targets; ignore their
          // Scroll events so the menu is not dismissed the moment it appears.
          // Each target is dropped on its first event, so a later scroll by the
          // Collector still closes the menu.
          if (
            isNode(event.target) &&
            revealScrollTargetsRef.current.has(event.target)
          ) {
            revealScrollTargetsRef.current.delete(event.target);
            return;
          }

          setOpen(false);
        };

      document.addEventListener("mousedown", closeOnOutsidePress);
      document.addEventListener("touchstart", closeOnOutsidePress);
      window.addEventListener("scroll", closeOnMove, true);
      window.addEventListener("resize", closeOnMove);

      return () => {
        document.removeEventListener("mousedown", closeOnOutsidePress);
        document.removeEventListener("touchstart", closeOnOutsidePress);
        window.removeEventListener("scroll", closeOnMove, true);
        window.removeEventListener("resize", closeOnMove);
      };
    }, [open]);

    useLayoutEffect(() => {
      if (!open) {
        return;
      }

      const button = buttonRef.current,
        menu = menuRef.current;

      if (!button || !menu) {
        return;
      }

      {
        const buttonRect = button.getBoundingClientRect(),
          menuRect = menu.getBoundingClientRect();
        let top = buttonRect.bottom + menuOffset;

        if (top + menuRect.height > window.innerHeight - viewportMargin) {
          top = Math.max(
            viewportMargin,
            buttonRect.top - menuRect.height - menuOffset,
          );
        }

        {
          let desiredLeft, left;
          if (align === "end") {
            desiredLeft = buttonRect.right - menuRect.width;
          } else {
            desiredLeft = buttonRect.left;
          }

          left = Math.min(
            Math.max(viewportMargin, desiredLeft),
            Math.max(
              viewportMargin,
              window.innerWidth - menuRect.width - viewportMargin,
            ),
          );

          setPosition({ left, top });
        }
      }
    }, [align, open]);

    let positionValue;
    if (open) {
      positionValue = position;
    } else {
      positionValue = undefined;
    }
    return {
      buttonRef,
      menuRef,
      open,
      openPopover,
      position: positionValue,
      setOpen,
    };
  }
};

// Shared open state, positioning and dismissal for a button-anchored popover
// That is portalled into <body>. `align` chooses which button edge the menu
// Lines up with; `closeOnRouteChange` closes it when navigation would leave it
// Floating over a new screen; `revealOnOpen` scrolls the anchor into view
// First, for anchors that can sit outside the viewport when it opens.
interface UseAnchoredPopoverOptions {
  align?: "start" | "end";
  closeOnRouteChange?: boolean;
  revealOnOpen?: boolean;
}

interface PopoverPosition {
  left: number;
  top: number;
}
