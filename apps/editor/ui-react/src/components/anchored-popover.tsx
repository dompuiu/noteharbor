import { type JSX, forwardRef, useImperativeHandle } from "react";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import anchoredPopoverModelModule from "./anchored-popover-model";
import anchoredPopoverPanelModule from "./anchored-popover-panel";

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

type AnchoredPopoverHandle = AnchoredPopoverTypes["AnchoredPopoverHandle"];
type AnchoredPopoverProperties =
  AnchoredPopoverTypes["AnchoredPopoverProperties"];

const {
    buildRenderPanelArguments,
    buildTriggerRenderArguments,
    useAnchoredPopoverModel,
  } = anchoredPopoverModelModule,
  { renderAnchoredPanel } = anchoredPopoverPanelModule,
  AnchoredPopoverRender = function AnchoredPopoverRender(
    properties: AnchoredPopoverProperties,
    reference: LockedForwardedReference<AnchoredPopoverHandle>,
  ): JSX.Element {
    const model = useAnchoredPopoverModel(properties),
      content = renderAnchoredPanel(
        buildRenderPanelArguments(properties, model),
      );
    useImperativeHandle(reference, () => ({ open: model.anchor.openPopover }), [
      model.anchor.openPopover,
    ]);
    return (
      <>
        {properties.renderTrigger(buildTriggerRenderArguments(model))}
        {content}
      </>
    );
  },
  AnchoredPopover = forwardRef<
    AnchoredPopoverHandle,
    AnchoredPopoverProperties
  >(AnchoredPopoverRender);

export default AnchoredPopover;
