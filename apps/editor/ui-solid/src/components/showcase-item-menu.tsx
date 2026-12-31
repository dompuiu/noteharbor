/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- Item menu keeps its popover trigger, list, and card flip tab handoff in one module. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import buildShowcaseItemActions, {
  type ShowcaseItemMenuActionsInput,
} from "../lib/showcase-item-menu-actions";
import AnchoredPopover from "./anchored-popover";
/* jscpd:ignore-start */
import type AnchoredPopoverTypes from "./anchored-popover.types";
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
        /* jscpd:ignore-end */
        {...{ focusable: "false" }}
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
  resolveItemMenuButtonClassNameSolid =
    function resolveItemMenuButtonClassNameSolid(
      actionSolid: ShowcaseItemMenuButtonProperties["action"],
    ): string {
      if (actionSolid.danger === true) {
        return "showcase-item-menu-item showcase-item-menu-item--danger";
      }
      return "showcase-item-menu-item";
    },
  ShowcaseItemMenuButton = function ShowcaseItemMenuButton(
    properties: ShowcaseItemMenuButtonProperties,
  ): JSX.Element {
    return (
      <button
        class={resolveItemMenuButtonClassNameSolid(properties.action)}
        disabled={properties.action.disabled}
        onClick={(): void => {
          properties.onSelect();
        }}
        role="menuitem"
        type="button"
      >
        <MenuIcon name={properties.action.icon} />
        <span>{properties.action.label}</span>
      </button>
    );
  },
  isForwardTabKeySolid = function isForwardTabKeySolid(
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    return (
      !eventSolid.defaultPrevented &&
      eventSolid.key === "Tab" &&
      !eventSolid.shiftKey &&
      !eventSolid.ctrlKey &&
      !eventSolid.altKey &&
      !eventSolid.metaKey
    );
  },
  focusCardFlipOnTabSolid = function focusCardFlipOnTabSolid(
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ): void {
    if (!isForwardTabKeySolid(eventSolid)) {
      return;
    }
    const currentTargetSolid =
        eventSolid.currentTarget as LockedHTMLButtonElement | null,
      cellSolid = currentTargetSolid?.closest(".showcase-catalog-cell") as
        | HTMLElement
        | null
        | undefined,
      flipSolid = cellSolid?.querySelector<HTMLElement>(".showcase-card-flip");
    if (!flipSolid) {
      return;
    }
    eventSolid.preventDefault();
    flipSolid.focus();
  },
  ShowcaseItemMenuTrigger = function ShowcaseItemMenuTrigger(
    properties: ItemMenuTriggerProperties,
  ): JSX.Element {
    return (
      <button
        aria-controls={properties.triggerProps["aria-controls"]}
        aria-expanded={properties.triggerProps["aria-expanded"]}
        aria-haspopup={properties.triggerProps["aria-haspopup"]}
        aria-label={`Actions for ${properties.label}`}
        class="showcase-item-menu-trigger"
        id={properties.triggerProps.id}
        onClick={(event): void => {
          properties.triggerProps.onClick(event);
        }}
        onFocusOut={(event): void => {
          properties.triggerProps.onFocusOut(event);
        }}
        onKeyDown={(event): void => {
          properties.triggerProps.onKeyDown(event);
          focusCardFlipOnTabSolid(event);
        }}
        ref={properties.triggerProps.ref}
        title="Item actions"
        type="button"
      >
        <ItemMenuGlyph />
      </button>
    );
  },
  resolveInitialMenuFocusSolid = function resolveInitialMenuFocusSolid(
    panelSolid: LockedHTMLElement,
  ): LockedElement | undefined {
    return (
      panelSolid.querySelector<HTMLElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? panelSolid
    );
  },
  ShowcaseItemMenuList = function ShowcaseItemMenuList(
    properties: ItemMenuListProperties,
  ): JSX.Element {
    return (
      <div class="showcase-item-menu-list">
        <For each={properties.actions} keyed={(actionSolid) => actionSolid.key}>
          {(actionSolid) => {
            return (
              <ShowcaseItemMenuButton
                action={actionSolid()}
                onSelect={(): void => {
                  properties.close({ returnFocus: true });
                  actionSolid().run();
                }}
              />
            );
          }}
        </For>
      </div>
    );
  },
  handleItemMenuKeyDownSolid = function handleItemMenuKeyDownSolid(
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
    panelSolid: LockedHTMLDivElement | undefined,
  ): void {
    handleMenuNavigation(eventSolid, panelSolid, '[role="menuitem"]');
  },
  ShowcaseItemMenu = function ShowcaseItemMenu(
    properties: ShowcaseItemMenuProperties,
  ): JSX.Element {
    const actions = createMemo(() => buildShowcaseItemActions(properties), {
        lazy: true,
      }),
      renderItemMenuTrigger = function renderItemMenuTrigger(
        arguments_: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"],
      ): JSX.Element {
        return (
          <ShowcaseItemMenuTrigger
            label={properties.label}
            triggerProps={arguments_.triggerProps}
          />
        );
      };
    return (
      <AnchoredPopover
        align="end"
        initialFocus={resolveInitialMenuFocusSolid}
        onKeyDown={handleItemMenuKeyDownSolid}
        panelClass="showcase-item-menu"
        panelLabel={`Actions for ${properties.label}`}
        renderTrigger={renderItemMenuTrigger}
        role="menu"
      >
        {(arguments_: ItemMenuContentArguments) => {
          return (
            <ShowcaseItemMenuList
              actions={actions()}
              close={arguments_.close}
            />
          );
        }}
      </AnchoredPopover>
    );
  };

export default ShowcaseItemMenu;
