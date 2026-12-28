/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import { type JSX, Portal } from "@solidjs/web";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import { Show } from "solid-js";

type AnchoredPopoverCloseOptions =
  AnchoredPopoverTypes["AnchoredPopoverCloseOptions"];
type AnchoredPopoverPanelContent =
  AnchoredPopoverTypes["AnchoredPopoverPanelContent"];

type PanelContentFunction = (arguments_: {
  readonly close: (options?: AnchoredPopoverCloseOptions) => void;
}) => ReadonlyContent;

interface AnchoredPanelProperties {
  readonly ariaLabel: string;
  readonly children: AnchoredPopoverPanelContent;
  readonly closePanel: (options?: AnchoredPopoverCloseOptions) => void;
  readonly menuReference: { current?: LockedHTMLDivElement };
  readonly onFocusOut: (event: LockedDOMFocusEvent) => void;
  readonly onKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly open: boolean;
  readonly panelClass: string;
  readonly panelId: string;
  readonly position:
    | { readonly left: number; readonly top: number }
    | undefined;
  readonly role: "dialog" | "menu";
}

const createPanelCloseCallback = function createPanelCloseCallback(
    closePanel: (options?: AnchoredPopoverCloseOptions) => void,
  ): (options?: AnchoredPopoverCloseOptions) => void {
    return function closePanelWithOptions(
      options?: AnchoredPopoverCloseOptions,
    ): void {
      closePanel(options);
    };
  },
  isPanelContentFunction = function isPanelContentFunction(
    value: AnchoredPopoverPanelContent,
  ): value is PanelContentFunction {
    return typeof value === "function";
  },
  resolvePanelContent = function resolvePanelContent(
    children: AnchoredPopoverPanelContent,
    closePanel: (options?: AnchoredPopoverCloseOptions) => void,
  ): ReadonlyContent {
    if (isPanelContentFunction(children)) {
      return children({ close: createPanelCloseCallback(closePanel) });
    }
    return children;
  },
  panelPositionStyle = function panelPositionStyle(
    position: { readonly left: number; readonly top: number } | undefined,
  ): JSX.CSSProperties {
    const left = position?.left ?? 0,
      top = position?.top ?? 0;
    return { left: `${left}px`, top: `${top}px` };
  },
  AnchoredPanelSurface = function AnchoredPanelSurface(
    properties: AnchoredPanelProperties,
  ): JSX.Element {
    return (
      <div
        aria-label={properties.ariaLabel}
        class={properties.panelClass}
        id={properties.panelId}
        onFocusOut={(event: LockedDOMFocusEvent): void => {
          properties.onFocusOut(event);
        }}
        onKeyDown={(event: LockedDOMKeyboardEvent): void => {
          properties.onKeyDown(event);
        }}
        ref={(element: LockedHTMLDivElement | null): void => {
          properties.menuReference.current = element ?? undefined;
        }}
        role={properties.role}
        style={panelPositionStyle(properties.position)}
        tabindex={-1}
      >
        {resolvePanelContent(properties.children, properties.closePanel)}
      </div>
    );
  },
  AnchoredPopoverPanel = function AnchoredPopoverPanel(
    properties: AnchoredPanelProperties,
  ): JSX.Element {
    return (
      <Show when={properties.open}>
        <Portal mount={document.body}>
          <AnchoredPanelSurface {...properties} />
        </Portal>
      </Show>
    );
  };

export default AnchoredPopoverPanel;
