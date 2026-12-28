/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { For, Show } from "solid-js";
import AnchoredPopover from "./anchored-popover";
import type { JSX } from "@solidjs/web";
import MenuIcon from "./menu-icon";
import decorativeSvgReference from "../lib/svg-a11y";
import handleMenuNavigation from "../lib/menu-navigation";

interface ActionsMenuItem {
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly href?: string;
  readonly icon: string;
  readonly key: string;
  readonly label: string;
  readonly onSelect?: () => void;
  readonly separated?: boolean;
  readonly shortcut?: string;
}

interface ActionsMenuHandle {
  readonly open: () => void;
}

interface ActionsMenuProperties {
  readonly items: readonly ActionsMenuItem[];
  readonly label: string;
  readonly onHandle?: (handle?: ActionsMenuHandle) => void;
  readonly shortcut?: string;
}

interface ActionsMenuItemProperties {
  readonly close: () => void;
  readonly item: ActionsMenuItem;
}

interface ActionsMenuTriggerProperties {
  readonly label: string;
  readonly renderArguments: Parameters<
    AnchoredPopoverProperties["renderTrigger"]
  >[0];
  readonly shortcut: string | undefined;
}

type AnchoredPopoverProperties = Parameters<typeof AnchoredPopover>[0];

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
  ActionsMenuLink = function ActionsMenuLink(
    properties: ActionsMenuItemProperties,
  ): JSX.Element {
    return (
      <a
        class="row-actions-menu-item"
        data-shortcut={properties.item.shortcut}
        href={properties.item.href}
        onClick={(event: LockedDOMMouseEvent): void => {
          event.stopPropagation();
          properties.close();
        }}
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
  // The menu item sits in a Portal, so its click would otherwise reach the row
  // That owns the trigger and open the slideshow.
  ActionsMenuButton = function ActionsMenuButton(
    properties: ActionsMenuItemProperties,
  ): JSX.Element {
    return (
      <button
        class={menuButtonClassName(properties.item)}
        data-shortcut={properties.item.shortcut}
        disabled={properties.item.disabled}
        onClick={(event: LockedDOMMouseEvent): void => {
          event.stopPropagation();
          properties.close();
          properties.item.onSelect?.();
        }}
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
        onClick={(event: LockedDOMButtonEvent): void => {
          event.stopPropagation();
          properties.renderArguments.triggerProps.onClick(event);
        }}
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
  renderActionsMenuTrigger = function renderActionsMenuTrigger(
    label: string,
    shortcut: string | undefined,
    arguments_: Parameters<AnchoredPopoverProperties["renderTrigger"]>[0],
  ): JSX.Element {
    return (
      <ActionsMenuTrigger
        label={label}
        renderArguments={arguments_}
        shortcut={shortcut}
      />
    );
  },
  ActionsMenu = function ActionsMenu(
    properties: ActionsMenuProperties,
  ): JSX.Element {
    const renderTrigger = function renderTrigger(
      arguments_: Parameters<AnchoredPopoverProperties["renderTrigger"]>[0],
    ): JSX.Element {
      return renderActionsMenuTrigger(
        properties.label,
        properties.shortcut,
        arguments_,
      );
    };
    return (
      <AnchoredPopover
        align="end"
        closeOnRouteChange
        initialFocus={focusFirstActionsMenuItem}
        onHandle={properties.onHandle}
        onKeyDown={handleActionsMenuKeyDown}
        panelClass="row-actions-menu"
        panelLabel={properties.label}
        renderTrigger={renderTrigger}
        revealOnOpen
        role="menu"
      >
        {({ close }) => {
          const items = (
            <ActionsMenuItems close={close} items={properties.items} />
          );
          return items;
        }}
      </AnchoredPopover>
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ActionsMenuHandle, ActionsMenuItem };
export default ActionsMenu;
