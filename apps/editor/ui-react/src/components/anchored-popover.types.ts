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

interface RenderAnchoredPanelArguments {
  readonly children: AnchoredPopoverProperties["children"];
  readonly panelClass: string;
  readonly closePanel: (options?: AnchoredPopoverCloseOptions) => void;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly onBlur: (event: LockedReactFocusEvent<LockedHTMLDivElement>) => void;
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly open: boolean;
  readonly panelId: string;
  readonly panelLabel: string;
  readonly position:
    | { readonly left: number; readonly top: number }
    | undefined;
  readonly role: "dialog" | "menu";
}

interface AnchoredPanelSurfaceProperties {
  readonly children: LockedReactNode;
  readonly options: RenderAnchoredPanelArguments;
}

export default interface AnchoredPopoverTypes {
  readonly AnchoredPanelSurfaceProperties: AnchoredPanelSurfaceProperties;
  readonly AnchoredPopoverCloseOptions: AnchoredPopoverCloseOptions;
  readonly AnchoredPopoverHandle: AnchoredPopoverHandle;
  readonly AnchoredPopoverProperties: AnchoredPopoverProperties;
  readonly AnchoredPopoverRenderArguments: AnchoredPopoverRenderArguments;
  readonly RenderAnchoredPanelArguments: RenderAnchoredPanelArguments;
}
