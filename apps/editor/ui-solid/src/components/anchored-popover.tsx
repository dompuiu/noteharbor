/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { onSettled, untrack } from "solid-js";
import AnchoredPopoverPanel from "./anchored-popover-panel";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import type { JSX } from "@solidjs/web";
import anchoredPopoverModelModule from "./anchored-popover-model";

// The shared shell for button-anchored menus: the trigger's aria wiring, the
// Panel portalled into <body> so scroll containers cannot clip it, blur and
// Outside-press dismissal, and Escape closing the panel and returning focus to
// The trigger. Callers own only what differs: the trigger's look, the panel's
// Label and class, and any arrow-key handling inside the panel.
type AnchoredPopoverProperties =
  AnchoredPopoverTypes["AnchoredPopoverProperties"];

const { buildTriggerRenderArguments, useAnchoredPopoverModel } =
    anchoredPopoverModelModule,
  AnchoredPopover = function AnchoredPopover(
    properties: AnchoredPopoverProperties,
  ): JSX.Element {
    const model = useAnchoredPopoverModel(properties),
      isOpen = (): boolean => model.anchor.open();
    // OnHandle is a mount-time registration hook; menus without one skip
    // OnSettled work.
    if (untrack((): boolean => properties.onHandle !== undefined)) {
      onSettled(() => {
        const handle = { open: model.anchor.openPopover };
        properties.onHandle?.(handle);
        return (): void => {
          properties.onHandle?.();
        };
      });
    }
    return (
      <>
        {properties.renderTrigger(buildTriggerRenderArguments(model))}
        {isOpen() && (
          <AnchoredPopoverPanel
            ariaLabel={properties.panelLabel}
            closePanel={model.handlers.closePanel}
            menuReference={model.anchor.menuReference}
            onFocusOut={model.handlers.handlePanelBlur}
            onKeyDown={model.handlers.handlePanelKeyDown}
            panelClass={properties.panelClass}
            panelId={model.panelId}
            position={model.anchor.position()}
            role={model.role()}
          >
            {properties.children}
          </AnchoredPopoverPanel>
        )}
      </>
    );
  };

export default AnchoredPopover;
