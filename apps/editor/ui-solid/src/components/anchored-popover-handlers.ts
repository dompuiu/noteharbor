/* oxlint-disable typescript/prefer-readonly-parameter-types -- Anchored popover event handlers manage DOM events and mutable element boxes. */
import type AnchoredPopoverTypes from "./anchored-popover.types";

type AnchoredPopoverCloseOptions =
  AnchoredPopoverTypes["AnchoredPopoverCloseOptions"];
type PanelKeyDownHandler =
  | ((
      event: LockedDOMKeyboardEvent,
      panel: LockedHTMLDivElement | undefined,
    ) => void)
  | undefined;

interface AnchoredPopoverHandlerOptions {
  readonly buttonReference: { current?: LockedHTMLButtonElement };
  readonly getOnKeyDown: () => PanelKeyDownHandler;
  readonly menuReference: { current?: LockedHTMLDivElement };
  readonly open: () => boolean;
  readonly openPopover: () => void;
  readonly setOpen: (isOpen: boolean) => void;
  readonly triggerId: string;
}

interface AnchoredPopoverHandlers {
  readonly closePanel: (options?: AnchoredPopoverCloseOptions) => void;
  readonly handlePanelBlur: (event: LockedDOMFocusEvent) => void;
  readonly handlePanelKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly handleTriggerBlur: (event: LockedDOMFocusEvent) => void;
  readonly handleTriggerKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly toggle: (event: LockedDOMButtonEvent) => void;
}

const createClosePanel = function createClosePanel(
    setOpen: (isOpen: boolean) => void,
    triggerId: string,
  ): (options?: AnchoredPopoverCloseOptions) => void {
    return function closePanel({
      returnFocus = false,
    }: AnchoredPopoverCloseOptions = {}): void {
      setOpen(false);
      if (returnFocus) {
        document
          .querySelector<HTMLElement>(`[id="${CSS.escape(triggerId)}"]`)
          ?.focus();
      }
    };
  },
  createToggle = function createToggle(
    options: AnchoredPopoverHandlerOptions,
  ): (event: LockedDOMButtonEvent) => void {
    return function toggle(): void {
      if (options.open()) {
        options.setOpen(false);
        return;
      }
      options.openPopover();
    };
  },
  createTriggerKeyDownHandler = function createTriggerKeyDownHandler(
    options: AnchoredPopoverHandlerOptions,
    closePanel: (options?: AnchoredPopoverCloseOptions) => void,
  ): (event: LockedDOMKeyboardEvent) => void {
    return function handleTriggerKeyDown(event): void {
      // The trigger owns Escape only while the panel is open, where closing it
      // Is the first step. Closed, leaving the event alone lets the table's
      // Chrome rule clear a selection or a filter, as it does for the rest of
      // The rail.
      if (!options.open() || event.key !== "Escape") {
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
    options: AnchoredPopoverHandlerOptions,
  ): (event: LockedDOMFocusEvent) => void {
    return function handleTriggerBlur(event): void {
      if (
        !options.open() ||
        (event.relatedTarget instanceof Node &&
          options.menuReference.current?.contains(event.relatedTarget) === true)
      ) {
        return;
      }
      options.setOpen(false);
    };
  },
  createPanelKeyDownHandler = function createPanelKeyDownHandler(
    options: AnchoredPopoverHandlerOptions,
    closePanel: (options?: AnchoredPopoverCloseOptions) => void,
  ): (event: LockedDOMKeyboardEvent) => void {
    return function handlePanelKeyDown(event): void {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePanel({ returnFocus: true });
        return;
      }
      options.getOnKeyDown()?.(event, options.menuReference.current);
    };
  },
  // Tabbing out of the panel closes it; focus moving between its controls, or
  // Back to the trigger for a second look, stays inside.
  createPanelBlurHandler = function createPanelBlurHandler(
    options: AnchoredPopoverHandlerOptions,
  ): (event: LockedDOMFocusEvent) => void {
    return function handlePanelBlur(event): void {
      if (
        event.relatedTarget instanceof Node &&
        (options.menuReference.current?.contains(event.relatedTarget) ===
          true ||
          options.buttonReference.current?.contains(event.relatedTarget) ===
            true)
      ) {
        return;
      }
      options.setOpen(false);
    };
  },
  createAnchoredPopoverHandlers = function createAnchoredPopoverHandlers(
    options: AnchoredPopoverHandlerOptions,
  ): AnchoredPopoverHandlers {
    const closePanel = createClosePanel(options.setOpen, options.triggerId);
    return {
      closePanel,
      handlePanelBlur: createPanelBlurHandler(options),
      handlePanelKeyDown: createPanelKeyDownHandler(options, closePanel),
      handleTriggerBlur: createTriggerBlurHandler(options),
      handleTriggerKeyDown: createTriggerKeyDownHandler(options, closePanel),
      toggle: createToggle(options),
    };
  },
  anchoredPopoverHandlersModule = {
    createAnchoredPopoverHandlers,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { AnchoredPopoverHandlers };
export default anchoredPopoverHandlersModule;
