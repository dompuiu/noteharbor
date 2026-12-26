"use no memo";

import sidebarModelModule, { type SidebarItem } from "../lib/sidebar-model";
import type { JSX } from "react";
import type SidebarRowTypes from "./sidebar-row-types";
import sidebarRowHelpersModule from "./sidebar-row-helpers";
import sidebarRowViewsModule from "./sidebar-row-views";

type SidebarController = SidebarRowTypes["SidebarController"];

interface SidebarRowProperties {
  readonly controller: SidebarController;
  readonly item: SidebarItem;
  readonly stopIndex: number;
  readonly pathname: string;
}

interface SidebarRowViewProperties {
  readonly active: boolean;
  readonly controller: SidebarController;
  readonly elementClass: string;
  readonly item: SidebarItem;
  readonly stopIndex: number;
}

const { SidebarActionRow, SidebarPlainLinkRow, SidebarReorderableRow } =
    sidebarRowViewsModule,
  { linkClass } = sidebarRowHelpersModule,
  { isItemActive, isReorderableItem } = sidebarModelModule,
  sidebarRowView = function sidebarRowView(
    properties: SidebarRowProperties,
  ): SidebarRowViewProperties {
    const active =
        properties.item.type !== "action" &&
        isItemActive(properties.item, properties.pathname),
      elementClass = linkClass(properties.item, active, {
        cursorIndex: properties.controller.cursorIndex,
        stopIndex: properties.stopIndex,
      });
    return {
      active,
      controller: properties.controller,
      elementClass,
      item: properties.item,
      stopIndex: properties.stopIndex,
    };
  },
  SidebarRow = function SidebarRow(
    properties: SidebarRowProperties,
  ): JSX.Element {
    const viewProperties = sidebarRowView(properties);
    if (properties.item.type === "action") {
      return <SidebarActionRow {...viewProperties} />;
    }
    if (isReorderableItem(properties.item)) {
      return <SidebarReorderableRow {...viewProperties} />;
    }
    return <SidebarPlainLinkRow {...viewProperties} />;
  };

export default SidebarRow;
