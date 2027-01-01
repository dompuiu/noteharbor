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
  { pinClassFor, pinTitleFor, pressedFor } = sidebarMarkupModule,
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
          class={pinClassFor(
            isPinned(),
            properties.controller.cursorIndex() === 0,
          )}
          data-sidebar-index={0}
          onClick={() => {
            properties.controller.handlePinClick();
          }}
          ref={(element: LockedHTMLElement | null): void => {
            properties.controller.registerStop("pin", element);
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
      <nav
        aria-label="Sections"
        class="sidebar"
        id="app-sidebar"
        onFocusIn={(): void => {
          properties.controller.handleNavFocus();
        }}
        onFocusOut={(event: LockedDOMFocusEvent): void => {
          properties.controller.handleNavBlur(event);
        }}
        ref={(element: LockedHTMLElement | null): void => {
          properties.controller.registerNav(element);
        }}
        tabindex={-1}
      >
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
            "sidebar-dock--hover-closed": controller.hoverSuppressed(),
            "sidebar-dock--hover-focus": controller.hoverFocused(),
            "sidebar-dock--open": controller.isOpen(),
            "sidebar-dock--pinned": controller.pinned(),
          },
        ]}
        onMouseEnter={(): void => {
          controller.handlePointerEnter();
        }}
        onMouseLeave={(): void => {
          controller.handlePointerLeave();
        }}
      >
        <SidebarRail controller={controller} />
      </div>
    );
  };

export default Sidebar;
