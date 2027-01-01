# Editor and Viewer screens

Screen names follow [CONTEXT.md](../CONTEXT.md). The Solid parity preview in
`apps/editor/ui-solid` ports every Editor screen and flow below; the Viewer
screens remain Flutter-only. See the [Solid parity report](solid-parity.md)
for selection and residual risks.

## Editor navigation

The sidebar has two groups:

- Catalog: All notes, each collection, New collection, and Import / Export
- Showcases: each Showcase and New showcase

Press `?` in the editor for the keyboard shortcut sheet. Press `b` to focus the
sidebar.

The default destination is `/catalog/collections`. It opens the first
collection when one exists and shows the empty-library prompt otherwise.
`/catalog/banknotes` is retired and redirects to that destination.

## Table screen

Route: `/catalog/collections/:id/view`

This is the main editor screen for one collection. It shows:

- a filterable and sortable table with a field picker and value field; Enter
  commits a chip and clears earlier chips, while `Shift+Enter` or the mode
  control latches Add, where the same field ORs and different fields AND
- range filters such as `22-25` and `M1-M8` that expand to one chip per value
- tag suggestions, matched-text highlighting, and a `+N` overflow popover for
  rows with many tags
- a transient find bar opened with `Ctrl/Cmd+F` or the rail button; Enter and
  `Shift+Enter` or F3 and `Shift+F3` walk matches without changing filters,
  sort, selection, or URL, and an offer to search all notes when filters hide
  every match
- thumbnail previews and inline create and edit overlays
- bulk selection, delete, move to another collection, tag edits, and ownership
  edits
- drag-and-drop manual reordering in the default order
- slideshow launch on row activation
- inline collection rename and delete controls; the edit route shows the same
  table with the name field open
- row shortcuts `e` edit, `d` delete, `c` copy, `a` add, `o` open the actions
  menu, and navigation keys listed in the shortcut sheet

Collection edit route: `/catalog/collections/:id/edit`. A new collection starts
at `/catalog/collections/new/edit` as a sidebar draft. Save creates it, and
Cancel discards the draft without touching the server.

## All notes screen

Route: `/catalog/all-notes`

A union of every collection's notes in one table. It has the Table screen's
filter chips, Find bar, column picker, virtualized rows, sticky header, custom
vertical scrollbar, and a pinned Options column for the row actions that do not
depend on collection order: Open, Edit, Copy details, Open source, Move to…,
and Delete. It omits selection, bulk actions, drag reorder, Insert note below,
and Move up/Move down.

Notes from every collection appear once with a sticky Collection column. The
Catalog filter field is selected by default. The collection picker, Reset
view, empty-state Clear filters, filters, sort, and visible columns work over
the whole library. Collection sorting follows sidebar order.

Filter, collection, and sort state live in the URL so Back from a note restores
the view. Arrow keys move between rows, Enter opens a Note slideshow over the
current filtered and sorted view, and Esc returns to the table. The focused row
takes `e` edit, `d` delete, `c` copy, and `o` open its Options menu, while `a`
adds a note. The slideshow offers Edit in its top bar and with `e`. The result
count reports both visible notes and the number of collections.

## Import screen

Route: `/catalog/import-export`

The Import screen handles archives only:

- import a `.zip` archive in replace or merge mode
- export an archive from selected collections and Showcases
- delete all app data

The export picker blocks a Showcase export until every collection it needs is
selected. In the desktop app, Download archive asks for a destination first.
The dialog suggests `noteharbor-archive-YYYY-MM-DD.zip` in the downloads folder,
then documents, then home when one is missing. It writes the zip directly,
adds `.zip` when the name has no extension, and exports nothing when dismissed.
The web build uses a browser download.

## Note editor

Routes: `/catalog/notes/:id/edit` and the `#edit/<noteId>` hash over the Table
screen or Showcase canvas.

The editor creates and edits a note, chooses its collection and position,
manages images, tags, ownership, and notes, and runs Auto Populate from a
grading URL. It has save, save-and-close, delete, and previous and next note
shortcuts listed under `?`.

## Showcase screen

Routes: `/portfolio/showcases/:id/view` and `/portfolio/showcases/:id`.

A Showcase is one always-editable canvas with no draft or Save button. Adds,
renames, removals, cover choices, moves, and drag reorders write immediately.
The retired `/edit` URL redirects to the view.

- The drill is URL-synced: the current Grouping is `?node=<nodeId>` and the
  root has no parameter, so Back and shared links work.
- Cards are draggable onto another card to reorder or move within the level.
  Each card menu can add a note, Grouping, or Placeholder after it; rename or
  remove a Grouping; set or clear a cover; replace a note card with another
  library note; or fill a Placeholder.
- Categories render expanded at the root. Groupings drill to their direct
  children. Cards can also move, duplicate a Category placement or Grouping
  subtree into another Showcase, and open the Siblings tray to replace a note.
- The Add tile opens one dialog with Notes, Placeholder, and Grouping tabs.
- A Placeholder is a planned card with its own catalog metadata and free-text
  notes, separate from library Note notes. Picking a library note turns the
  same card into a note card in place and keeps its order.
- The toolbar has ownership filters, the owned meter, card layout choices
  Library label and Auction rail, photo size Small, Medium, and Large, and
  Slideshow. Layout and photo size persist per browser. The toolbar keeps its
  control slots on an empty Showcase.
- The header shows the Showcase note count or the catalog owned, seen, and
  unseen summary.

The Showcase sidebar row carries its count, or the owned and entry count for a
catalog Showcase.

## Viewer screens

The Flutter Viewer in `apps/viewer/flutter` is read-only. It starts empty and
imports an editor archive containing `banknotes.db` and `images/`. It runs
without the Node server and reads the imported local files.

The Viewer has:

- an Import screen for choosing or dropping an archive
- a Table screen with a collection switcher and an All notes scope that shows
  every collection's notes grouped by collection, with a Collection column
- a Note slideshow and Image popover over the current view

The Viewer's All notes scope is a view of the Table screen, not a separate
destination.
