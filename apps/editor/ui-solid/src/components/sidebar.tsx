import APP_VERSION from "../lib/version";
import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import createSidebarController from "./sidebar-controller";
import sidebarIconModule from "./sidebar-icon";
import sidebarMarkupModule from "./sidebar-markup";
import sidebarRowsModule from "./sidebar-rows";

/* oxlint-disable eslint/max-lines-per-function -- sidebar chrome mirrors the React DOM structure. */
interface SidebarProperties {
  readonly pageFocus: Readonly<{
    readonly focus: () => void;
  }>;
}

const { ItemIcon } = sidebarIconModule,
  { pinTitleFor, pressedFor } = sidebarMarkupModule,
  { SidebarGroup } = sidebarRowsModule,
  SidebarBrand = function SidebarBrand(): JSX.Element {
    return (
      <div class="sidebar-brand">
        <span aria-hidden="true" class="sidebar-mark">
          <ItemIcon icon="banknote" />
        </span>
        <span class="sidebar-wordmark">Note Harbor</span>
      </div>
    );
  },
  SidebarHead = function SidebarHead(
    properties: Readonly<{
      readonly controller: ReturnType<typeof createSidebarController>;
    }>,
  ): JSX.Element {
    const isPinned = (): boolean => properties.controller.pinned();
    return (
      <div class="sidebar-head">
        <SidebarBrand />
        <button
          aria-label="Pin sidebar"
          aria-pressed={pressedFor(isPinned())}
          class={["sidebar-pin", { "sidebar-pin--active": isPinned() }]}
          data-sidebar-index={0}
          onClick={() => {
            properties.controller.togglePinned();
          }}
          title={pinTitleFor(isPinned())}
          type="button"
        >
          <ItemIcon elementClass="sidebar-pin-ic" icon="pin" />
        </button>
      </div>
    );
  },
  SidebarFoot = function SidebarFoot(): JSX.Element {
    return (
      <div class="sidebar-foot">
        <span class="sidebar-version">v{APP_VERSION}</span>
      </div>
    );
  },
  SidebarRail = function SidebarRail(
    properties: Readonly<{
      readonly controller: ReturnType<typeof createSidebarController>;
    }>,
  ): JSX.Element {
    return (
      <nav aria-label="Sections" class="sidebar" id="app-sidebar" tabindex={-1}>
        <SidebarHead controller={properties.controller} />
        <div class="sidebar-nav">
          <For
            each={properties.controller.groups()}
            keyed={(group) => group.id}
          >
            {(group) => {
              const groupRow = (
                <SidebarGroup
                  controller={properties.controller}
                  group={group()}
                />
              );
              return groupRow;
            }}
          </For>
        </div>
        <SidebarFoot />
      </nav>
    );
  },
  Sidebar = function Sidebar(properties: SidebarProperties): JSX.Element {
    const controller = createSidebarController({
      focusPage: () => {
        properties.pageFocus.focus();
      },
    });
    return (
      <div
        class={[
          "sidebar-dock",
          {
            "sidebar-dock--open":
              controller.isOpen() || controller.dragActive(),
            "sidebar-dock--pinned": controller.pinned(),
          },
        ]}
        onFocusIn={() => {
          controller.setFocused(true);
        }}
        onFocusOut={(event: LockedDOMFocusEvent) => {
          if (
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
          ) {
            return;
          }
          controller.setFocused(false);
        }}
        onMouseEnter={() => {
          controller.setHovered(true);
        }}
        onMouseLeave={() => {
          controller.setHovered(false);
        }}
      >
        <SidebarRail controller={controller} />
      </div>
    );
  };

export default Sidebar;
