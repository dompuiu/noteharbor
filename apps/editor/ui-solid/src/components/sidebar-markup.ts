import type { JSX } from "@solidjs/web";
import type { SidebarItem } from "./sidebar-model";

const ariaCurrentFor = function ariaCurrentFor(
    isActive: boolean,
  ): "page" | undefined {
    if (isActive) {
      return "page";
    }
    return undefined;
  },
  pressedFor = function pressedFor(isPressed: boolean): "true" | "false" {
    if (isPressed) {
      return "true";
    }
    return "false";
  },
  iconClassFor = function iconClassFor(isReorderable: boolean): string {
    if (isReorderable) {
      return "sidebar-ic sidebar-ic--item";
    }
    return "sidebar-ic";
  },
  moveLabelFor = function moveLabelFor(
    item: SidebarItem,
    direction: number,
  ): string {
    if (direction < 0) {
      return `Move ${item.label} up`;
    }
    return `Move ${item.label} down`;
  },
  moveGlyphFor = function moveGlyphFor(direction: number): string {
    if (direction < 0) {
      return "↑";
    }
    return "↓";
  },
  pinTitleFor = function pinTitleFor(isPinned: boolean): string {
    if (isPinned) {
      return "Unpin sidebar";
    }
    return "Pin sidebar";
  },
  rowClassNameFor = function rowClassNameFor(
    dropPlacement: "before" | "after" | undefined,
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
  linkClassFor = function linkClassFor(
    item: SidebarItem,
    isActive: boolean,
    isCursor: boolean,
  ): JSX.ClassValue {
    return [
      "sidebar-link",
      {
        "sidebar-link--action": item.type === "action",
        "sidebar-link--active": isActive,
        "sidebar-link--cursor": isCursor,
        "sidebar-link--pending": item.pending === true,
      },
    ];
  },
  pinClassFor = function pinClassFor(
    isPinned: boolean,
    isCursor: boolean,
  ): JSX.ClassValue {
    return [
      "sidebar-pin",
      {
        "sidebar-pin--active": isPinned,
        "sidebar-pin--cursor": isCursor,
      },
    ];
  },
  sidebarMarkupModule = {
    ariaCurrentFor,
    iconClassFor,
    linkClassFor,
    moveGlyphFor,
    moveLabelFor,
    pinClassFor,
    pinTitleFor,
    pressedFor,
    rowClassNameFor,
  };

export default sidebarMarkupModule;
