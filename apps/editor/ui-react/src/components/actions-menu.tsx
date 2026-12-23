import { type JSX, forwardRef } from "react";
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
  ActionsMenuLink = function ActionsMenuLink({
    close,
    item,
  }: ActionsMenuItemProperties): JSX.Element {
    return (
      <a
        className="row-actions-menu-item"
        data-shortcut={item.shortcut}
        href={item.href}
        onClick={(event: LockedReactMouseEvent<LockedHTMLAnchorElement>) => {
          event.stopPropagation();
          close();
        }}
        rel="noreferrer"
        role="menuitem"
        target="_blank"
      >
        <MenuIcon name={item.icon} />
        <span>{item.label}</span>
      </a>
    );
  },
  ActionsMenuButton = function ActionsMenuButton({
    close,
    item,
  }: ActionsMenuItemProperties): JSX.Element {
    let resolvedClassName = "";
    if (item.danger === true) {
      resolvedClassName = " row-actions-menu-item--danger";
    }
    return (
      <button
        className={`row-actions-menu-item${resolvedClassName}`}
        data-shortcut={item.shortcut}
        disabled={item.disabled}
        onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) => {
          // React portals bubble through the component tree, so
          // The menu item's click would otherwise reach the row
          // That owns this button and open the slideshow.
          event.stopPropagation();
          close();
          item.onSelect?.();
        }}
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
  ActionsMenu = forwardRef<ActionsMenuHandle, ActionsMenuProperties>(
    function ActionsMenu(
      { items, label, shortcut }: ActionsMenuProperties,
      reference: LockedForwardedReference<ActionsMenuHandle>,
    ) {
      return (
        <AnchoredPopover
          // In the table, the actions column is the last, unpinned column, so on
          // A narrow window its button can be scrolled out of view. Opening from
          // The keyboard has to bring it back first, or the menu anchors to a
          // Button the collector cannot see.
          align="end"
          panelClass="row-actions-menu"
          closeOnRouteChange
          initialFocus={(panel) =>
            panel.querySelector('[role="menuitem"]:not(:disabled)') ?? undefined
          }
          onKeyDown={(event, panel) => {
            handleMenuNavigation(event.nativeEvent, panel, '[role="menuitem"]');
          }}
          panelLabel={label}
          ref={reference}
          renderTrigger={({ open, triggerProps }) => {
            let resolvedClassName = "";
            if (open) {
              resolvedClassName = " is-open";
            }
            return (
              <button
                {...triggerProps}
                aria-keyshortcuts={shortcut}
                aria-label={label}
                className={`row-menu-btn${resolvedClassName}`}
                // In the table, the trigger sits inside the row, whose click opens
                // The note slideshow. The shell's toggle stays the open path; the
                // Row just must not also see the press.
                onClick={(
                  event: LockedReactMouseEvent<LockedHTMLButtonElement>,
                ) => {
                  event.stopPropagation();
                  triggerProps.onClick(event);
                }}
                type="button"
              >
                <ActionsMenuTriggerIcon />
              </button>
            );
          }}
          revealOnOpen
          role="menu"
        >
          {({ close }) => {
            const returnValue = (
              <>
                {items.map((item) => {
                  const returnValue = (
                    <ActionsMenuItemRow
                      close={close}
                      item={item}
                      key={item.key}
                    />
                  );
                  return returnValue;
                })}
              </>
            );
            return returnValue;
          }}
        </AnchoredPopover>
      );
    },
  );

export default ActionsMenu;
