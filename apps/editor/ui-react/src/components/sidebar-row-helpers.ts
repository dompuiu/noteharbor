import sidebarModelModule, { type SidebarItem } from "../lib/sidebar-model";
import type SidebarRowTypes from "./sidebar-row-types";

type SidebarController = SidebarRowTypes["SidebarController"];

const { dropPlacementFor } = sidebarModelModule,
  linkStateClass = function linkStateClass(
    item: SidebarItem,
    isActive: boolean,
    isCursor: boolean,
  ): string {
    let text = "sidebar-link";
    if (isActive) {
      text += " sidebar-link--active";
    }
    if (isCursor) {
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
  linkClass = function linkClass(
    item: SidebarItem,
    isActive: boolean,
    options: {
      readonly cursorIndex: number | undefined;
      readonly stopIndex: number;
    },
  ): string {
    return linkStateClass(
      item,
      isActive,
      options.cursorIndex === options.stopIndex,
    );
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
