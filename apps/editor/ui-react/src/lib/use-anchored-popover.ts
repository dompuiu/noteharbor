import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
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
    // Ignore the reveal's own first scroll events; a later scroll still closes.
    const targets = context.revealScrollTargetsRef.current;
    if (isNode(event.target) && targets.has(event.target)) {
      targets.delete(event.target);
      return;
    }
    context.setOpen(false);
  },
  createPopoverDismissHandlers = function createPopoverDismissHandlers(
    context: PopoverDismissContext,
  ): PopoverDismissHandlers {
    return {
      handleMove: (event): void => {
        closeOnMove(event, context);
      },
      handleOutsidePress: (event): void => {
        closeOnOutsidePress(event, context);
      },
    };
  },
  startPopoverDismiss = function startPopoverDismiss(
    handlers: PopoverDismissHandlers,
  ): () => void {
    const { handleMove, handleOutsidePress } = handlers;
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
  usePopoverLocationKey = function usePopoverLocationKey(): string {
    const location = useLocation();
    return `${location.pathname}${location.search}${location.hash}`;
  },
  usePopoverReferences = function usePopoverReferences(): PopoverReferences {
    const buttonReference = useRef<HTMLButtonElement | null>(null),
      menuReference = useRef<HTMLDivElement | null>(null),
      revealScrollTargetsReference = useRef<Set<EventTarget>>(
        new Set<EventTarget>(),
      );
    return {
      buttonReference,
      menuReference,
      revealScrollTargetsReference,
    };
  },
  setRevealScrollTargets = function setRevealScrollTargets(
    isRevealOnOpen: boolean,
    references: PopoverReferences,
  ): void {
    if (!isRevealOnOpen) {
      Reflect.set(
        references.revealScrollTargetsReference,
        "current",
        new Set<EventTarget>(),
      );
      return;
    }
    Reflect.set(
      references.revealScrollTargetsReference,
      "current",
      moveAnchorIntoView(references.buttonReference.current ?? undefined),
    );
  },
  createPopoverOpenHandler = function createPopoverOpenHandler(
    options: UseAnchoredPopoverOptions,
    references: PopoverReferences,
    setOpen: Dispatch<SetStateAction<boolean>>,
  ): () => void {
    return (): void => {
      setRevealScrollTargets(options.revealOnOpen ?? false, references);
      setOpen(true);
    };
  },
  usePopoverDismiss = function usePopoverDismiss(
    context: PopoverDismissContext & { readonly open: boolean },
  ): void {
    const startDismiss = useEffectEvent((): (() => void) | undefined => {
      if (!context.open) {
        return undefined;
      }
      return startPopoverDismiss(createPopoverDismissHandlers(context));
    });
    useEffect(
      () => startDismiss(),
      [
        context.buttonRef,
        context.menuRef,
        context.open,
        context.revealScrollTargetsRef,
        context.setOpen,
      ],
    );
  },
  usePopoverPositioning = function usePopoverPositioning(
    options: PopoverPositioningOptions,
  ): void {
    const { align, buttonRef, menuRef, open, setPosition } = options;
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
  useAnchoredPopoverState = function useAnchoredPopoverState(
    options: UseAnchoredPopoverOptions,
  ): AnchoredPopoverState {
    const [open, setOpen] = useState<boolean>(false),
      [position, setPosition] = useState<PopoverPosition | undefined>(),
      references = usePopoverReferences(),
      locationKey = usePopoverLocationKey(),
      openPopover = createPopoverOpenHandler(options, references, setOpen);
    return {
      locationKey,
      open,
      openPopover,
      position,
      references,
      setOpen,
      setPosition,
    };
  },
  useAnchoredPopoverRouteClose = function useAnchoredPopoverRouteClose(
    options: UseAnchoredPopoverOptions,
    state: AnchoredPopoverState,
  ): void {
    useRouteChangeClose(
      options.closeOnRouteChange ?? false,
      state.locationKey,
      state.setOpen,
    );
  },
  useAnchoredPopoverDismiss = function useAnchoredPopoverDismiss(
    state: AnchoredPopoverState,
  ): void {
    usePopoverDismiss({
      buttonRef: state.references.buttonReference,
      menuRef: state.references.menuReference,
      open: state.open,
      revealScrollTargetsRef: state.references.revealScrollTargetsReference,
      setOpen: state.setOpen,
    });
  },
  useAnchoredPopoverPositioning = function useAnchoredPopoverPositioning(
    options: UseAnchoredPopoverOptions,
    state: AnchoredPopoverState,
  ): void {
    usePopoverPositioning({
      align: options.align ?? "start",
      buttonRef: state.references.buttonReference,
      menuRef: state.references.menuReference,
      open: state.open,
      setPosition: state.setPosition,
    });
  },
  createAnchoredPopoverResult = function createAnchoredPopoverResult(
    state: AnchoredPopoverState,
  ): AnchoredPopoverResult {
    return {
      buttonRef: state.references.buttonReference,
      menuRef: state.references.menuReference,
      open: state.open,
      openPopover: state.openPopover,
      position: positionWhenOpen(state.open, state.position),
      setOpen: state.setOpen,
    };
  },
  // Every open path goes through here so the anchor is in view before the
  // Menu measures and positions itself against it.
  useAnchoredPopover = function useAnchoredPopover(
    options: UseAnchoredPopoverOptions = {},
  ): AnchoredPopoverResult {
    const state = useAnchoredPopoverState(options);
    useAnchoredPopoverRouteClose(options, state);
    useAnchoredPopoverDismiss(state);
    useAnchoredPopoverPositioning(options, state);
    return createAnchoredPopoverResult(state);
  };
// Shared open state, positioning, and dismissal for a button-anchored popover.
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
interface PopoverDismissHandlers {
  readonly handleMove: (event: LockedDOMEvent) => void;
  readonly handleOutsidePress: (event: LockedDOMEvent) => void;
}
interface PopoverReferences {
  readonly buttonReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly menuReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly revealScrollTargetsReference: LockedReferenceObject<
    Readonly<Set<LockedEventTarget>>
  >;
}
interface AnchoredPopoverState {
  readonly locationKey: string;
  readonly open: boolean;
  readonly openPopover: () => void;
  readonly position: PopoverPosition | undefined;
  readonly references: PopoverReferences;
  readonly setOpen: Dispatch<SetStateAction<boolean>>;
  readonly setPosition: Dispatch<SetStateAction<PopoverPosition | undefined>>;
}
interface AnchoredPopoverResult {
  readonly buttonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly open: boolean;
  readonly openPopover: () => void;
  readonly position: PopoverPosition | undefined;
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
