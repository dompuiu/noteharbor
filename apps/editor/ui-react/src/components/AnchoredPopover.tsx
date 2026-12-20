import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
} from "react";
import type {
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  Ref,
} from "react";
import { createPortal } from "react-dom";
import { useAnchoredPopover } from "../lib/useAnchoredPopover";

// The shared shell for the Table screen's button-anchored menus: the columns
// menu, the filter-field menu, and each row's actions menu (the collection
// actions menu reuses the row one). It owns the scaffold they used to repeat:
// the trigger's aria wiring, the panel portalled into <body> so the table's
// scroll containers cannot clip it, blur and outside-press dismissal, and
// Escape closing the panel and returning focus to the trigger.
// Callers own only what differs: the trigger's look, the panel's label and
// class, and any arrow-key handling inside the panel.
//
// `role` is the panel's role and also its `aria-haspopup` token, so it may
// only be "dialog" or "menu". `renderTrigger` receives `{ open, triggerProps }`:
// spread `triggerProps` on the trigger button and nothing else about open
// state needs wiring. A caller that has to compose a handler with the shell's
// (the row menu stops clicks from reaching the row) spreads the props first and
// delegates inside its own handler: `{...triggerProps}` then
// `onClick={(event) => { event.stopPropagation(); triggerProps.onClick(event); }}`.
// `initialFocus(panel)` names the control to focus when the panel opens; the
// panel itself is the fallback. `children` may be a function that receives
// `{ close }` when a control inside the panel has to dismiss it. `close()`
// leaves focus where the caller puts it; `close({ returnFocus: true })`
// returns focus to the trigger. Focus moving from the panel back to
// the trigger keeps the panel open; leaving the trigger for anything outside
// the panel closes it.
//
// `align`, `revealOnOpen` and `closeOnRouteChange` pass through to the
// anchoring hook: `align="end"` lines the panel's right edge up with the
// trigger's, `revealOnOpen` scrolls the trigger into view before measuring, and
// `closeOnRouteChange` dismisses the panel when navigation leaves the screen.
// A ref exposes `{ open }`, which takes the trigger click's path, reveal
// included, for a shortcut that opens the menu from outside the trigger.

interface AnchoredPopoverCloseOptions {
  returnFocus?: boolean;
}

interface AnchoredPopoverRenderArgs {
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

interface AnchoredPopoverProps {
  align?: "start" | "end";
  children?:
    | ReactNode
    | ((args: {
        close: (options?: AnchoredPopoverCloseOptions) => void;
      }) => ReactNode);
  className: string;
  closeOnRouteChange?: boolean;
  initialFocus?: (panel: HTMLElement) => Element | null;
  panelLabel: string;
  onKeyDown?: (
    event: ReactKeyboardEvent<HTMLDivElement>,
    panel: HTMLDivElement | null,
  ) => void;
  renderTrigger: (args: AnchoredPopoverRenderArgs) => ReactNode;
  revealOnOpen?: boolean;
  role?: "dialog" | "menu";
}

interface AnchoredPopoverHandle {
  open: () => void;
}

export const AnchoredPopover = forwardRef<
  AnchoredPopoverHandle,
  AnchoredPopoverProps
>(function AnchoredPopover(
  {
    align = "start",
    children,
    className,
    closeOnRouteChange = false,
    initialFocus,
    panelLabel,
    onKeyDown,
    renderTrigger,
    revealOnOpen = false,
    role = "dialog",
  }: AnchoredPopoverProps,
  ref,
) {
  const { buttonRef, menuRef, open, openPopover, position, setOpen } =
      useAnchoredPopover({ align, closeOnRouteChange, revealOnOpen }),
    panelId = useId(),
    triggerId = useId(),
    // The callbacks are read when the panel opens, not when it renders, so a
    // caller can pass a fresh arrow function without re-running the focus move
    // on every render.
    initialFocusRef = useRef(initialFocus),
    panelKeyDownRef = useRef(onKeyDown);

  useImperativeHandle(ref, () => ({ open: openPopover }), [openPopover]);

  useEffect(() => {
    initialFocusRef.current = initialFocus;
    panelKeyDownRef.current = onKeyDown;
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
    // first control exists or takes focus.
    {
      const focusTarget = initialFocusRef.current?.(panel) ?? panel;

      if (
        focusTarget instanceof HTMLElement ||
        focusTarget instanceof SVGElement
      ) {
        focusTarget.focus();
      }
    }
  }, [menuRef, open]);

  function closePanel({
    returnFocus = false,
  }: AnchoredPopoverCloseOptions = {}) {
    setOpen(false);

    if (returnFocus) {
      document.querySelector<HTMLElement>(`[id="${triggerId}"]`)?.focus();
    }
  }

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }

    openPopover();
  }

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    // The trigger owns Escape only while the panel is open, where closing it
    // is the first step. Closed, leaving the event alone lets the table's
    // chrome rule clear a selection or a filter, as it does for the rest of
    // the rail.
    if (!open || event.key !== "Escape") {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    closePanel({ returnFocus: true });
  }

  function handleTriggerBlur(event: ReactFocusEvent<HTMLButtonElement>) {
    // The panel stays open when focus returns to its trigger for a second
    // look, so the trigger is the one that has to close it when focus moves
    // on again; otherwise the panel would linger over the table through the
    // rest of the Tab stops.
    if (
      !open ||
      (event.relatedTarget instanceof Node &&
        menuRef.current?.contains(event.relatedTarget))
    ) {
      return;
    }

    setOpen(false);
  }

  function handlePanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePanel({ returnFocus: true });
      return;
    }

    // The caller navigates inside the panel it was handed; the shell keeps
    // the ref so the trigger's aria can point at the same element.
    panelKeyDownRef.current?.(event, menuRef.current);
  }

  function handlePanelBlur(event: ReactFocusEvent<HTMLDivElement>) {
    // Tabbing out of the panel closes it; focus moving between its controls,
    // or back to the trigger for a second look, stays inside.
    if (
      event.relatedTarget instanceof Node &&
      (menuRef.current?.contains(event.relatedTarget) ||
        buttonRef.current?.contains(event.relatedTarget))
    ) {
      return;
    }

    setOpen(false);
  }

  return (
    <>
      {renderTrigger({
        open,
        triggerProps: {
          "aria-controls": open ? panelId : undefined,
          "aria-expanded": open,
          "aria-haspopup": role,
          id: triggerId,
          onBlur: handleTriggerBlur,
          onClick: toggle,
          onKeyDown: handleTriggerKeyDown,
          ref: buttonRef,
        },
      })}
      {open
        ? createPortal(
            <div
              aria-label={panelLabel}
              className={className}
              id={panelId}
              onBlur={handlePanelBlur}
              onKeyDown={handlePanelKeyDown}
              ref={menuRef}
              role={role}
              style={{
                left: position?.left ?? 0,
                top: position?.top ?? 0,
              }}
              tabIndex={-1}
            >
              {typeof children === "function"
                ? children({ close: (options) => closePanel(options) })
                : children}
            </div>,
            document.body,
          )
        : null}
    </>
  );
});
