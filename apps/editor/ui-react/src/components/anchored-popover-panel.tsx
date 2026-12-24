import type { JSX, ReactNode } from "react";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import { createPortal } from "react-dom";

type AnchoredPopoverCloseOptions =
  AnchoredPopoverTypes["AnchoredPopoverCloseOptions"];
type AnchoredPopoverProperties =
  AnchoredPopoverTypes["AnchoredPopoverProperties"];
type AnchoredPanelSurfaceProperties =
  AnchoredPopoverTypes["AnchoredPanelSurfaceProperties"];
type RenderAnchoredPanelArguments =
  AnchoredPopoverTypes["RenderAnchoredPanelArguments"];

const createPanelCloseCallback = function createPanelCloseCallback(
    closePanel: (options?: AnchoredPopoverCloseOptions) => void,
  ): (options?: AnchoredPopoverCloseOptions) => void {
    return function closePanelWithOptions(
      options?: AnchoredPopoverCloseOptions,
    ): void {
      closePanel(options);
    };
  },
  resolvePanelContent = function resolvePanelContent(
    children: AnchoredPopoverProperties["children"],
    closePanel: (options?: AnchoredPopoverCloseOptions) => void,
  ): LockedReactNode {
    if (typeof children === "function") {
      return children({ close: createPanelCloseCallback(closePanel) });
    }
    return children;
  },
  createPanelReferenceSetter = function createPanelReferenceSetter(
    menuReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return function setPanelElement(
      element: LockedHTMLDivElement | null,
    ): void {
      Reflect.set(menuReference, "current", element);
    };
  },
  panelPositionStyle = function panelPositionStyle(
    position: { readonly left: number; readonly top: number } | undefined,
  ): { readonly left: number; readonly top: number } {
    return {
      left: position?.left ?? 0,
      top: position?.top ?? 0,
    };
  },
  AnchoredPanelSurface = function AnchoredPanelSurface({
    children,
    options,
  }: AnchoredPanelSurfaceProperties): JSX.Element {
    return (
      <div
        aria-label={options.panelLabel}
        className={options.panelClass}
        id={options.panelId}
        onBlur={options.onBlur}
        onKeyDown={options.onKeyDown}
        ref={createPanelReferenceSetter(options.menuRef)}
        role={options.role}
        style={panelPositionStyle(options.position)}
        tabIndex={-1}
      >
        {children}
      </div>
    );
  },
  renderAnchoredPanel = function renderAnchoredPanel(
    options: RenderAnchoredPanelArguments,
  ): ReactNode {
    if (!options.open) {
      return undefined;
    }
    const content = resolvePanelContent(options.children, options.closePanel);
    return createPortal(
      <AnchoredPanelSurface options={options}>{content}</AnchoredPanelSurface>,
      document.body,
    );
  },
  anchoredPopoverPanelModule = {
    renderAnchoredPanel,
  };

export default anchoredPopoverPanelModule;
