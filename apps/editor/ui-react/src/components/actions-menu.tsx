"use no memo";

import { type ComponentProps, type JSX, forwardRef } from "react";
import AnchoredPopover from "./anchored-popover";
import MenuIcon from "./menu-icon";
import handleMenuNavigation from "../lib/menu-navigation";

interface ActionsMenuItem {
  readonly key: string;
  readonly icon: string;
  readonly label: string;
  readonly onSelect?: () => void;
  readonly href?: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  readonly separated?: boolean;
}

interface ActionsMenuHandle {
  readonly open: () => void;
}

interface ActionsMenuProperties {
  readonly items: readonly ActionsMenuItem[];
  readonly label: string;
  readonly shortcut?: string;
}

interface ActionsMenuItemProperties {
  readonly close: () => void;
  readonly item: ActionsMenuItem;
}

interface ActionsMenuTriggerProperties {
  readonly label: string;
  readonly renderArguments: ActionsMenuTriggerArguments;
  readonly shortcut: string | undefined;
}

type ActionsMenuTriggerArguments = Parameters<
  ComponentProps<typeof AnchoredPopover>["renderTrigger"]
>[0];

// A row's (or a Note image card's) three-dot button and its menu. The shared
// Popover shell owns the trigger's aria, the portal, positioning, focus return
// And every dismissal rule; this file supplies only the trigger's look, the
// Caller's label, and the menu items it hands in (label, handler, optional
// Href and icon). The ref exposes `{ open }` for the table's `o` shortcut.
const ActionsMenuTriggerIcon = function ActionsMenuTriggerIcon(): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <circle cx="5" cy="12" fill="currentColor" r="2" />
        <circle cx="12" cy="12" fill="currentColor" r="2" />
        <circle cx="19" cy="12" fill="currentColor" r="2" />
      </svg>
    );
  },
  ActionsMenuSeparator = function ActionsMenuSeparator(): JSX.Element {
    return <div className="row-actions-menu-separator" role="separator" />;
  },
  createMenuLinkClickHandler = function createMenuLinkClickHandler(
    close: () => void,
  ): (event: LockedReactMouseEvent<LockedHTMLAnchorElement>) => void {
    return function handleActionsMenuLinkClick(
      event: LockedReactMouseEvent<LockedHTMLAnchorElement>,
    ): void {
      event.stopPropagation();
      close();
    };
  },
  ActionsMenuLink = function ActionsMenuLink({
    close,
    item,
  }: ActionsMenuItemProperties): JSX.Element {
    return (
      <a
        className="row-actions-menu-item"
        data-shortcut={item.shortcut}
        href={item.href}
        onClick={createMenuLinkClickHandler(close)}
        rel="noreferrer"
        role="menuitem"
        target="_blank"
      >
        <MenuIcon name={item.icon} />
        <span>{item.label}</span>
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
  // React portals bubble through the component tree, so the menu item's click
  // Would otherwise reach the row that owns this button and open the slideshow.
  createMenuButtonClickHandler = function createMenuButtonClickHandler(
    close: () => void,
    item: ActionsMenuItem,
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return function handleActionsMenuButtonClick(
      event: LockedReactMouseEvent<LockedHTMLButtonElement>,
    ): void {
      event.stopPropagation();
      close();
      item.onSelect?.();
    };
  },
  ActionsMenuButton = function ActionsMenuButton({
    close,
    item,
  }: ActionsMenuItemProperties): JSX.Element {
    return (
      <button
        className={menuButtonClassName(item)}
        data-shortcut={item.shortcut}
        disabled={item.disabled}
        onClick={createMenuButtonClickHandler(close, item)}
        role="menuitem"
        type="button"
      >
        <MenuIcon name={item.icon} />
        <span>{item.label}</span>
      </button>
    );
  },
  ActionsMenuItemRow = function ActionsMenuItemRow({
    close,
    item,
  }: ActionsMenuItemProperties): JSX.Element {
    let content = <ActionsMenuButton close={close} item={item} />;
    if (item.href !== undefined && item.href.length > 0) {
      content = <ActionsMenuLink close={close} item={item} />;
    }
    return (
      <>
        {Boolean(item.separated) && <ActionsMenuSeparator />}
        {content}
      </>
    );
  },
  ActionsMenuItems = function ActionsMenuItems({
    close,
    items,
  }: {
    readonly close: () => void;
    readonly items: readonly ActionsMenuItem[];
  }): JSX.Element {
    return (
      <>
        {items.map((item) => {
          const row = (
            <ActionsMenuItemRow close={close} item={item} key={item.key} />
          );
          return row;
        })}
      </>
    );
  },
  resolveOpenClassName = function resolveOpenClassName(
    isOpen: boolean,
  ): string {
    if (isOpen) {
      return " is-open";
    }
    return "";
  },
  handleTriggerClick = function handleTriggerClick(
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
    triggerProperties: ActionsMenuTriggerArguments["triggerProps"],
  ): void {
    event.stopPropagation();
    triggerProperties.onClick(event);
  },
  // In the table, the trigger sits inside the row, whose click opens the note
  // Slideshow. The shell's toggle stays the open path; the row just must not
  // Also see the press.
  ActionsMenuTrigger = function ActionsMenuTrigger({
    label,
    renderArguments: { open, triggerProps: triggerProperties },
    shortcut,
  }: ActionsMenuTriggerProperties): JSX.Element {
    return (
      <button
        {...triggerProperties}
        aria-keyshortcuts={shortcut}
        aria-label={label}
        className={`row-menu-btn${resolveOpenClassName(open)}`}
        onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) => {
          handleTriggerClick(event, triggerProperties);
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
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    panel: LockedHTMLDivElement | undefined,
  ): void {
    handleMenuNavigation(event.nativeEvent, panel, '[role="menuitem"]');
  },
  renderActionsMenuTrigger = function renderActionsMenuTrigger(
    label: string,
    shortcut: string | undefined,
    arguments_: ActionsMenuTriggerArguments,
  ): JSX.Element {
    return (
      <ActionsMenuTrigger
        label={label}
        renderArguments={arguments_}
        shortcut={shortcut}
      />
    );
  },
  createActionsMenuTriggerRenderer = function createActionsMenuTriggerRenderer(
    label: string,
    shortcut: string | undefined,
  ): (arguments_: ActionsMenuTriggerArguments) => JSX.Element {
    return function ActionsMenuTriggerRenderer(
      arguments_: ActionsMenuTriggerArguments,
    ): JSX.Element {
      return renderActionsMenuTrigger(label, shortcut, arguments_);
    };
  },
  renderActionsMenuContent = function renderActionsMenuContent(
    items: readonly ActionsMenuItem[],
  ): (arguments_: { readonly close: () => void }) => JSX.Element {
    return function ActionsMenuContent({
      close,
    }: {
      readonly close: () => void;
    }): JSX.Element {
      return <ActionsMenuItems close={close} items={items} />;
    };
  },
  actionsMenuPanelProperties = {
    align: "end",
    closeOnRouteChange: true,
    initialFocus: focusFirstActionsMenuItem,
    onKeyDown: handleActionsMenuKeyDown,
    panelClass: "row-actions-menu",
    revealOnOpen: true,
    role: "menu",
  } as const,
  // In the table, the actions column is the last, unpinned column, so on a
  // Narrow window its button can be scrolled out of view. Opening from the
  // Keyboard has to bring it back first, or the menu anchors to a button the
  // Collector cannot see.
  ActionsMenuRender = function ActionsMenuRender(
    { items, label, shortcut }: ActionsMenuProperties,
    reference: LockedForwardedReference<ActionsMenuHandle>,
  ): JSX.Element {
    return (
      <AnchoredPopover
        {...actionsMenuPanelProperties}
        panelLabel={label}
        ref={reference}
        renderTrigger={createActionsMenuTriggerRenderer(label, shortcut)}
      >
        {renderActionsMenuContent(items)}
      </AnchoredPopover>
    );
  },
  ActionsMenu = forwardRef<ActionsMenuHandle, ActionsMenuProperties>(
    ActionsMenuRender,
  );

export default ActionsMenu;
