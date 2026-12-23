import sidebarModelModule, { type SidebarItem } from "../lib/sidebar-model";
import type SidebarRowTypes from "./sidebar-row-types";

type SidebarController = SidebarRowTypes["SidebarController"];

const { dropPlacementFor } = sidebarModelModule,
  linkClass = function linkClass(
    item: SidebarItem,
    isActive: boolean,
    {
      cursorIndex,
      stopIndex,
    }: { readonly cursorIndex: number | undefined; readonly stopIndex: number },
  ): string {
    let text = "sidebar-link";
    if (isActive) {
      text += " sidebar-link--active";
    }
    if (cursorIndex === stopIndex) {
      text += " sidebar-link--cursor";
    }
    if (item.type === "action") {
      text += " sidebar-link--action";
    }
    if (item.pending === true) {
      text += " sidebar-link--pending";
    }
    return text;
  },
  ariaCurrentFor = function ariaCurrentFor(
    isActive: boolean,
  ): "page" | undefined {
    if (isActive) {
      return "page";
    }
    return undefined;
  },
  rowClassNameFor = function rowClassNameFor(
    dropPlacement: ReturnType<typeof dropPlacementFor>,
    isDragging: boolean,
  ): string {
    let suffix = "";
    if (dropPlacement) {
      suffix += ` sidebar-row--drop-${dropPlacement}`;
    }
    if (isDragging) {
      suffix += " sidebar-row--dragging";
    }
    return `sidebar-row${suffix}`;
  },
  registerLink = function registerLink(
    controller: SidebarController,
    stopIndex: number,
  ) {
    return (
      node: LockedHTMLAnchorElement | LockedHTMLButtonElement | null,
    ): void => {
      Reflect.set(controller.linksRef.current, stopIndex, node);
    };
  },
  sidebarRowHelpersModule = {
    ariaCurrentFor,
    linkClass,
    registerLink,
    rowClassNameFor,
  };

export default sidebarRowHelpersModule;
