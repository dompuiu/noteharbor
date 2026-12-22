import {
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import useAnchoredPopover from "../lib/use-anchored-popover";

// The shared shell for the Table screen's button-anchored menus: the columns
// Menu, the filter-field menu, and each row's actions menu (the collection
// Actions menu reuses the row one). It owns the scaffold they used to repeat:
// The trigger's aria wiring, the panel portalled into <body> so the table's
// Scroll containers cannot clip it, blur and outside-press dismissal, and
// Escape closing the panel and returning focus to the trigger.
// Callers own only what differs: the trigger's look, the panel's label and
// Class, and any arrow-key handling inside the panel.
//
// `role` is the panel's role and also its `aria-haspopup` token, so it may
// Only be "dialog" or "menu". `renderTrigger` receives `{ open, triggerProps }`:
// Spread `triggerProps` on the trigger button and nothing else about open
// State needs wiring. A caller that has to compose a handler with the shell's
// (the row menu stops clicks from reaching the row) spreads the props first and
// Delegates inside its own handler: `{...triggerProps}` then
// `onClick={(event) => { event.stopPropagation(); triggerProps.onClick(event); }}`.
// `initialFocus(panel)` names the control to focus when the panel opens; the
// Panel itself is the fallback. `children` may be a function that receives
// `{ close }` when a control inside the panel has to dismiss it. `close()`
// Leaves focus where the caller puts it; `close({ returnFocus: true })`
// Returns focus to the trigger. Focus moving from the panel back to
// The trigger keeps the panel open; leaving the trigger for anything outside
// The panel closes it.
//
// `align`, `revealOnOpen` and `closeOnRouteChange` pass through to the
// Anchoring hook: `align="end"` lines the panel's right edge up with the
// Trigger's, `revealOnOpen` scrolls the trigger into view before measuring, and
// `closeOnRouteChange` dismisses the panel when navigation leaves the screen.
// A ref exposes `{ open }`, which takes the trigger click's path, reveal
// Included, for a shortcut that opens the menu from outside the trigger.

interface AnchoredPopoverCloseOptions {
  returnFocus?: boolean;
}

interface AnchoredPopoverRenderArguments {
  open: boolean;
  triggerProps: {
    "aria-controls": string | undefined;
    "aria-expanded": boolean;
    "aria-haspopup": "dialog" | "menu";
    id: string;
    onBlur: (event: ReactFocusEvent<HTMLButtonElement>) => void;
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
    ref: Ref<HTMLButtonElement>;
  };
}

interface AnchoredPopoverProperties {
  align?: "start" | "end";
  children?:
    | ReactNode
    | ((arguments_: {
        close: (options?: AnchoredPopoverCloseOptions) => void;
      }) => ReactNode);
  panelClass: string;
  closeOnRouteChange?: boolean;
  initialFocus?: (panel: HTMLElement) => Element | undefined;
  panelLabel: string;
  onKeyDown?: (
    event: ReactKeyboardEvent<HTMLDivElement>,
    panel: HTMLDivElement | undefined,
  ) => void;
  renderTrigger: (arguments_: AnchoredPopoverRenderArguments) => ReactNode;
  revealOnOpen?: boolean;
  role?: "dialog" | "menu";
}

interface AnchoredPopoverHandle {
  open: () => void;
}

type PanelKeyDownHandler = AnchoredPopoverProperties["onKeyDown"];
type ClosePanelHandler = (options?: AnchoredPopoverCloseOptions) => void;
type TriggerKeyDownHandler = (
  event: ReactKeyboardEvent<HTMLButtonElement>,
) => void;
type TriggerBlurHandler = (event: ReactFocusEvent<HTMLButtonElement>) => void;
type PanelKeyDownEventListener = (
  event: ReactKeyboardEvent<HTMLDivElement>,
) => void;
type PanelBlurHandler = (event: ReactFocusEvent<HTMLDivElement>) => void;

interface AnchoredPopoverHandlers {
  closePanel: ClosePanelHandler;
  handlePanelBlur: PanelBlurHandler;
  handlePanelKeyDown: PanelKeyDownEventListener;
  handleTriggerBlur: TriggerBlurHandler;
  handleTriggerKeyDown: TriggerKeyDownHandler;
  toggle: () => void;
}

interface AnchoredPopoverHandlerArguments {
  buttonRef: RefObject<HTMLButtonElement | null>;
  menuRef: RefObject<HTMLDivElement | null>;
  open: boolean;
  openPopover: () => void;
  panelKeyDownRef: RefObject<PanelKeyDownHandler>;
  setOpen: (isOpen: boolean) => void;
  triggerId: string;
}

interface RenderAnchoredPanelArguments {
  children: AnchoredPopoverProperties["children"];
  panelClass: string;
  closePanel: ClosePanelHandler;
  menuRef: RefObject<HTMLDivElement | null>;
  onBlur: PanelBlurHandler;
  onKeyDown: PanelKeyDownEventListener;
  open: boolean;
  panelId: string;
  panelLabel: string;
  position: { left: number; top: number } | undefined;
  role: "dialog" | "menu";
}

const focusOpenedPanel = function focusOpenedPanel(
    initialFocus: AnchoredPopoverProperties["initialFocus"],
    panel: HTMLDivElement,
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
    initialFocus: AnchoredPopoverProperties["initialFocus"];
    menuRef: RefObject<HTMLDivElement | null>;
    onKeyDown: PanelKeyDownHandler;
    open: boolean;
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
    }: AnchoredPopoverCloseOptions = {}) {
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
      event: ReactKeyboardEvent<HTMLButtonElement>,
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
    menuReference: RefObject<HTMLDivElement | null>,
    setOpen: (isOpen: boolean) => void,
  ): TriggerBlurHandler {
    return function handleTriggerBlur(
      event: ReactFocusEvent<HTMLButtonElement>,
    ) {
      // The panel stays open when focus returns to its trigger for a second
      // Look, so the trigger is the one that has to close it when focus moves
      // On again; otherwise the panel would linger over the table through the
      // Rest of the Tab stops.
      if (
        !isOpen ||
        (event.relatedTarget instanceof Node &&
          menuReference.current?.contains(event.relatedTarget))
      ) {
        return;
      }

      setOpen(false);
    };
  },
  createPanelKeyDownHandler = function createPanelKeyDownHandler(
    closePanel: ClosePanelHandler,
    menuReference: RefObject<HTMLDivElement | null>,
    panelKeyDownReference: RefObject<PanelKeyDownHandler>,
  ): PanelKeyDownEventListener {
    return function handlePanelKeyDown(
      event: ReactKeyboardEvent<HTMLDivElement>,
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
    menuReference: RefObject<HTMLDivElement | null>,
    buttonReference: RefObject<HTMLButtonElement | null>,
    setOpen: (isOpen: boolean) => void,
  ): PanelBlurHandler {
    return function handlePanelBlur(event: ReactFocusEvent<HTMLDivElement>) {
      // Tabbing out of the panel closes it; focus moving between its controls,
      // Or back to the trigger for a second look, stays inside.
      if (
        event.relatedTarget instanceof Node &&
        (menuReference.current?.contains(event.relatedTarget) ||
          buttonReference.current?.contains(event.relatedTarget))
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
  renderAnchoredPanel = function renderAnchoredPanel({
    children,
    panelClass,
    closePanel,
    menuRef,
    onBlur,
    onKeyDown,
    open,
    panelId,
    panelLabel,
    position,
    role,
  }: RenderAnchoredPanelArguments): ReactNode {
    if (!open) {
      return undefined;
    }

    let content;

    if (typeof children === "function") {
      content = children({ close: (options) => closePanel(options) });
    } else {
      content = children;
    }

    return createPortal(
      <div
        aria-label={panelLabel}
        className={panelClass}
        id={panelId}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        ref={menuRef}
        role={role}
        style={{
          left: position?.left ?? 0,
          top: position?.top ?? 0,
        }}
        tabIndex={-1}
      >
        {content}
      </div>,
      document.body,
    );
  },
  triggerControlsId = function triggerControlsId(
    isOpen: boolean,
    panelId: string,
  ): string | undefined {
    if (isOpen) {
      return panelId;
    }
    return undefined;
  },
  AnchoredPopover = forwardRef<
    AnchoredPopoverHandle,
    AnchoredPopoverProperties
  >(function AnchoredPopover(
    {
      align = "start",
      children,
      closeOnRouteChange = false,
      initialFocus,
      panelClass,
      panelLabel,
      onKeyDown,
      renderTrigger,
      revealOnOpen = false,
      role = "dialog",
    }: AnchoredPopoverProperties,
    reference,
  ) {
    const { buttonRef, menuRef, open, openPopover, position, setOpen } =
        useAnchoredPopover({ align, closeOnRouteChange, revealOnOpen }),
      panelId = useId(),
      triggerId = useId(),
      // The callbacks are read when the panel opens, not when it renders, so a
      // Caller can pass a fresh arrow function without re-running the focus move
      // On every render.
      { panelKeyDownRef } = useAnchoredPopoverFocus({
        initialFocus,
        menuRef,
        onKeyDown,
        open,
      }),
      handlers = createAnchoredPopoverHandlers({
        buttonRef,
        menuRef,
        open,
        openPopover,
        panelKeyDownRef,
        setOpen,
        triggerId,
      }),
      content = renderAnchoredPanel({
        children,
        closePanel: handlers.closePanel,
        menuRef,
        onBlur: handlers.handlePanelBlur,
        onKeyDown: handlers.handlePanelKeyDown,
        open,
        panelClass,
        panelId,
        panelLabel,
        position,
        role,
      });

    useImperativeHandle(reference, () => ({ open: openPopover }), [
      openPopover,
    ]);

    return (
      <>
        {renderTrigger({
          open,
          triggerProps: {
            "aria-controls": triggerControlsId(open, panelId),
            "aria-expanded": open,
            "aria-haspopup": role,
            id: triggerId,
            onBlur: handlers.handleTriggerBlur,
            onClick: handlers.toggle,
            onKeyDown: handlers.handleTriggerKeyDown,
            ref: buttonRef,
          },
        })}
        {content}
      </>
    );
  });

export default AnchoredPopover;
