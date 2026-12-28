/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import { type Accessor, createEffect } from "solid-js";
import anchoredPopoverHandlersModule, {
  type AnchoredPopoverHandlers,
} from "./anchored-popover-handlers";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import ariaBoolean from "../lib/aria";
import reactiveModule from "../lib/reactive";
import useAnchoredPopover from "../lib/use-anchored-popover";

interface AnchoredPopoverModel {
  readonly anchor: ReturnType<typeof useAnchoredPopover>;
  readonly handlers: AnchoredPopoverHandlers;
  readonly panelId: string;
  readonly role: Accessor<"dialog" | "menu">;
  readonly triggerId: string;
}

type AnchoredPopoverProperties =
  AnchoredPopoverTypes["AnchoredPopoverProperties"];
type AnchoredPopoverRenderArguments =
  AnchoredPopoverTypes["AnchoredPopoverRenderArguments"];
type AnchoredPopoverTriggerProperties =
  AnchoredPopoverTypes["AnchoredPopoverTriggerProperties"];

const { createAnchoredPopoverHandlers } = anchoredPopoverHandlersModule,
  { createDomId } = reactiveModule,
  triggerControlsId = function triggerControlsId(
    isOpen: boolean,
    panelId: string,
  ): string | undefined {
    if (isOpen) {
      return panelId;
    }
    return undefined;
  },
  focusOpenedPanel = function focusOpenedPanel(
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
  useAnchoredPopoverModel = function useAnchoredPopoverModel(
    properties: AnchoredPopoverProperties,
  ): AnchoredPopoverModel {
    const anchor = useAnchoredPopover({
        align: () => properties.align ?? "start",
        closeOnRouteChange: () => properties.closeOnRouteChange ?? false,
        revealOnOpen: () => properties.revealOnOpen ?? false,
      }),
      panelId = createDomId("panel"),
      triggerId = createDomId("trigger"),
      role = (): "dialog" | "menu" => properties.role ?? "dialog",
      initialFocusHolder: {
        value?: AnchoredPopoverProperties["initialFocus"];
      } = {},
      handlers = createAnchoredPopoverHandlers({
        buttonReference: anchor.buttonReference,
        getOnKeyDown: () => properties.onKeyDown,
        menuReference: anchor.menuReference,
        open: anchor.open,
        openPopover: anchor.openPopover,
        setOpen: anchor.setOpen,
        triggerId,
      });

    createEffect(
      () => properties.initialFocus,
      (initialFocus) => {
        initialFocusHolder.value = initialFocus;
      },
    );
    createEffect(anchor.open, (isOpen) => {
      const panel = anchor.menuReference.current;
      if (isOpen && panel) {
        focusOpenedPanel(initialFocusHolder.value, panel);
      }
    });

    return {
      anchor,
      handlers,
      panelId,
      role,
      triggerId,
    };
  },
  buildTriggerProperties = function buildTriggerProperties(
    model: AnchoredPopoverModel,
  ): AnchoredPopoverTriggerProperties {
    const { anchor } = model;
    return {
      get "aria-controls"(): string | undefined {
        return triggerControlsId(anchor.open(), model.panelId);
      },
      get "aria-expanded"(): "true" | "false" {
        return ariaBoolean(anchor.open());
      },
      get "aria-haspopup"(): "dialog" | "menu" {
        return model.role();
      },
      id: model.triggerId,
      onClick: model.handlers.toggle,
      onFocusOut: model.handlers.handleTriggerBlur,
      onKeyDown: model.handlers.handleTriggerKeyDown,
      ref(element: LockedHTMLButtonElement | null): void {
        anchor.buttonReference.current = element ?? undefined;
      },
    };
  },
  buildTriggerRenderArguments = function buildTriggerRenderArguments(
    model: AnchoredPopoverModel,
  ): AnchoredPopoverRenderArguments {
    return {
      open: model.anchor.open,
      triggerProps: buildTriggerProperties(model),
    };
  },
  anchoredPopoverModelModule = {
    buildTriggerRenderArguments,
    useAnchoredPopoverModel,
  };

export default anchoredPopoverModelModule;
