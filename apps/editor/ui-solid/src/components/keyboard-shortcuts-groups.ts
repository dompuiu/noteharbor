interface ShortcutItemData {
  readonly description: string;
  readonly keys: readonly string[];
}

interface ShortcutGroupData {
  readonly column: number;
  readonly items: readonly ShortcutItemData[];
  readonly title: string;
}

const shortcutItem = function shortcutItem(
    description: string,
    keys: readonly string[],
  ): ShortcutItemData {
    return { description, keys };
  },
  shortcutGroups: readonly ShortcutGroupData[] = [
    {
      column: 1,
      items: [
        shortcutItem("Focus the filter field", ["/"]),
        shortcutItem(
          "Find in the current view (filters, sort and selection stay put)",
          ["Ctrl/Cmd", "F"],
        ),
        shortcutItem("Go to the next / previous find match, wrapping", [
          "Enter",
          "Shift+Enter",
        ]),
        shortcutItem("Go to the next / previous find match", [
          "F3",
          "Shift+F3",
        ]),
        shortcutItem(
          "Move focus between rows (↑ from the first row → filter field; Shift+↑/↓ does nothing)",
          ["↑", "↓"],
        ),
        shortcutItem(
          "Move focus between rows (alternative; k from the first row → filter field)",
          ["j", "k"],
        ),
        shortcutItem("Scroll one page and focus the first row in view", [
          "PgUp",
          "PgDn",
        ]),
        shortcutItem("Focus the first / last row", ["Home", "End"]),
        shortcutItem(
          "Pan the columns to reveal ones hidden by a narrow window",
          ["←", "→", "h", "l"],
        ),
        shortcutItem("Jump to the first / last column", [
          "Ctrl/Cmd/Shift",
          "←",
          "→",
        ]),
        shortcutItem(
          "Move the focused row (or selected run) up/down; only in default order with no filters",
          ["Alt", "↑", "↓"],
        ),
        shortcutItem("Open the focused note", ["Enter"]),
        shortcutItem("Select / deselect the focused note", ["Space"]),
        shortcutItem(
          "Edit the focused note (or rename the collection when no row is focused)",
          ["e"],
        ),
        shortcutItem("Delete the focused note", ["d"]),
        shortcutItem("Copy the focused note's details", ["c"]),
        shortcutItem("Open the focused note's actions menu", ["o"]),
        shortcutItem(
          "Add a new note (in the Table screen, after the focused row when one is focused; otherwise at the end)",
          ["a"],
        ),
        shortcutItem(
          "Jump from a filter field to the first row (Tags opens its suggestions first)",
          ["↓"],
        ),
        shortcutItem(
          "Close find, leave the filter field, drop the selection, drop the row cursor, then clear filters",
          ["Esc"],
        ),
      ],
      title: "Table",
    },
    {
      column: 2,
      items: [
        shortcutItem("Go to the previous note", ["Alt", "←"]),
        shortcutItem("Go to the next note", ["Alt", "→"]),
        shortcutItem("Save the note and keep editing", ["Ctrl/Cmd", "S"]),
        shortcutItem("Save the note and close the editor", [
          "Ctrl/Cmd",
          "Shift",
          "S",
        ]),
        shortcutItem("Delete the note being edited", ["Ctrl/Cmd", "D"]),
        shortcutItem("Add a note before the one being edited", [
          "Ctrl/Cmd",
          "A",
        ]),
        shortcutItem("Move focus out of the field, then close the editor", [
          "Esc",
        ]),
      ],
      title: "Note editor",
    },
    {
      column: 2,
      items: [
        shortcutItem("Go to the previous / next note", ["←", "→"]),
        shortcutItem("Go to the first / last note", ["Home", "End"]),
        shortcutItem("Scroll the slideshow content", ["↑", "↓"]),
        shortcutItem("Add a note before the one on screen", ["a"]),
        shortcutItem("Edit the note on screen", ["e"]),
        shortcutItem("Open the image preview", ["Enter", "Space"]),
        shortcutItem("Close the slideshow", ["Esc"]),
      ],
      title: "Slideshow",
    },
    {
      column: 2,
      items: [
        shortcutItem("Go to the previous / next image", ["←", "→"]),
        shortcutItem("Go to the first / last image", ["Home", "End"]),
        shortcutItem("Zoom in / out", ["+", "−"]),
        shortcutItem("Pan the zoomed image", [
          "Ctrl/Cmd/Shift",
          "←",
          "↑",
          "→",
          "↓",
        ]),
        shortcutItem("Zoom in / out at the pointer", ["Wheel"]),
        shortcutItem("Zoom in, or fit the image again", ["Double-click"]),
        shortcutItem("Leave Zoom view, or close the preview", ["Esc"]),
      ],
      title: "Image preview",
    },
    {
      column: 3,
      items: [
        shortcutItem(
          "Move focus between the cards, category headers and add tiles in grid order",
          ["←", "↑", "→", "↓", "h", "j", "k", "l"],
        ),
        shortcutItem("Focus the first / last card", ["Home", "End"]),
        shortcutItem("Move the focus by a screen of rows", ["PgUp", "PgDn"]),
        shortcutItem("Open the focused card (view-mode note cards stay put)", [
          "Enter",
          "Space",
        ]),
        shortcutItem(
          "In the Siblings tray, move focus between the pinned note and its available siblings",
          ["←", "↑", "→", "↓", "h", "j", "k", "l"],
        ),
        shortcutItem(
          "In the Siblings tray, select the focused sibling; the next Enter replaces",
          ["Enter", "Space"],
        ),
        shortcutItem("Flip the focused note card between front and back", [
          "Shift",
          "←",
          "→",
        ]),
        shortcutItem("Flip the focused note card between front and back", [
          "Ctrl",
          "←",
          "→",
        ]),
        shortcutItem(
          "Drag a card onto another to reorder the level; use the card's ⋯ menu for add, rename, cover, and remove",
          ["Drag"],
        ),
        shortcutItem(
          "Move focus from the showcase name or photo size to the cards",
          ["↓"],
        ),
        shortcutItem("Add a note after the focused card", ["a"]),
        shortcutItem("Clear the card focus, then go up one level", ["Esc"]),
        shortcutItem("Toggle this help", ["?"]),
      ],
      title: "Showcase",
    },
    {
      column: 3,
      items: [
        shortcutItem("Toggle this help", ["?"]),
        shortcutItem(
          "Open the sidebar and navigate it with ↑/↓ or j/k, Enter, then Esc",
          ["b"],
        ),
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
  keyboardShortcutsGroupsModule = { shortcutColumns };

export default keyboardShortcutsGroupsModule;
