import type AnchoredPopoverTypes from "./anchored-popover.types";
import anchoredPopoverHandlersModule from "./anchored-popover-handlers";
import useAnchoredPopover from "../lib/use-anchored-popover";
import { useId } from "react";

interface AnchoredAnchor {
  readonly buttonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly menuRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly open: boolean;
  readonly openPopover: () => void;
  readonly position:
    | { readonly left: number; readonly top: number }
    | undefined;
  readonly setOpen: (isOpen: boolean) => void;
}

interface AnchoredPopoverModel {
  readonly anchor: AnchoredAnchor;
  readonly handlers: ReturnType<
    typeof anchoredPopoverHandlersModule.createAnchoredPopoverHandlers
  >;
  readonly panelId: string;
  readonly role: "dialog" | "menu";
  readonly triggerId: string;
}

type AnchoredPopoverProperties =
  AnchoredPopoverTypes["AnchoredPopoverProperties"];
type AnchoredPopoverRenderArguments =
  AnchoredPopoverTypes["AnchoredPopoverRenderArguments"];
type RenderAnchoredPanelArguments =
  AnchoredPopoverTypes["RenderAnchoredPanelArguments"];

const { createAnchoredPopoverHandlers, useAnchoredPopoverFocus } =
    anchoredPopoverHandlersModule,
  useAnchoredPopoverAnchor = function useAnchoredPopoverAnchor(
    properties: AnchoredPopoverProperties,
  ): AnchoredAnchor {
    const {
        align = "start",
        closeOnRouteChange = false,
        revealOnOpen = false,
      } = properties,
      anchor = useAnchoredPopover({ align, closeOnRouteChange, revealOnOpen });
    return anchor;
  },
  buildFocusOptions = function buildFocusOptions(
    properties: AnchoredPopoverProperties,
    anchor: AnchoredAnchor,
  ): Parameters<typeof useAnchoredPopoverFocus>[0] {
    return {
      initialFocus: properties.initialFocus,
      menuRef: anchor.menuRef,
      onKeyDown: properties.onKeyDown,
      open: anchor.open,
    };
  },
  buildHandlerArguments = function buildHandlerArguments(
    anchor: AnchoredAnchor,
    panelKeyDownReference: Parameters<
      typeof createAnchoredPopoverHandlers
    >[0]["panelKeyDownRef"],
    triggerId: string,
  ): Parameters<typeof createAnchoredPopoverHandlers>[0] {
    return {
      buttonRef: anchor.buttonRef,
      menuRef: anchor.menuRef,
      open: anchor.open,
      openPopover: anchor.openPopover,
      panelKeyDownRef: panelKeyDownReference,
      setOpen: anchor.setOpen,
      triggerId,
    };
  },
  useAnchoredPopoverModel = function useAnchoredPopoverModel(
    properties: AnchoredPopoverProperties,
  ): AnchoredPopoverModel {
    const anchor = useAnchoredPopoverAnchor(properties),
      panelId = useId(),
      triggerId = useId(),
      { panelKeyDownRef: panelKeyDownReference } = useAnchoredPopoverFocus(
        buildFocusOptions(properties, anchor),
      ),
      handlers = createAnchoredPopoverHandlers(
        buildHandlerArguments(anchor, panelKeyDownReference, triggerId),
      );
    return {
      anchor,
      handlers,
      panelId,
      role: properties.role ?? "dialog",
      triggerId,
    };
  },
  buildRenderPanelArguments = function buildRenderPanelArguments(
    properties: AnchoredPopoverProperties,
    model: AnchoredPopoverModel,
  ): RenderAnchoredPanelArguments {
    return {
      children: properties.children,
      closePanel: model.handlers.closePanel,
      menuRef: model.anchor.menuRef,
      onBlur: model.handlers.handlePanelBlur,
      onKeyDown: model.handlers.handlePanelKeyDown,
      open: model.anchor.open,
      panelClass: properties.panelClass,
      panelId: model.panelId,
      panelLabel: properties.panelLabel,
      position: model.anchor.position,
      role: model.role,
    };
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
  createTriggerReferenceSetter = function createTriggerReferenceSetter(
    buttonReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): (element: LockedHTMLButtonElement | null) => void {
    return function setTriggerElement(
      element: LockedHTMLButtonElement | null,
    ): void {
      Reflect.set(buttonReference, "current", element);
    };
  },
  buildTriggerRenderArguments = function buildTriggerRenderArguments(
    model: AnchoredPopoverModel,
  ): AnchoredPopoverRenderArguments {
    return {
      open: model.anchor.open,
      triggerProps: {
        "aria-controls": triggerControlsId(model.anchor.open, model.panelId),
        "aria-expanded": model.anchor.open,
        "aria-haspopup": model.role,
        id: model.triggerId,
        onBlur: model.handlers.handleTriggerBlur,
        onClick: model.handlers.toggle,
        onKeyDown: model.handlers.handleTriggerKeyDown,
        ref: createTriggerReferenceSetter(model.anchor.buttonRef),
      },
    };
  },
  anchoredPopoverModelModule = {
    buildRenderPanelArguments,
    buildTriggerRenderArguments,
    useAnchoredPopoverModel,
  };

export default anchoredPopoverModelModule;
