import { type RefObject, useEffect, useRef } from "react";

type ClosePanelHandler = (options?: { readonly returnFocus?: boolean }) => void;
type InitialFocusHandler = (
  panel: LockedHTMLElement,
) => LockedElement | undefined;
type PanelKeyDownHandler =
  | ((
      event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
      panel: LockedHTMLDivElement | undefined,
    ) => void)
  | undefined;
type TriggerKeyDownHandler = (
  event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
) => void;
type TriggerBlurHandler = (
  event: LockedReactFocusEvent<LockedHTMLButtonElement>,
) => void;
type PanelKeyDownEventListener = (
  event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
) => void;
type PanelBlurHandler = (
  event: LockedReactFocusEvent<LockedHTMLDivElement>,
) => void;

interface AnchoredPopoverHandlers {
  readonly closePanel: ClosePanelHandler;
  readonly handlePanelBlur: PanelBlurHandler;
  readonly handlePanelKeyDown: PanelKeyDownEventListener;
  readonly handleTriggerBlur: TriggerBlurHandler;
  readonly handleTriggerKeyDown: TriggerKeyDownHandler;
  readonly toggle: () => void;
}

interface UseAnchoredPopoverFocusOptions {
  readonly initialFocus: InitialFocusHandler | undefined;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly onKeyDown: PanelKeyDownHandler;
  readonly open: boolean;
}

interface AnchoredPopoverHandlerArguments {
  readonly buttonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly open: boolean;
  readonly openPopover: () => void;
  readonly panelKeyDownRef: LockedReferenceObject<PanelKeyDownHandler>;
  readonly setOpen: (isOpen: boolean) => void;
  readonly triggerId: string;
}

const focusOpenedPanel = function focusOpenedPanel(
    initialFocus: InitialFocusHandler | undefined,
    panel: LockedHTMLDivElement,
  ): void {
    const focusTarget = initialFocus?.(panel) ?? panel;

    if (
      focusTarget instanceof HTMLElement ||
      focusTarget instanceof SVGElement
    ) {
      focusTarget.focus();
    }
  },
  // Focusing the panel keeps Escape and Tab working before the caller's first
  // Control exists or takes focus.
  useOpenedPanelFocus = function useOpenedPanelFocus(
    menuReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    isOpen: boolean,
    initialFocusReference: LockedReferenceObject<
      InitialFocusHandler | undefined
    >,
  ): void {
    useEffect(() => {
      if (!isOpen) {
        return;
      }
      const panel = menuReference.current;
      if (!panel) {
        return;
      }
      focusOpenedPanel(initialFocusReference.current, panel);
    }, [initialFocusReference, isOpen, menuReference]);
  },
  useAnchoredPopoverFocus = function useAnchoredPopoverFocus({
    initialFocus,
    menuRef,
    onKeyDown,
    open,
  }: UseAnchoredPopoverFocusOptions): {
    panelKeyDownRef: RefObject<PanelKeyDownHandler>;
  } {
    const initialFocusReference = useRef(initialFocus),
      panelKeyDownReference = useRef(onKeyDown);

    useEffect(() => {
      initialFocusReference.current = initialFocus;
      panelKeyDownReference.current = onKeyDown;
    });
    useOpenedPanelFocus(menuRef, open, initialFocusReference);
    return { panelKeyDownRef: panelKeyDownReference };
  },
  createClosePanel = function createClosePanel(
    setOpen: (isOpen: boolean) => void,
    triggerId: string,
  ): ClosePanelHandler {
    return function closePanel({
      returnFocus = false,
    }: { readonly returnFocus?: boolean } = {}) {
      setOpen(false);

      if (returnFocus) {
        document
          .querySelector<HTMLElement>(`[id="${CSS.escape(triggerId)}"]`)
          ?.focus();
      }
    };
  },
  createToggle = function createToggle(
    isOpen: boolean,
    openPopover: () => void,
    setOpen: (isOpen: boolean) => void,
  ): () => void {
    return function toggle() {
      if (isOpen) {
        setOpen(false);
        return;
      }

      openPopover();
    };
  },
  createTriggerKeyDownHandler = function createTriggerKeyDownHandler(
    isOpen: boolean,
    closePanel: ClosePanelHandler,
  ): TriggerKeyDownHandler {
    return function handleTriggerKeyDown(
      event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
    ) {
      // The trigger owns Escape only while the panel is open, where closing it
      // Is the first step. Closed, leaving the event alone lets the table's
      // Chrome rule clear a selection or a filter, as it does for the rest of
      // The rail.
      if (!isOpen || event.key !== "Escape") {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      closePanel({ returnFocus: true });
    };
  },
  // The panel stays open when focus returns to its trigger for a second look,
  // So the trigger is the one that has to close it when focus moves on again;
  // Otherwise the panel would linger over the table through the rest of the
  // Tab stops.
  createTriggerBlurHandler = function createTriggerBlurHandler(
    isOpen: boolean,
    menuReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    setOpen: (isOpen: boolean) => void,
  ): TriggerBlurHandler {
    return function handleTriggerBlur(
      event: LockedReactFocusEvent<LockedHTMLButtonElement>,
    ) {
      if (
        !isOpen ||
        (event.relatedTarget instanceof Node &&
          menuReference.current?.contains(event.relatedTarget) === true)
      ) {
        return;
      }

      setOpen(false);
    };
  },
  // The caller navigates inside the panel it was handed; the shell keeps the
  // Ref so the trigger's aria can point at the same element.
  createPanelKeyDownHandler = function createPanelKeyDownHandler(
    closePanel: ClosePanelHandler,
    menuReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    panelKeyDownReference: LockedReferenceObject<PanelKeyDownHandler>,
  ): PanelKeyDownEventListener {
    return function handlePanelKeyDown(
      event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    ) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePanel({ returnFocus: true });
        return;
      }
      panelKeyDownReference.current?.(
        event,
        menuReference.current ?? undefined,
      );
    };
  },
  // Tabbing out of the panel closes it; focus moving between its controls, or
  // Back to the trigger for a second look, stays inside.
  createPanelBlurHandler = function createPanelBlurHandler(
    menuReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    buttonReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    setOpen: (isOpen: boolean) => void,
  ): PanelBlurHandler {
    return function handlePanelBlur(
      event: LockedReactFocusEvent<LockedHTMLDivElement>,
    ) {
      if (
        event.relatedTarget instanceof Node &&
        (menuReference.current?.contains(event.relatedTarget) === true ||
          buttonReference.current?.contains(event.relatedTarget) === true)
      ) {
        return;
      }

      setOpen(false);
    };
  },
  createTriggerHandlers = function createTriggerHandlers(
    options: AnchoredPopoverHandlerArguments,
    closePanel: ClosePanelHandler,
  ): Pick<
    AnchoredPopoverHandlers,
    "handleTriggerBlur" | "handleTriggerKeyDown" | "toggle"
  > {
    const { menuRef, open, openPopover, setOpen } = options;
    return {
      handleTriggerBlur: createTriggerBlurHandler(open, menuRef, setOpen),
      handleTriggerKeyDown: createTriggerKeyDownHandler(open, closePanel),
      toggle: createToggle(open, openPopover, setOpen),
    };
  },
  createPanelHandlers = function createPanelHandlers(
    options: AnchoredPopoverHandlerArguments,
    closePanel: ClosePanelHandler,
  ): Pick<AnchoredPopoverHandlers, "handlePanelBlur" | "handlePanelKeyDown"> {
    const { buttonRef, menuRef, panelKeyDownRef, setOpen } = options;
    return {
      handlePanelBlur: createPanelBlurHandler(menuRef, buttonRef, setOpen),
      handlePanelKeyDown: createPanelKeyDownHandler(
        closePanel,
        menuRef,
        panelKeyDownRef,
      ),
    };
  },
  createAnchoredPopoverHandlers = function createAnchoredPopoverHandlers(
    options: AnchoredPopoverHandlerArguments,
  ): AnchoredPopoverHandlers {
    const closePanel = createClosePanel(options.setOpen, options.triggerId);
    return {
      ...createPanelHandlers(options, closePanel),
      ...createTriggerHandlers(options, closePanel),
      closePanel,
    };
  },
  anchoredPopoverHandlersModule = {
    createAnchoredPopoverHandlers,
    useAnchoredPopoverFocus,
  };

export default anchoredPopoverHandlersModule;
