import { For, Show } from "solid-js";
import type ActionsMenuTypes from "./actions-menu.types";
import AnchoredPopover from "./anchored-popover";
import type { JSX } from "@solidjs/web";
import MenuIcon from "./menu-icon";
import decorativeSvgReference from "../lib/svg-a11y";
import handleMenuNavigation from "../lib/menu-navigation";

type ActionsMenuItem = ActionsMenuTypes["ActionsMenuItem"];
type ActionsMenuItemProperties = ActionsMenuTypes["ActionsMenuItemProperties"];
type ActionsMenuProperties = ActionsMenuTypes["ActionsMenuProperties"];
type ActionsMenuTriggerProperties =
  ActionsMenuTypes["ActionsMenuTriggerProperties"];
type ActionsMenuRenderArguments =
  ActionsMenuTypes["ActionsMenuTriggerProperties"]["renderArguments"];

// A row's (or a Note image card's) three-dot button and its menu. The shared
// Popover shell owns the trigger's aria, the portal, positioning, focus return
// And every dismissal rule; this file supplies only the trigger's look, the
// Caller's label, and the menu items it hands in. The handle exposes `{ open }`
// For the table's `o` shortcut.
const ActionsMenuTriggerIcon = function ActionsMenuTriggerIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        height="16"
        viewBox="0 0 24 24"
        width="16"
      >
        <circle cx="5" cy="12" fill="currentColor" r="2" />
        <circle cx="12" cy="12" fill="currentColor" r="2" />
        <circle cx="19" cy="12" fill="currentColor" r="2" />
      </svg>
    );
  },
  ActionsMenuSeparator = function ActionsMenuSeparator(): JSX.Element {
    return <div class="row-actions-menu-separator" role="separator" />;
  },
  closeOnMenuClick = function closeOnMenuClick(
    properties: ActionsMenuItemProperties,
  ): (event: LockedDOMMouseEvent) => void {
    return function handleMenuClick(event): void {
      event.stopPropagation();
      properties.close();
    };
  },
  selectOnMenuClick = function selectOnMenuClick(
    properties: ActionsMenuItemProperties,
  ): (event: LockedDOMMouseEvent) => void {
    return function handleMenuClick(event): void {
      event.stopPropagation();
      properties.close();
      properties.item.onSelect?.();
    };
  },
  ActionsMenuLink = function ActionsMenuLink(
    properties: ActionsMenuItemProperties,
  ): JSX.Element {
    return (
      <a
        class="row-actions-menu-item"
        data-shortcut={properties.item.shortcut}
        href={properties.item.href}
        onClick={closeOnMenuClick(properties)}
        rel="noreferrer"
        role="menuitem"
        target="_blank"
      >
        <MenuIcon name={properties.item.icon} />
        <span>{properties.item.label}</span>
      </a>
    );
  },
  menuButtonClassName = function menuButtonClassName(
    item: ActionsMenuItem,
  ): string {
    if (item.danger === true) {
      return "row-actions-menu-item row-actions-menu-item--danger";
    }
    return "row-actions-menu-item";
  },
  ActionsMenuButton = function ActionsMenuButton(
    properties: ActionsMenuItemProperties,
  ): JSX.Element {
    return (
      <button
        class={menuButtonClassName(properties.item)}
        data-shortcut={properties.item.shortcut}
        disabled={properties.item.disabled}
        onClick={selectOnMenuClick(properties)}
        role="menuitem"
        type="button"
      >
        <MenuIcon name={properties.item.icon} />
        <span>{properties.item.label}</span>
      </button>
    );
  },
  hasItemHref = function hasItemHref(item: ActionsMenuItem): boolean {
    return item.href !== undefined && item.href.length > 0;
  },
  ActionsMenuItemRow = function ActionsMenuItemRow(
    properties: ActionsMenuItemProperties,
  ): JSX.Element {
    return (
      <>
        {properties.item.separated === true && <ActionsMenuSeparator />}
        <Show
          when={hasItemHref(properties.item)}
          fallback={
            <ActionsMenuButton
              close={properties.close}
              item={properties.item}
            />
          }
        >
          <ActionsMenuLink close={properties.close} item={properties.item} />
        </Show>
      </>
    );
  },
  ActionsMenuItems = function ActionsMenuItems(properties: {
    readonly close: () => void;
    readonly items: readonly ActionsMenuItem[];
  }): JSX.Element {
    return (
      <For each={properties.items} keyed={(item) => item.key}>
        {(item) => {
          const row = (
            <ActionsMenuItemRow close={properties.close} item={item()} />
          );
          return row;
        }}
      </For>
    );
  },
  triggerMenuClick = function triggerMenuClick(
    properties: ActionsMenuTriggerProperties,
  ): (event: LockedDOMButtonEvent) => void {
    return function handleTriggerClick(event): void {
      event.stopPropagation();
      properties.renderArguments.triggerProps.onClick(event);
    };
  },
  ActionsMenuTrigger = function ActionsMenuTrigger(
    properties: ActionsMenuTriggerProperties,
  ): JSX.Element {
    return (
      <button
        {...properties.renderArguments.triggerProps}
        aria-keyshortcuts={properties.shortcut}
        aria-label={properties.label}
        class={[
          "row-menu-btn",
          { "is-open": properties.renderArguments.open() },
        ]}
        onClick={triggerMenuClick(properties)}
        type="button"
      >
        <ActionsMenuTriggerIcon />
      </button>
    );
  },
  focusFirstActionsMenuItem = function focusFirstActionsMenuItem(
    panel: LockedHTMLElement,
  ): LockedElement | undefined {
    return panel.querySelector('[role="menuitem"]:not(:disabled)') ?? undefined;
  },
  handleActionsMenuKeyDown = function handleActionsMenuKeyDown(
    event: LockedDOMKeyboardEvent,
    panel: LockedHTMLDivElement | undefined,
  ): void {
    handleMenuNavigation(event, panel, '[role="menuitem"]');
  },
  createRenderTrigger = function createRenderTrigger(
    properties: ActionsMenuProperties,
  ): (arguments_: ActionsMenuRenderArguments) => JSX.Element {
    return function renderTrigger(arguments_): JSX.Element {
      return (
        <ActionsMenuTrigger
          label={properties.label}
          renderArguments={arguments_}
          shortcut={properties.shortcut}
        />
      );
    };
  },
  createPopoverContent = function createPopoverContent(
    properties: ActionsMenuProperties,
  ): (arguments_: Readonly<{ readonly close: () => void }>) => JSX.Element {
    return function renderPopoverContent(arguments_): JSX.Element {
      return (
        <ActionsMenuItems close={arguments_.close} items={properties.items} />
      );
    };
  },
  menuPopoverProperties = {
    align: "end",
    closeOnRouteChange: true,
    initialFocus: focusFirstActionsMenuItem,
    onKeyDown: handleActionsMenuKeyDown,
    panelClass: "row-actions-menu",
    revealOnOpen: true,
    role: "menu",
  } as const,
  ActionsMenu = function ActionsMenu(
    properties: ActionsMenuProperties,
  ): JSX.Element {
    return (
      <AnchoredPopover
        {...menuPopoverProperties}
        onHandle={properties.onHandle}
        panelLabel={properties.label}
        renderTrigger={createRenderTrigger(properties)}
      >
        {createPopoverContent(properties)}
      </AnchoredPopover>
    );
  };

export default ActionsMenu;
