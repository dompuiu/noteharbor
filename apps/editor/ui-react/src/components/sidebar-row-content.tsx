"use no memo";

import type { JSX } from "react";
import type { SidebarItem } from "../lib/sidebar-model";
import type SidebarRowTypes from "./sidebar-row-types";
import sidebarIconModule from "./sidebar-icon";

type SidebarController = SidebarRowTypes["SidebarController"];

interface PendingBadgeProperties {
  readonly item: SidebarItem;
}

interface RowContentProperties {
  readonly item: SidebarItem;
}

interface SidebarRowMoveButtonsProperties {
  readonly bounds: {
    readonly canMoveDown: boolean;
    readonly canMoveUp: boolean;
  };
  readonly controller: SidebarController;
  readonly item: SidebarItem;
}

interface SidebarMoveButtonProperties {
  readonly disabled: boolean;
  readonly item: SidebarItem;
  readonly moveRow: (
    item: SidebarItem,
    direction: number,
  ) => Promise<void> | void;
}

const { ItemIcon, RailMark } = sidebarIconModule,
  PendingBadge = function PendingBadge({
    item,
  }: PendingBadgeProperties): JSX.Element | undefined {
    if (item.pending !== true) {
      return undefined;
    }
    return (
      <span aria-hidden="true" className="sidebar-link-pending">
        Unsaved
      </span>
    );
  },
  ReorderableLinkContent = function ReorderableLinkContent({
    item,
  }: RowContentProperties): JSX.Element {
    return (
      <>
        <ItemIcon elementClass="sidebar-ic sidebar-ic--item" icon={item.icon} />
        <ItemIcon elementClass="sidebar-ic sidebar-ic--grip" icon="reorder" />
        <span className="sidebar-link-label">{item.label}</span>
        <RailMark item={item} />
      </>
    );
  },
  PlainLinkContent = function PlainLinkContent({
    item,
  }: RowContentProperties): JSX.Element {
    return (
      <>
        <ItemIcon icon={item.icon} />
        <span className="sidebar-link-label">{item.label}</span>
        <PendingBadge item={item} />
        <RailMark item={item} />
      </>
    );
  },
  SidebarMoveUpButton = function SidebarMoveUpButton({
    disabled,
    item,
    moveRow,
  }: SidebarMoveButtonProperties): JSX.Element {
    return (
      <button
        aria-label={`Move ${item.label} up`}
        className="sidebar-move-button"
        disabled={disabled}
        onClick={() => void moveRow(item, -1)}
        title={`Move ${item.label} up`}
        type="button"
      >
        ↑
      </button>
    );
  },
  SidebarMoveDownButton = function SidebarMoveDownButton({
    disabled,
    item,
    moveRow,
  }: SidebarMoveButtonProperties): JSX.Element {
    return (
      <button
        aria-label={`Move ${item.label} down`}
        className="sidebar-move-button"
        disabled={disabled}
        onClick={() => void moveRow(item, 1)}
        title={`Move ${item.label} down`}
        type="button"
      >
        ↓
      </button>
    );
  },
  SidebarRowMoveButtons = function SidebarRowMoveButtons({
    bounds,
    controller,
    item,
  }: SidebarRowMoveButtonsProperties): JSX.Element {
    return (
      <span className="sidebar-row-moves">
        <SidebarMoveUpButton
          disabled={!bounds.canMoveUp}
          item={item}
          moveRow={controller.moveRow}
        />
        <SidebarMoveDownButton
          disabled={!bounds.canMoveDown}
          item={item}
          moveRow={controller.moveRow}
        />
      </span>
    );
  },
  sidebarRowContentModule = {
    PlainLinkContent,
    ReorderableLinkContent,
    SidebarRowMoveButtons,
  };

export default sidebarRowContentModule;
