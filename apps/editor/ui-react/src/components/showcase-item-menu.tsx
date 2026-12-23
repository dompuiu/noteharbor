import buildShowcaseItemActions, {
  type ShowcaseItemMenuActionsInput,
} from "../lib/showcase-item-menu-actions";
import AnchoredPopover from "./anchored-popover";
import type { JSX } from "react";
import MenuIcon from "./menu-icon";
import handleMenuNavigation from "../lib/menu-navigation";

// The per-item actions menu that replaces edit mode's icon row. Every card
// Owns one; the items only depend on what the item is:
//
// - every item: add a note, a grouping, or a catalog shell after it, remove it
// - note: mark it owned or not
// - note: edit the note
// - note: open its sibling Compare tray, replace it with another library note
// - grouping: open, rename, set/clear its cover, duplicate to another showcase
// - category: duplicate to another showcase
// - note inside a grouping: make it the grouping's cover
// - anything inside a grouping: move out one level, to its grandparent
// - catalog shell: replace it with a library note, edit its details
//
// The trigger is a quiet `⋯` at the far end of the cell's title bar, opposite
// The drag grip. The panel uses the app's shared anchored popover (portal,
// Escape, outside press, focus return).

interface ShowcaseItemMenuProperties extends ShowcaseItemMenuActionsInput {
  readonly label: string;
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
  ShowcaseItemMenuButton = function ShowcaseItemMenuButton({
    action,
    onSelect,
  }: {
    readonly action: ReturnType<typeof buildShowcaseItemActions>[number];
    readonly onSelect: () => void;
  }): JSX.Element {
    let resolvedClassName = "";
    if (action.danger === true) {
      resolvedClassName = " showcase-item-menu-item--danger";
    }
    return (
      <button
        className={`showcase-item-menu-item${resolvedClassName}`}
        disabled={action.disabled}
        onClick={onSelect}
        role="menuitem"
        type="button"
      >
        <MenuIcon name={action.icon} />
        <span>{action.label}</span>
      </button>
    );
  },
  ShowcaseItemMenu = function ShowcaseItemMenu({
    label,
    ...properties
  }: ShowcaseItemMenuProperties): JSX.Element {
    const actions = buildShowcaseItemActions(properties);

    return (
      <AnchoredPopover
        align="end"
        panelClass="showcase-item-menu"
        initialFocus={(panel) => {
          const returnValue =
            panel.querySelector<HTMLElement>(
              '[role="menuitem"]:not(:disabled)',
            ) ?? panel;
          return returnValue;
        }}
        onKeyDown={(event, panel) => {
          handleMenuNavigation(event.nativeEvent, panel, '[role="menuitem"]');
        }}
        panelLabel={`Actions for ${label}`}
        role="menu"
        renderTrigger={({ triggerProps }) => {
          const returnValue = (
            <button
              {...triggerProps}
              aria-label={`Actions for ${label}`}
              className="showcase-item-menu-trigger"
              onKeyDown={(
                event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
              ) => {
                triggerProps.onKeyDown(event);

                // Forward Tab moves into the photo's Show back control before the
                // Ownership footer, so Item actions always leads the card.
                if (
                  event.defaultPrevented ||
                  event.key !== "Tab" ||
                  event.shiftKey ||
                  event.ctrlKey ||
                  event.altKey ||
                  event.metaKey
                ) {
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
              }}
              title="Item actions"
              type="button"
            >
              <ItemMenuGlyph />
            </button>
          );
          return returnValue;
        }}
      >
        {({ close }) => {
          const returnValue = (
            <div className="showcase-item-menu-list">
              {actions.map((action) => {
                const returnValue = (
                  <ShowcaseItemMenuButton
                    action={action}
                    key={action.key}
                    onSelect={() => {
                      close({ returnFocus: true });
                      action.run();
                    }}
                  />
                );
                return returnValue;
              })}
            </div>
          );
          return returnValue;
        }}
      </AnchoredPopover>
    );
  };

export default ShowcaseItemMenu;
