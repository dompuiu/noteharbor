"use no memo";

import APP_VERSION from "../lib/version";
import type { JSX } from "react";
import SidebarRow from "./sidebar-row";
import type SidebarRowTypes from "./sidebar-row-types";
import sidebarIconModule from "./sidebar-icon";

type SidebarController = SidebarRowTypes["SidebarController"];

interface SidebarPinButtonProperties {
  readonly active: boolean;
  readonly onClick: () => void;
  readonly pinIndex: number;
  readonly pinned: boolean;
  readonly registerRef: (node: LockedHTMLButtonElement | null) => void;
}

interface SidebarGroupProperties {
  readonly controller: SidebarController;
  readonly group: SidebarController["groups"][number];
  readonly pathname: string;
  readonly stopIndexByKey: SidebarController["stopIndexByKey"];
}

interface SidebarGroupLabelProperties {
  readonly group: SidebarController["groups"][number];
}

interface SidebarHeadProperties {
  readonly controller: SidebarController;
}

interface SidebarGroupsProperties {
  readonly controller: SidebarController;
  readonly groups: SidebarController["groups"];
  readonly pathname: string;
  readonly stopIndexByKey: SidebarController["stopIndexByKey"];
}

const { ItemIcon } = sidebarIconModule,
  sidebarPinClassName = function sidebarPinClassName(
    isPinned: boolean,
    isCursorOnPin: boolean,
  ): string {
    let elementClass = "sidebar-pin";
    if (isPinned) {
      elementClass += " sidebar-pin--active";
    }
    if (isCursorOnPin) {
      elementClass += " sidebar-pin--cursor";
    }
    return elementClass;
  },
  sidebarPinTitle = function sidebarPinTitle(isPinned: boolean): string {
    if (isPinned) {
      return "Unpin sidebar";
    }
    return "Pin sidebar";
  },
  SidebarBrand = function SidebarBrand(): JSX.Element {
    return (
      <div className="sidebar-brand">
        <span aria-hidden="true" className="sidebar-mark">
          <ItemIcon icon="banknote" />
        </span>
        <span className="sidebar-wordmark">Note Harbor</span>
      </div>
    );
  },
  SidebarPinButton = function SidebarPinButton(
    properties: SidebarPinButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label="Pin sidebar"
        aria-pressed={properties.pinned}
        className={sidebarPinClassName(properties.pinned, properties.active)}
        data-sidebar-index={properties.pinIndex}
        onClick={properties.onClick}
        ref={properties.registerRef}
        title={sidebarPinTitle(properties.pinned)}
        type="button"
      >
        <ItemIcon elementClass="sidebar-pin-ic" icon="pin" />
      </button>
    );
  },
  SidebarGroupLabel = function SidebarGroupLabel({
    group,
  }: SidebarGroupLabelProperties): JSX.Element {
    return (
      <p className="sidebar-group-label" id={`sidebar-group-${group.id}`}>
        <ItemIcon elementClass="sidebar-group-ic" icon={group.icon} />
        <span className="sidebar-group-name">{group.label}</span>
      </p>
    );
  },
  renderSidebarGroupItem = function renderSidebarGroupItem(
    properties: SidebarGroupProperties,
    item: SidebarController["groups"][number]["items"][number],
  ): JSX.Element {
    return (
      <SidebarRow
        controller={properties.controller}
        item={item}
        key={item.key}
        pathname={properties.pathname}
        stopIndex={properties.stopIndexByKey.get(item.key) ?? 0}
      />
    );
  },
  SidebarGroup = function SidebarGroup(
    properties: SidebarGroupProperties,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={`sidebar-group-${properties.group.id}`}
        className="sidebar-group"
        role="group"
      >
        <SidebarGroupLabel group={properties.group} />
        <div className="sidebar-group-links">
          {properties.group.items.map((item) => {
            const returnValue = renderSidebarGroupItem(properties, item);
            return returnValue;
          })}
        </div>
      </div>
    );
  },
  createPinClickHandler = function createPinClickHandler(
    controller: SidebarController,
  ): () => void {
    return (): void => {
      controller.setHoverFocused(false);
      if (controller.cursorIndex !== undefined) {
        controller.setCursorIndex(controller.pinIndex);
      }
      controller.togglePinned();
    };
  },
  createPinReferenceRegistrar = function createPinReferenceRegistrar(
    controller: SidebarController,
  ): (node: LockedHTMLButtonElement | null) => void {
    return (node): void => {
      Reflect.set(controller.linksRef.current, controller.pinIndex, node);
    };
  },
  SidebarHead = function SidebarHead({
    controller,
  }: SidebarHeadProperties): JSX.Element {
    return (
      <div className="sidebar-head">
        <SidebarBrand />
        <SidebarPinButton
          active={controller.cursorIndex === controller.pinIndex}
          onClick={createPinClickHandler(controller)}
          pinIndex={controller.pinIndex}
          pinned={controller.pinned}
          registerRef={createPinReferenceRegistrar(controller)}
        />
      </div>
    );
  },
  renderSidebarGroup = function renderSidebarGroup(
    properties: SidebarGroupsProperties,
    group: SidebarController["groups"][number],
  ): JSX.Element {
    return (
      <SidebarGroup
        controller={properties.controller}
        group={group}
        key={group.id}
        pathname={properties.pathname}
        stopIndexByKey={properties.stopIndexByKey}
      />
    );
  },
  SidebarGroups = function SidebarGroups(
    properties: SidebarGroupsProperties,
  ): JSX.Element {
    return (
      <div className="sidebar-nav">
        {properties.groups.map((group) => {
          const returnValue = renderSidebarGroup(properties, group);
          return returnValue;
        })}
      </div>
    );
  },
  SidebarFooter = function SidebarFooter(): JSX.Element {
    return (
      <div className="sidebar-foot">
        <span className="sidebar-version">v{APP_VERSION}</span>
      </div>
    );
  },
  sidebarChromeModule = {
    SidebarFooter,
    SidebarGroups,
    SidebarHead,
  };

export default sidebarChromeModule;
