import { useEffect } from "react";
import { ModalBackdrop } from "./ModalBackdrop";

const shortcutGroups = [
    {
      title: "Table",
      column: 1,
      items: [
        { keys: ["/"], description: "Focus the filter field" },
        {
          keys: ["Ctrl/Cmd", "F"],
          description:
            "Find in the current view (filters, sort and selection stay put)",
        },
        {
          keys: ["Enter", "Shift+Enter"],
          description: "Go to the next / previous find match, wrapping",
        },
        {
          keys: ["F3", "Shift+F3"],
          description: "Go to the next / previous find match",
        },
        {
          keys: ["↑", "↓"],
          description:
            "Move focus between rows (↑ from the first row → filter field; Shift+↑/↓ does nothing)",
        },
        {
          keys: ["j", "k"],
          description:
            "Move focus between rows (alternative; k from the first row → filter field)",
        },
        {
          keys: ["PgUp", "PgDn"],
          description: "Scroll one page and focus the first row in view",
        },
        { keys: ["Home", "End"], description: "Focus the first / last row" },
        {
          keys: ["←", "→", "h", "l"],
          description:
            "Pan the columns to reveal ones hidden by a narrow window",
        },
        {
          keys: ["Ctrl/Cmd/Shift", "←", "→"],
          description: "Jump to the first / last column",
        },
        {
          keys: ["Alt", "↑", "↓"],
          description:
            "Move the focused row (or selected run) up/down; only in default order with no filters",
        },
        { keys: ["Enter"], description: "Open the focused note" },
        { keys: ["Space"], description: "Select / deselect the focused note" },
        {
          keys: ["e"],
          description:
            "Edit the focused note (or rename the collection when no row is focused)",
        },
        { keys: ["d"], description: "Delete the focused note" },
        { keys: ["c"], description: "Copy the focused note's details" },
        { keys: ["o"], description: "Open the focused note's actions menu" },
        {
          keys: ["a"],
          description:
            "Add a new note (in the Table screen, after the focused row when one is focused; otherwise at the end)",
        },
        {
          keys: ["↓"],
          description:
            "Jump from a filter field to the first row (Tags opens its suggestions first)",
        },
        {
          keys: ["Esc"],
          description:
            "Close find, leave the filter field, drop the selection, drop the row cursor, then clear filters",
        },
      ],
    },
    {
      title: "Note editor",
      column: 2,
      items: [
        { keys: ["Alt", "←"], description: "Go to the previous note" },
        { keys: ["Alt", "→"], description: "Go to the next note" },
        {
          keys: ["Ctrl/Cmd", "S"],
          description: "Save the note and keep editing",
        },
        {
          keys: ["Ctrl/Cmd", "Shift", "S"],
          description: "Save the note and close the editor",
        },
        {
          keys: ["Ctrl/Cmd", "D"],
          description: "Delete the note being edited",
        },
        {
          keys: ["Ctrl/Cmd", "A"],
          description: "Add a note before the one being edited",
        },
        {
          keys: ["Esc"],
          description: "Move focus out of the field, then close the editor",
        },
      ],
    },
    {
      title: "Slideshow",
      column: 2,
      items: [
        { keys: ["←", "→"], description: "Go to the previous / next note" },
        { keys: ["Home", "End"], description: "Go to the first / last note" },
        { keys: ["↑", "↓"], description: "Scroll the slideshow content" },
        { keys: ["a"], description: "Add a note before the one on screen" },
        { keys: ["e"], description: "Edit the note on screen" },
        { keys: ["Enter", "Space"], description: "Open the image preview" },
        { keys: ["Esc"], description: "Close the slideshow" },
      ],
    },
    {
      title: "Image preview",
      column: 2,
      items: [
        { keys: ["←", "→"], description: "Go to the previous / next image" },
        { keys: ["Home", "End"], description: "Go to the first / last image" },
        { keys: ["+", "−"], description: "Zoom in / out" },
        {
          keys: ["Ctrl/Cmd/Shift", "←", "↑", "→", "↓"],
          description: "Pan the zoomed image",
        },
        { keys: ["Wheel"], description: "Zoom in / out at the pointer" },
        {
          keys: ["Double-click"],
          description: "Zoom in, or fit the image again",
        },
        { keys: ["Esc"], description: "Leave Zoom view, or close the preview" },
      ],
    },
    {
      title: "Showcase",
      column: 3,
      items: [
        {
          keys: ["←", "↑", "→", "↓", "h", "j", "k", "l"],
          description:
            "Move focus between the cards, category headers and add tiles in grid order",
        },
        { keys: ["Home", "End"], description: "Focus the first / last card" },
        {
          keys: ["PgUp", "PgDn"],
          description: "Move the focus by a screen of rows",
        },
        {
          keys: ["Enter", "Space"],
          description: "Open the focused card (view-mode note cards stay put)",
        },
        {
          keys: ["←", "↑", "→", "↓", "h", "j", "k", "l"],
          description:
            "In the Siblings tray, move focus between the pinned note and its available siblings",
        },
        {
          keys: ["Enter", "Space"],
          description:
            "In the Siblings tray, select the focused sibling; the next Enter replaces",
        },
        {
          keys: ["Shift", "←", "→"],
          description: "Flip the focused note card between front and back",
        },
        {
          keys: ["Ctrl", "←", "→"],
          description: "Flip the focused note card between front and back",
        },
        {
          keys: ["Drag"],
          description:
            "Drag a card onto another to reorder the level; use the card's ⋯ menu for add, rename, cover, and remove",
        },
        {
          keys: ["↓"],
          description:
            "Move focus from the showcase name or photo size to the cards",
        },
        {
          keys: ["a"],
          description: "Add a note after the focused card",
        },
        {
          keys: ["Esc"],
          description: "Clear the card focus, then go up one level",
        },
        { keys: ["?"], description: "Toggle this help" },
      ],
    },
    {
      title: "Everywhere",
      column: 3,
      items: [
        { keys: ["?"], description: "Toggle this help" },
        {
          keys: ["b"],
          description:
            "Open the sidebar and navigate it with ↑/↓ or j/k, Enter, then Esc",
        },
      ],
    },
  ],
  // Three balanced columns: the long Table and Showcase groups each get their
  // Own column, while the middle holds the editor, slideshow and image preview.
  SHORTCUT_COLUMN_COUNT = 3,
  shortcutColumns = Array.from(
    { length: SHORTCUT_COLUMN_COUNT },
    (_, index) => index + 1,
  ).map((column) => shortcutGroups.filter((group) => group.column === column)),
  KeyboardShortcutsHelp = function KeyboardShortcutsHelp({
    onClose,
  }: KeyboardShortcutsHelpProps) {
    useEffect(() => {
      const onKeyDown = function onKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape" || event.key === "?") {
          event.preventDefault();
          onClose();
        }
      };

      window.addEventListener("keydown", onKeyDown);

      return () => window.removeEventListener("keydown", onKeyDown);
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
          {shortcutColumns.map((groups, index) => (
            <div className="shortcuts-column" key={index}>
              {groups.map((group) => (
                <div className="shortcuts-group" key={group.title}>
                  <h3>{group.title}</h3>
                  <ul>
                    {group.items.map((item) => (
                      <li key={`${item.description}|${item.keys.join("+")}`}>
                        <span className="shortcuts-keys">
                          {item.keys.map((key) => (
                            <kbd key={key}>{key}</kbd>
                          ))}
                        </span>
                        <span>{item.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      </ModalBackdrop>
    );
  };

interface KeyboardShortcutsHelpProps {
  onClose: () => void;
}

export { KeyboardShortcutsHelp };
