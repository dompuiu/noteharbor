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
  useAnchoredPopoverFocus = function useAnchoredPopoverFocus({
    initialFocus,
    menuRef,
    onKeyDown,
    open,
  }: {
    readonly initialFocus: InitialFocusHandler | undefined;
    readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
    readonly onKeyDown: PanelKeyDownHandler;
    readonly open: boolean;
  }): { panelKeyDownRef: RefObject<PanelKeyDownHandler> } {
    const initialFocusReference = useRef(initialFocus),
      panelKeyDownReference = useRef(onKeyDown);

    useEffect(() => {
      initialFocusReference.current = initialFocus;
      panelKeyDownReference.current = onKeyDown;
    });

    useEffect(() => {
      if (!open) {
        return;
      }

      const panel = menuRef.current;

      if (!panel) {
        return;
      }

      // Focusing the panel keeps Escape and Tab working before the caller's
      // First control exists or takes focus.
      focusOpenedPanel(initialFocusReference.current, panel);
    }, [menuRef, open]);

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
  createTriggerBlurHandler = function createTriggerBlurHandler(
    isOpen: boolean,
    menuReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    setOpen: (isOpen: boolean) => void,
  ): TriggerBlurHandler {
    return function handleTriggerBlur(
      event: LockedReactFocusEvent<LockedHTMLButtonElement>,
    ) {
      // The panel stays open when focus returns to its trigger for a second
      // Look, so the trigger is the one that has to close it when focus moves
      // On again; otherwise the panel would linger over the table through the
      // Rest of the Tab stops.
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

      // The caller navigates inside the panel it was handed; the shell keeps
      // The ref so the trigger's aria can point at the same element.
      panelKeyDownReference.current?.(
        event,
        menuReference.current ?? undefined,
      );
    };
  },
  createPanelBlurHandler = function createPanelBlurHandler(
    menuReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    buttonReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    setOpen: (isOpen: boolean) => void,
  ): PanelBlurHandler {
    return function handlePanelBlur(
      event: LockedReactFocusEvent<LockedHTMLDivElement>,
    ) {
      // Tabbing out of the panel closes it; focus moving between its controls,
      // Or back to the trigger for a second look, stays inside.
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
  createAnchoredPopoverHandlers = function createAnchoredPopoverHandlers({
    buttonRef,
    menuRef,
    open,
    openPopover,
    panelKeyDownRef,
    setOpen,
    triggerId,
  }: AnchoredPopoverHandlerArguments): AnchoredPopoverHandlers {
    const closePanel = createClosePanel(setOpen, triggerId),
      toggle = createToggle(open, openPopover, setOpen),
      handleTriggerKeyDown = createTriggerKeyDownHandler(open, closePanel),
      handleTriggerBlur = createTriggerBlurHandler(open, menuRef, setOpen),
      handlePanelKeyDown = createPanelKeyDownHandler(
        closePanel,
        menuRef,
        panelKeyDownRef,
      ),
      handlePanelBlur = createPanelBlurHandler(menuRef, buttonRef, setOpen);

    return {
      closePanel,
      handlePanelBlur,
      handlePanelKeyDown,
      handleTriggerBlur,
      handleTriggerKeyDown,
      toggle,
    };
  },
  anchoredPopoverHandlersModule = {
    createAnchoredPopoverHandlers,
    useAnchoredPopoverFocus,
  };

export default anchoredPopoverHandlersModule;
