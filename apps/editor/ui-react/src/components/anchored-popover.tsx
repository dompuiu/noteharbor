import {
  type JSX,
  type ReactNode,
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
  readonly returnFocus?: boolean;
}

interface AnchoredPopoverRenderArguments {
  readonly open: boolean;
  readonly triggerProps: {
    readonly "aria-controls": string | undefined;
    readonly "aria-expanded": boolean;
    readonly "aria-haspopup": "dialog" | "menu";
    readonly id: string;
    readonly onBlur: (
      event: LockedReactFocusEvent<LockedHTMLButtonElement>,
    ) => void;
    readonly onClick: (
      event: LockedReactMouseEvent<LockedHTMLButtonElement>,
    ) => void;
    readonly onKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
    ) => void;
    readonly ref: (element: LockedHTMLButtonElement | null) => void;
  };
}

interface AnchoredPopoverProperties {
  readonly align?: "start" | "end";
  readonly children?:
    | LockedReactNode
    | ((arguments_: {
        readonly close: (options?: AnchoredPopoverCloseOptions) => void;
      }) => LockedReactNode);
  readonly panelClass: string;
  readonly closeOnRouteChange?: boolean;
  readonly initialFocus?: (
    panel: LockedHTMLElement,
  ) => LockedElement | undefined;
  readonly panelLabel: string;
  readonly onKeyDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    panel: LockedHTMLDivElement | undefined,
  ) => void;
  readonly renderTrigger: (
    arguments_: AnchoredPopoverRenderArguments,
  ) => LockedReactNode;
  readonly revealOnOpen?: boolean;
  readonly role?: "dialog" | "menu";
}

interface AnchoredPopoverHandle {
  readonly open: () => void;
}

type PanelKeyDownHandler = AnchoredPopoverProperties["onKeyDown"];
type ClosePanelHandler = (options?: AnchoredPopoverCloseOptions) => void;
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

interface RenderAnchoredPanelArguments {
  readonly children: AnchoredPopoverProperties["children"];
  readonly panelClass: string;
  readonly closePanel: ClosePanelHandler;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly onBlur: PanelBlurHandler;
  readonly onKeyDown: PanelKeyDownEventListener;
  readonly open: boolean;
  readonly panelId: string;
  readonly panelLabel: string;
  readonly position:
    | { readonly left: number; readonly top: number }
    | undefined;
  readonly role: "dialog" | "menu";
}

const focusOpenedPanel = function focusOpenedPanel(
    initialFocus: AnchoredPopoverProperties["initialFocus"],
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
    readonly initialFocus: AnchoredPopoverProperties["initialFocus"];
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

    const content = (function resolvePanelContent(): LockedReactNode {
      if (typeof children === "function") {
        return children({
          close: (options) => {
            closePanel(options);
          },
        });
      }
      return children;
    })();

    return createPortal(
      <div
        aria-label={panelLabel}
        className={panelClass}
        id={panelId}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(menuRef, "current", element);
        }}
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
  AnchoredPopoverRender = function AnchoredPopoverRender(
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
    reference: LockedForwardedReference<AnchoredPopoverHandle>,
  ): JSX.Element {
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
            ref: (element: LockedHTMLButtonElement | null): void => {
              Reflect.set(buttonRef, "current", element);
            },
          },
        })}
        {content}
      </>
    );
  },
  AnchoredPopover = forwardRef<
    AnchoredPopoverHandle,
    AnchoredPopoverProperties
  >(AnchoredPopoverRender);

export default AnchoredPopover;
