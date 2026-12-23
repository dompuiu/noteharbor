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
  SidebarPinButton = function SidebarPinButton({
    active,
    onClick,
    pinIndex,
    pinned,
    registerRef,
  }: SidebarPinButtonProperties): JSX.Element {
    return (
      <button
        aria-label="Pin sidebar"
        aria-pressed={pinned}
        className={sidebarPinClassName(pinned, active)}
        data-sidebar-index={pinIndex}
        onClick={onClick}
        ref={registerRef}
        title={sidebarPinTitle(pinned)}
        type="button"
      >
        <ItemIcon elementClass="sidebar-pin-ic" icon="pin" />
      </button>
    );
  },
  SidebarGroup = function SidebarGroup({
    controller,
    group,
    pathname,
    stopIndexByKey,
  }: SidebarGroupProperties): JSX.Element {
    return (
      <div
        aria-labelledby={`sidebar-group-${group.id}`}
        className="sidebar-group"
        role="group"
      >
        <p className="sidebar-group-label" id={`sidebar-group-${group.id}`}>
          <ItemIcon elementClass="sidebar-group-ic" icon={group.icon} />
          <span className="sidebar-group-name">{group.label}</span>
        </p>
        <div className="sidebar-group-links">
          {group.items.map((item) => {
            const returnValue = (
              <SidebarRow
                controller={controller}
                item={item}
                key={item.key}
                pathname={pathname}
                stopIndex={stopIndexByKey.get(item.key) ?? 0}
              />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  },
  SidebarHead = function SidebarHead({
    controller,
  }: {
    readonly controller: SidebarController;
  }): JSX.Element {
    const {
      cursorIndex,
      linksRef,
      pinIndex,
      pinned,
      setCursorIndex,
      togglePinned,
    } = controller;
    return (
      <div className="sidebar-head">
        <SidebarBrand />
        <SidebarPinButton
          active={cursorIndex === pinIndex}
          onClick={() => {
            if (cursorIndex !== undefined) {
              setCursorIndex(pinIndex);
            }

            togglePinned();
          }}
          pinIndex={pinIndex}
          pinned={pinned}
          registerRef={(node) => {
            Reflect.set(linksRef.current, pinIndex, node);
          }}
        />
      </div>
    );
  },
  SidebarGroups = function SidebarGroups({
    controller,
    groups,
    pathname,
    stopIndexByKey,
  }: {
    readonly controller: SidebarController;
    readonly groups: SidebarController["groups"];
    readonly pathname: string;
    readonly stopIndexByKey: SidebarController["stopIndexByKey"];
  }): JSX.Element {
    return (
      <div className="sidebar-nav">
        {groups.map((group) => {
          const returnValue = (
            <SidebarGroup
              controller={controller}
              group={group}
              key={group.id}
              pathname={pathname}
              stopIndexByKey={stopIndexByKey}
            />
          );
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
