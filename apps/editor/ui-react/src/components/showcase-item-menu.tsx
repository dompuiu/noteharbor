"use no memo";

import buildShowcaseItemActions, {
  type ShowcaseItemMenuActionsInput,
} from "../lib/showcase-item-menu-actions";
import AnchoredPopover from "./anchored-popover";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import type { JSX } from "react";
import MenuIcon from "./menu-icon";
import handleMenuNavigation from "../lib/menu-navigation";

interface ShowcaseItemMenuProperties extends ShowcaseItemMenuActionsInput {
  readonly label: string;
}

interface ShowcaseItemMenuButtonProperties {
  readonly action: ReturnType<typeof buildShowcaseItemActions>[number];
  readonly onSelect: () => void;
}

interface ItemMenuTriggerProperties {
  readonly label: string;
  readonly triggerProps: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"]["triggerProps"];
}

interface ItemMenuContentArguments {
  readonly close: (
    options?: AnchoredPopoverTypes["AnchoredPopoverCloseOptions"],
  ) => void;
}

interface ItemMenuListProperties {
  readonly actions: readonly ReturnType<
    typeof buildShowcaseItemActions
  >[number][];
  readonly close: (
    options?: AnchoredPopoverTypes["AnchoredPopoverCloseOptions"],
  ) => void;
}

const ItemMenuGlyph = function ItemMenuGlyph(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        height="16"
        viewBox="0 0 24 24"
        width="16"
      >
        <circle cx="5" cy="12" fill="currentColor" r="1.6" />
        <circle cx="12" cy="12" fill="currentColor" r="1.6" />
        <circle cx="19" cy="12" fill="currentColor" r="1.6" />
      </svg>
    );
  },
  resolveItemMenuButtonClassName = function resolveItemMenuButtonClassName(
    action: ShowcaseItemMenuButtonProperties["action"],
  ): string {
    if (action.danger === true) {
      return "showcase-item-menu-item showcase-item-menu-item--danger";
    }
    return "showcase-item-menu-item";
  },
  ShowcaseItemMenuButton = function ShowcaseItemMenuButton(
    properties: ShowcaseItemMenuButtonProperties,
  ): JSX.Element {
    return (
      <button
        className={resolveItemMenuButtonClassName(properties.action)}
        disabled={properties.action.disabled}
        onClick={properties.onSelect}
        role="menuitem"
        type="button"
      >
        <MenuIcon name={properties.action.icon} />
        <span>{properties.action.label}</span>
      </button>
    );
  },
  isForwardTabKey = function isForwardTabKey(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    return (
      !event.defaultPrevented &&
      event.key === "Tab" &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    );
  },
  focusCardFlipOnTab = function focusCardFlipOnTab(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ): void {
    if (!isForwardTabKey(event)) {
      return;
    }
    const flip = event.currentTarget
      .closest(".showcase-catalog-cell")
      ?.querySelector<HTMLElement>(".showcase-card-flip");
    if (!flip) {
      return;
    }
    event.preventDefault();
    flip.focus();
  },
  createTriggerKeyDownHandler = function createTriggerKeyDownHandler(
    triggerKeyDown: ItemMenuTriggerProperties["triggerProps"]["onKeyDown"],
  ): (event: LockedReactKeyboardEvent<LockedHTMLButtonElement>) => void {
    return function handleTriggerKeyDown(event): void {
      triggerKeyDown(event);
      focusCardFlipOnTab(event);
    };
  },
  ShowcaseItemMenuTrigger = function ShowcaseItemMenuTrigger(
    properties: ItemMenuTriggerProperties,
  ): JSX.Element {
    return (
      <button
        {...properties.triggerProps}
        aria-label={`Actions for ${properties.label}`}
        className="showcase-item-menu-trigger"
        onKeyDown={createTriggerKeyDownHandler(
          properties.triggerProps.onKeyDown,
        )}
        title="Item actions"
        type="button"
      >
        <ItemMenuGlyph />
      </button>
    );
  },
  resolveInitialMenuFocus = function resolveInitialMenuFocus(
    panel: LockedHTMLElement,
  ): LockedElement | undefined {
    return (
      panel.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)') ??
      panel
    );
  },
  createActionSelectHandler = function createActionSelectHandler(
    action: ShowcaseItemMenuButtonProperties["action"],
    close: ItemMenuListProperties["close"],
  ): () => void {
    return function handleActionSelect(): void {
      close({ returnFocus: true });
      action.run();
    };
  },
  ShowcaseItemMenuList = function ShowcaseItemMenuList(
    properties: ItemMenuListProperties,
  ): JSX.Element {
    return (
      <div className="showcase-item-menu-list">
        {properties.actions.map((action) => {
          const returnValue = (
            <ShowcaseItemMenuButton
              action={action}
              key={action.key}
              onSelect={createActionSelectHandler(action, properties.close)}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  handleItemMenuKeyDown = function handleItemMenuKeyDown(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    panel: LockedHTMLDivElement | undefined,
  ): void {
    handleMenuNavigation(event.nativeEvent, panel, '[role="menuitem"]');
  },
  createItemMenuTriggerRenderer = function createItemMenuTriggerRenderer(
    label: string,
  ): (
    arguments_: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"],
  ) => JSX.Element {
    return function renderItemMenuTrigger(arguments_): JSX.Element {
      return (
        <ShowcaseItemMenuTrigger
          label={label}
          triggerProps={arguments_.triggerProps}
        />
      );
    };
  },
  createItemMenuContentRenderer = function createItemMenuContentRenderer(
    actions: readonly ReturnType<typeof buildShowcaseItemActions>[number][],
  ): (arguments_: ItemMenuContentArguments) => JSX.Element {
    return function renderItemMenuContent(arguments_): JSX.Element {
      return (
        <ShowcaseItemMenuList actions={actions} close={arguments_.close} />
      );
    };
  },
  ShowcaseItemMenu = function ShowcaseItemMenu(
    properties: ShowcaseItemMenuProperties,
  ): JSX.Element {
    const actions = buildShowcaseItemActions(properties);
    return (
      <AnchoredPopover
        align="end"
        panelClass="showcase-item-menu"
        initialFocus={resolveInitialMenuFocus}
        onKeyDown={handleItemMenuKeyDown}
        panelLabel={`Actions for ${properties.label}`}
        role="menu"
        renderTrigger={createItemMenuTriggerRenderer(properties.label)}
      >
        {createItemMenuContentRenderer(actions)}
      </AnchoredPopover>
    );
  };

export default ShowcaseItemMenu;
