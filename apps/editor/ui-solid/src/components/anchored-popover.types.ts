import type { JSX } from "@solidjs/web";

interface AnchoredPopoverCloseOptions {
  readonly returnFocus?: boolean;
}

interface AnchoredPopoverTriggerProperties {
  readonly "aria-controls": string | undefined;
  readonly "aria-expanded": "true" | "false";
  readonly "aria-haspopup": "dialog" | "menu";
  readonly id: string;
  readonly onFocusOut: (event: LockedDOMFocusEvent) => void;
  readonly onClick: (event: LockedDOMButtonEvent) => void;
  readonly onKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly ref: (element: LockedHTMLButtonElement | null) => void;
}

interface AnchoredPopoverRenderArguments {
  readonly open: () => boolean;
  readonly triggerProps: AnchoredPopoverTriggerProperties;
}

type AnchoredPopoverPanelContent =
  | ReadonlyContent
  | ((arguments_: {
      readonly close: (options?: AnchoredPopoverCloseOptions) => void;
    }) => ReadonlyContent);

interface AnchoredPopoverProperties {
  readonly align?: "start" | "end";
  readonly children?: AnchoredPopoverPanelContent;
  readonly closeOnRouteChange?: boolean;
  readonly initialFocus?: (
    panel: LockedHTMLElement,
  ) => LockedElement | undefined;
  readonly onHandle?: (handle?: AnchoredPopoverHandle) => void;
  readonly onKeyDown?: (
    event: LockedDOMKeyboardEvent,
    panel: LockedHTMLDivElement | undefined,
  ) => void;
  readonly panelClass: string;
  readonly panelLabel: string;
  readonly renderTrigger: (
    arguments_: AnchoredPopoverRenderArguments,
  ) => JSX.Element;
  readonly revealOnOpen?: boolean;
  readonly role?: "dialog" | "menu";
}

interface AnchoredPopoverHandle {
  readonly open: () => void;
}

export default interface AnchoredPopoverTypes {
  readonly AnchoredPopoverCloseOptions: AnchoredPopoverCloseOptions;
  readonly AnchoredPopoverHandle: AnchoredPopoverHandle;
  readonly AnchoredPopoverPanelContent: AnchoredPopoverPanelContent;
  readonly AnchoredPopoverProperties: AnchoredPopoverProperties;
  readonly AnchoredPopoverRenderArguments: AnchoredPopoverRenderArguments;
  readonly AnchoredPopoverTriggerProperties: AnchoredPopoverTriggerProperties;
}
