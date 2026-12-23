import { type JSX, useEffect } from "react";
import ModalBackdrop from "./modal-backdrop";

interface ShortcutItemData {
  readonly description: string;
  readonly keys: readonly string[];
}

interface ShortcutGroupProperties {
  readonly items: readonly ShortcutItemData[];
  readonly title: string;
}

interface ShortcutColumnProperties {
  readonly groups: readonly ShortcutGroupProperties[];
}

interface ShortcutGroupData extends ShortcutGroupProperties {
  readonly column: number;
}

const ShortcutItem = function ShortcutItem({
    description,
    keys,
  }: ShortcutItemData): JSX.Element {
    return (
      <li>
        <span className="shortcuts-keys">
          {keys.map((key) => {
            const returnValue = <kbd key={key}>{key}</kbd>;
            return returnValue;
          })}
        </span>
        <span>{description}</span>
      </li>
    );
  },
  ShortcutGroup = function ShortcutGroup({
    items,
    title,
  }: ShortcutGroupProperties): JSX.Element {
    return (
      <div className="shortcuts-group">
        <h3>{title}</h3>
        <ul>
          {items.map((item) => {
            const returnValue = (
              <ShortcutItem
                description={item.description}
                key={`${item.description}|${item.keys.join("+")}`}
                keys={item.keys}
              />
            );
            return returnValue;
          })}
        </ul>
      </div>
    );
  },
  shortcutGroups: readonly ShortcutGroupData[] = [
    {
      column: 1,
      items: [
        { description: "Focus the filter field", keys: ["/"] },
        {
          description:
            "Find in the current view (filters, sort and selection stay put)",
          keys: ["Ctrl/Cmd", "F"],
        },
        {
          description: "Go to the next / previous find match, wrapping",
          keys: ["Enter", "Shift+Enter"],
        },
        {
          description: "Go to the next / previous find match",
          keys: ["F3", "Shift+F3"],
        },
        {
          description:
            "Move focus between rows (↑ from the first row → filter field; Shift+↑/↓ does nothing)",
          keys: ["↑", "↓"],
        },
        {
          description:
            "Move focus between rows (alternative; k from the first row → filter field)",
          keys: ["j", "k"],
        },
        {
          description: "Scroll one page and focus the first row in view",
          keys: ["PgUp", "PgDn"],
        },
        { description: "Focus the first / last row", keys: ["Home", "End"] },
        {
          description:
            "Pan the columns to reveal ones hidden by a narrow window",
          keys: ["←", "→", "h", "l"],
        },
        {
          description: "Jump to the first / last column",
          keys: ["Ctrl/Cmd/Shift", "←", "→"],
        },
        {
          description:
            "Move the focused row (or selected run) up/down; only in default order with no filters",
          keys: ["Alt", "↑", "↓"],
        },
        { description: "Open the focused note", keys: ["Enter"] },
        { description: "Select / deselect the focused note", keys: ["Space"] },
        {
          description:
            "Edit the focused note (or rename the collection when no row is focused)",
          keys: ["e"],
        },
        { description: "Delete the focused note", keys: ["d"] },
        { description: "Copy the focused note's details", keys: ["c"] },
        { description: "Open the focused note's actions menu", keys: ["o"] },
        {
          description:
            "Add a new note (in the Table screen, after the focused row when one is focused; otherwise at the end)",
          keys: ["a"],
        },
        {
          description:
            "Jump from a filter field to the first row (Tags opens its suggestions first)",
          keys: ["↓"],
        },
        {
          description:
            "Close find, leave the filter field, drop the selection, drop the row cursor, then clear filters",
          keys: ["Esc"],
        },
      ],
      title: "Table",
    },
    {
      column: 2,
      items: [
        { description: "Go to the previous note", keys: ["Alt", "←"] },
        { description: "Go to the next note", keys: ["Alt", "→"] },
        {
          description: "Save the note and keep editing",
          keys: ["Ctrl/Cmd", "S"],
        },
        {
          description: "Save the note and close the editor",
          keys: ["Ctrl/Cmd", "Shift", "S"],
        },
        {
          description: "Delete the note being edited",
          keys: ["Ctrl/Cmd", "D"],
        },
        {
          description: "Add a note before the one being edited",
          keys: ["Ctrl/Cmd", "A"],
        },
        {
          description: "Move focus out of the field, then close the editor",
          keys: ["Esc"],
        },
      ],
      title: "Note editor",
    },
    {
      column: 2,
      items: [
        { description: "Go to the previous / next note", keys: ["←", "→"] },
        { description: "Go to the first / last note", keys: ["Home", "End"] },
        { description: "Scroll the slideshow content", keys: ["↑", "↓"] },
        { description: "Add a note before the one on screen", keys: ["a"] },
        { description: "Edit the note on screen", keys: ["e"] },
        { description: "Open the image preview", keys: ["Enter", "Space"] },
        { description: "Close the slideshow", keys: ["Esc"] },
      ],
      title: "Slideshow",
    },
    {
      column: 2,
      items: [
        { description: "Go to the previous / next image", keys: ["←", "→"] },
        { description: "Go to the first / last image", keys: ["Home", "End"] },
        { description: "Zoom in / out", keys: ["+", "−"] },
        {
          description: "Pan the zoomed image",
          keys: ["Ctrl/Cmd/Shift", "←", "↑", "→", "↓"],
        },
        { description: "Zoom in / out at the pointer", keys: ["Wheel"] },
        {
          description: "Zoom in, or fit the image again",
          keys: ["Double-click"],
        },
        { description: "Leave Zoom view, or close the preview", keys: ["Esc"] },
      ],
      title: "Image preview",
    },
    {
      column: 3,
      items: [
        {
          description:
            "Move focus between the cards, category headers and add tiles in grid order",
          keys: ["←", "↑", "→", "↓", "h", "j", "k", "l"],
        },
        { description: "Focus the first / last card", keys: ["Home", "End"] },
        {
          description: "Move the focus by a screen of rows",
          keys: ["PgUp", "PgDn"],
        },
        {
          description: "Open the focused card (view-mode note cards stay put)",
          keys: ["Enter", "Space"],
        },
        {
          description:
            "In the Siblings tray, move focus between the pinned note and its available siblings",
          keys: ["←", "↑", "→", "↓", "h", "j", "k", "l"],
        },
        {
          description:
            "In the Siblings tray, select the focused sibling; the next Enter replaces",
          keys: ["Enter", "Space"],
        },
        {
          description: "Flip the focused note card between front and back",
          keys: ["Shift", "←", "→"],
        },
        {
          description: "Flip the focused note card between front and back",
          keys: ["Ctrl", "←", "→"],
        },
        {
          description:
            "Drag a card onto another to reorder the level; use the card's ⋯ menu for add, rename, cover, and remove",
          keys: ["Drag"],
        },
        {
          description:
            "Move focus from the showcase name or photo size to the cards",
          keys: ["↓"],
        },
        {
          description: "Add a note after the focused card",
          keys: ["a"],
        },
        {
          description: "Clear the card focus, then go up one level",
          keys: ["Esc"],
        },
        { description: "Toggle this help", keys: ["?"] },
      ],
      title: "Showcase",
    },
    {
      column: 3,
      items: [
        { description: "Toggle this help", keys: ["?"] },
        {
          description:
            "Open the sidebar and navigate it with ↑/↓ or j/k, Enter, then Esc",
          keys: ["b"],
        },
      ],
      title: "Everywhere",
    },
  ],
  // Three balanced columns: the long Table and Showcase groups each get their
  // Own column, while the middle holds the editor, slideshow and image preview.
  SHORTCUT_COLUMN_COUNT = 3,
  shortcutColumns = Array.from(
    { length: SHORTCUT_COLUMN_COUNT },
    (_, index) => index + 1,
  ).map((column) => shortcutGroups.filter((group) => group.column === column)),
  ShortcutColumn = function ShortcutColumn({
    groups,
  }: ShortcutColumnProperties): JSX.Element {
    return (
      <div className="shortcuts-column">
        {groups.map((group) => {
          const returnValue = (
            <ShortcutGroup
              items={group.items}
              key={group.title}
              title={group.title}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  KeyboardShortcutsHelp = function KeyboardShortcutsHelp({
    onClose,
  }: KeyboardShortcutsHelpProperties): JSX.Element {
    useEffect(() => {
      const onKeyDown = function onKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (!(event.key === "Escape" || event.key === "?")) {
          return;
        }

        event.preventDefault();
        onClose();
      };

      addEventListener("keydown", onKeyDown);

      return (): void => {
        removeEventListener("keydown", onKeyDown);
      };
    }, [onClose]);

    return (
      <ModalBackdrop
        ariaLabel="Keyboard shortcuts"
        backdropClassName="shortcuts-overlay"
        onClose={onClose}
        panelClassName="shortcuts-panel"
      >
        <div className="shortcuts-panel-header">
          <p className="eyebrow">Keyboard shortcuts</p>
          <button
            aria-label="Close keyboard shortcuts"
            className="icon-link"
            data-shortcut="Esc"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>
        <div className="shortcuts-groups">
          {shortcutColumns.map(
            (groups: readonly ShortcutGroupData[], index) => {
              const returnValue = (
                <ShortcutColumn groups={groups} key={index} />
              );
              return returnValue;
            },
          )}
        </div>
      </ModalBackdrop>
    );
  };

interface KeyboardShortcutsHelpProperties {
  readonly onClose: () => void;
}

export default KeyboardShortcutsHelp;
