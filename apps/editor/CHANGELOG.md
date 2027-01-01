# Changelog

All notable changes to the Note Harbor Editor (desktop, server, and web) are
documented in this file.

## [Unreleased]

## [2.28.5] - 2027-01-01

### Fixed in 2.28.5

- Sidebar: hovering the rail focuses its active option without painting a
  focus ring until a key is pressed, including on first load.

## [2.28.4] - 2027-01-01

### Fixed in 2.28.4

- All notes: filtering, clearing filters, and other row-count changes now
  refresh the virtual table immediately, keeping rendered rows and the footer
  count in sync.

## [2.28.3] - 2027-01-01

### Fixed in 2.28.3

- Sidebar: hovering a collapsed sidebar focuses its option, leaving it closes
  the sidebar and returns focus to the page, and arrow or Tab keys enter the
  open list with a single focus ring on the move arrows.
- All notes: Escape clears active table filters and blurs focused controls
  above the table, and row keyboard shortcuts work again.
- Showcase: opening the keyboard shortcuts help handles Escape and focus
  consistently with the table shortcuts.

## [2.28.2] - 2027-01-01

### Added in 2.28.2

- Auto Populate: the Rust server now launches the CDP browser for both
  `pnpm dev` and the packaged Tauri app, including Linux Chrome/Chromium and
  Windows Chrome from WSL.

### Fixed in 2.28.2

- Auto Populate: launching the scrape browser no longer depends on the
  desktop bridge, so it works in the browser-based dev server too.

## [2.28.1] - 2027-01-01

### Fixed in 2.28.1

- Desktop: Open source and other `target="_blank"` links now open in the
  system browser from the Tauri app instead of being dropped by the WebView.
- All notes: Escape closes the Note editor first and leaves the slideshow
  open; closing the slideshow keeps the filtered table and restores its row.
- All notes: each row carries an Options column with Open, Edit, Copy details,
  Open source, Move to…, and Delete, without reorder actions.

## [2.28.0] - 2026-12-31

### Added in 2.28.0

- Editor: the Solid 2 UI is now the default app, with the notes table,
  collection, note editor, scrape and archive flows, slideshow, Showcases,
  sidebar, filters, and dialogs ported to match React. The React app stays
  available with `NOTE_HARBOR_UI=react` or `--ui react`.
- Route loading: lazy routes now show a branded loading screen with the brand
  mark, an "Opening your archive" title, a status line, and a thin progress
  bar in both UIs.
- Sidebar: Tab and Shift+Tab move focus between a row's move arrows, back to
  the row link, and across rows, so reordering stays keyboard-only.
- Table: dragging rows near the viewport edge now auto-scrolls the table, and
  thumbnails show a hover preview.
- Collection slideshow: Solid cards now show scraped details.
- Desktop builds: add `--small` to the Tauri build commands for a smaller
  binary (`opt-level = "s"`, thin LTO, panic abort, stripped symbols).

### Fixed in 2.28.0

- Table: the top and bottom spacers now wait for the measured width, so an
  empty spacer no longer fills the viewport and jumps before rows paint.
- Solid editor: closed parity gaps in collection bulk actions, deletion
  confirmations, filter suggestions, slideshow plates and Escape handling,
  table End and edge-Tab focus, and sidebar keyboard focus.
- Solid editor: pending thumbnails shimmer behind placeholders and preload
  lookahead, while slideshow plates stay mounted and preload neighboring full
  images.

## [2.27.2] - 2026-12-27

### Fixed in 2.27.2

- Note editor: the add/edit form now shows fields in the original order, with
  Date after Denomination and before Catalog #.

## [2.27.1] - 2026-12-25

### Fixed in 2.27.1

- Slideshow: the image plates now carry React keys, so a note with two sides no
  longer logs a missing-key warning.
- Keyboard shortcuts help: the two Showcase flip entries now use distinct React
  keys, so opening the help no longer logs a duplicate-key warning.

## [2.27.0] - 2026-12-25

### Added in 2.27.0

- Position picker: each note row now names its issue date after the catalog
  number and grade, and omits the separator when the date is missing.
- Image popover: the plate now sits on a recessed mat frame that hugs the image
  at Fit and frames the zoomed crop at 1:1 and on the zoom ladder.

## [2.26.0] - 2026-12-15

### Added

- All notes slideshow: the top bar now carries an **Edit** action and the `e`
  shortcut opens the Note editor over the slideshow, so a note can be edited
  without leaving the walk. Saving returns to the same note and reloads the
  view; Escape asks before discarding unsaved changes.

## [2.25.1] - 2026-12-10

### Fixed in 2.25.1

- Note editor: the **Generate thumbnail** checkbox now draws its focus ring
  around the box itself instead of a tall band. The editor's text-field sizing
  no longer stretches the checkbox.

## [2.25.0] - 2026-12-05

### Added in 2.25.0

- Image popover: the header names the open note's collection beneath its title,
  so a scan opened from the Note slideshow, the Note editor, a Showcase, or the
  Siblings tray stays connected to its collection. All notes names each note's
  own collection.

### Fixed in 2.25.0

- All notes: the slideshow's top bar names the open note's collection instead of
  reading "All notes".

## [2.24.4] - 2026-11-27

### Fixed in 2.24.4

- Note editor: checking **Generate thumbnail** on a note that already had a
  thumbnail no longer deletes the freshly generated file during the save. The
  saved note now shows the generated thumbnail instead of "Image unavailable".

## [2.24.3] - 2026-11-27

### Added in 2.24.3

- All notes screen: a new **Add note** button in the rail opens the create form
  over the table, so the current collection, filters, and sort stay in place
  behind it. The form starts without a collection, and Save stays off until one
  is chosen; tag suggestions follow the choice. Escape closes the form from any
  point, and a saved note reloads the table.

### Fixed in 2.24.3

- Note editor: the full-screen note route now scrolls like the overlay. The
  header scrolls with the form instead of staying pinned above an inner scroll
  area, so the Collection and position fields are no longer cut off below the
  fold.

## [2.24.2] - 2026-11-23

### Fixed in 2.24.2

- Showcase: the Add dialog's note picker lets you choose any filter field again.
  Its field menu, tag suggestions and **+N** more-filters list painted under the
  dialog scrim, so clicking them dismissed the dialog and only the default
  Catalog field could be used.

## [2.24.1] - 2026-11-21

### Fixed in 2.24.1

- All notes screen: the last sorted column and direction now survive a restart,
  on the web and in the desktop app. A visit whose URL names its own sort — a
  bookmark or a slideshow link — still wins for that visit.

## [2.24.0] - 2026-11-21

### Fixed in 2.24.0

- Table screen: each collection's sort column, direction, and column choice now
  survive a desktop app restart. The desktop shell saves them beside its other
  preferences, because every launch serves the UI from a new local origin and
  would otherwise start from the defaults.
- Showcase: the card layout preference now has the desktop command permissions
  it needs, so Library label / Auction rail is remembered across desktop
  restarts too.

## [2.23.4] - 2026-11-21

### Changed in 2.23.4

- Notes: saving a note with photos is much faster. Decoding and WebP encoding
  now run on dedicated worker threads, and the development build compiles the
  image pipeline optimized instead of unoptimized.

### Fixed in 2.23.4

- Notes: a save no longer holds the cross-instance write lock while it downloads
  and re-encodes photos, so a large save cannot block another Editor instance
  sharing the same data directory.

## [2.23.3] - 2026-11-21

### Changed in 2.23.3

- Table screen: Replace mode now clears every existing filter chip before
  committing the new value, instead of replacing only the same field's chips.
  Add still keeps the other fields and ORs the same field.

## [2.23.2] - 2026-11-21

### Changed in 2.23.2

- Showcase: the item menu now lists **Add placeholder after** before **Add
  grouping after**.

### Fixed in 2.23.2

- Showcase: **Add note after**, **Add placeholder after**, and **Add grouping
  after** each open the Add dialog on their own tab instead of always starting
  on Notes.

## [2.23.1] - 2026-11-21

### Changed in 2.23.1

- Showcase: the Siblings Compare tray is fully keyboard-navigable. Arrow keys
  (and `h`/`j`/`k`/`l`) move focus between the pinned note and its available
  siblings, with a whole-card focus ring; Home and End jump to the ends. Enter
  or Space selects the focused sibling and hands focus to **Replace note**,
  arrows from the footer return to the pick, and the tray opens on the first
  available sibling.

### Fixed in 2.23.1

- Showcase: focus stays inside the Compare tray after a failed sibling load and
  **Try again**, and closing the pinned note's image preview returns focus to
  that note's photo.

## [2.23.0] - 2026-11-20

### Added in 2.23.0

- Showcase: a Note card whose Note has Siblings shows a quiet **3 siblings**
  chip in its ownership footer. The chip opens a Compare tray that pins the
  current Note, lists its siblings owned-first with collection, serial, grade,
  tags, and state, marks the ones already in this Showcase as unavailable, and
  replaces the card in place with Undo. Siblings match the exact Catalog value,
  Denomination, and Issue date after write normalization; the old **Replace with
  a note…** picker is unchanged.

### Changed in 2.23.0

- Showcase: a note card and a placeholder now read their free text through the
  same notes block, titled **Note** — two lines under the metadata in the
  Library label, four in the Auction rail, and the same block in the add/edit
  preview. The placeholder's separate inline line is gone, and a placeholder
  that carries a note no longer repeats “No specimen recorded yet.” Clamped text
  keeps the full string in `title` and the card's description, so a long
  reminder never loses its tail.
- Showcase: the **Edit placeholder** dialog now uses the Add dialog's width, so
  the shared form reads the same in both modes and Source / Notes stay under the
  metadata column.

## [2.22.0] - 2026-11-20

### Added in 2.22.0

- Showcase: every grouping's `⋯` menu now offers **Duplicate to showcase…**.
  Pick another showcase, then the category or grouping inside it that should
  hold the copy; each destination is labelled with its full path so same-named
  groupings stay distinguishable. The copy appends after the chosen parent's
  last child and carries every nested grouping, note card, placeholder, manual
  cover, and sibling order. Notes are referenced rather than cloned, and the
  source showcase is untouched. Targets with nowhere to put the copy are
  explained, a failed tree load can be retried, and the category duplicate flow
  is unchanged.

- Showcase: a catalog entry (placeholder) now carries its own free-text Notes,
  titled Note on the unseen card under the date and in the add/edit form's
  preview. Notes travel through the wire shape, the schema, grouping and
  category duplication, and archive import/export; filling the placeholder with
  a library note clears them. Source stays optional, as every placeholder field
  was.

### Changed in 2.22.0

- Showcase: a Catalog entry is only a planned position. The retired specimen
  model is gone end to end — the `showcase_catalog_notes` join and its triggers,
  `PUT /api/nodes/:id/notes`, `note_ids` on entry creation, the
  `specimens`/`primary_note_id` wire fields, and the card's specimen rendering.
  An entry from an older database keeps its catalog metadata and loses its
  specimen links; replace it with a library note when the slot is filled.

## [2.21.3] - 2026-11-19

### Changed in 2.21.3

- Editor: every screen's bottom inset narrows from 16px to 6px, so the content
  sits closer to the window's bottom edge.

### Fixed in 2.21.3

- Showcase note picker: the filter field's focus ring is no longer clipped at
  the top and bottom edges of the Add notes and Replace dialogs. The scrolling
  bodies now reserve the ring's reach on every side instead of only inline.

- Tag suggestions: a highlighted match stays in the label's text flow, so a row
  no longer spaces the unhighlighted halves away from the match and reads "or
  ange tint".

## [2.21.2] - 2026-11-19

### Fixed in 2.21.2

- Desktop: un-maximizing keeps the window's normal size and position. Windows
  reports a maximize before it flips the maximized flag, so the shell recorded
  the maximized rect as the normal bounds; the maximized state now comes from
  the OS window style. The state file is also replaced atomically, so an
  installer closing the app mid-write cannot leave a truncated
  `window-state.json`.

## [2.21.1] - 2026-11-18

### Fixed in 2.21.1

- Note editor: a PMG scrape now reads the denomination from descriptions that
  carry a `Pick Unlisted` reference and a trailing qualifier —
  `Romania / Foreign Exchange Certificate, 0.10 Lei Pick Unlisted ND
  (ca. 1970s) - Navrom` fills `0.10 Lei`, and the `10 Centi` variety fills
  `10 Centi`, instead of leaving the field empty. Spaced date ranges such as
  `1944 - 1945` are no longer mistaken for qualifiers.

## [2.21.0] - 2026-11-18

### Changed in 2.21.0

- Table screen: the collection's name and menu now sit above the table as the
  screen's title, and the view's controls — filter, Add note, Find, Reset view
  and Columns — live in the card's own top rail. The eyebrow above the
  collection name is gone, so the rows start higher. The count, sort and reorder
  undo moved to the band under the card, beside the key hints, and the
  bulk-action pill's height is reserved in the scroll range so the last row can
  always be scrolled clear of it.

- Table filter rail: the condition chips now share the filter field's line for
  as long as every condition fits there whole. The first condition that would
  need a `+N` sends the row underneath, where the count appears only if that row
  is full too; a lone condition stays on the line and truncates. While a view
  has no conditions, the idle hint states the commit model in one line — Replace
  swaps the field's values, Add ORs them — and the view controls keep the
  field's line in either state.

- Table: the row actions column is pinned at the right behind the same hairline
  and a mirrored pan shadow, so Open, Edit, Copy, Insert and Delete never leave
  the card. The checkbox column and its header are one click target, and the
  drag handle's rest tone is legible on the rail.

### Fixed in 2.21.0

- Table: the filter field and the inline chip editor carry a name and a
  per-instance id, so the browser's form-field heuristics stop warning when the
  table and the showcase picker are mounted at once. The find bar, scoped field,
  filter field, row menu and column and ownership rows all take the standard 2px
  accent ring, and the sort, tag and row-menu chrome stops moving under reduced
  motion.

## [2.20.0] - 2026-11-18

### Added in 2.20.0

- Showcase note picker: each row now carries the note's grading — the company
  and the grade it gave, `PMG 66 EPQ` — in its own column, and the column header
  sorts by grade. The row's checkbox announces the grading too, and narrow
  windows drop the grading column ahead of the collection so the caption keeps
  its width.

- Showcase: a top-level category's `⋯` menu now offers **Duplicate to
  showcase…**, which copies the whole subtree — groupings, note cards,
  placeholders, specimens, covers, and sibling order — into another showcase as
  a separate placement. The shared pool label is reused, notes are referenced
  rather than cloned, and the copy appends after the target's last category.
  Targets that already place the label are disabled, and the server refuses a
  clash without writing anything. The source showcase stays open.

- Showcase note picker: the Table's chip filter bar now backs the picker — field
  chips, Add/Replace commit modes, comma/range values and `!` negation, with tag
  suggestions — and a sort control orders the list by collection or any
  filterable note field, ascending or descending, including reversing the
  default order. The picker projection now carries company, grade, serial and
  owned so those filters and its Owned/Seen chips read the note itself.

### Changed in 2.20.0

- Showcase note picker: the Add dialog's Notes tab and the Replace finder now
  wear the same shell and the same row layout. The title, subtitle and close X
  sit in the dialog head, the filter owns its row, the tabs, filter and table
  share one 16px rhythm, and the note count moved into the footer beside the
  action, so the list starts higher. Opening the dialog now moves focus to the
  filter instead of leaving it on the showcase. The list is a compact table now:
  a fixed header row carries the select-all checkbox and click-to-sort column
  labels, replacing the sort field and the Select all/Deselect all buttons; a
  third click on a sorted column returns to the default order. Each row is an
  aligned grid — checkbox, thumbnail, caption, catalog number, collection, and
  Owned/Seen (or Added) — with a small inset between rows. Selection lives in
  the checkbox and the footer count, so a run of selected notes no longer paints
  one merged wash.
- Showcase note picker: the list carries the Table's keyboard niceties at its
  smaller size — Down/j and Up/k walk the rows, Up from the first row returns to
  the filter, Home/End jump, PageDown/PageUp page, Space or Enter toggles, and
  the cursor skips notes already on the entry. A row outside the virtual window
  scrolls in before it takes focus. The full-size thumbnail preview is a
  pointer-only affordance now, so keyboard navigation does not throw a preview
  bubble over the list.

## [2.19.0] - 2026-11-17

### Added in 2.19.0

- Showcase: a note card's `⋯` menu now offers **Replace with a note…**, the same
  finder a placeholder uses. Picking a library note swaps the card's note in
  place, keeping the card's id, parent, and position.

### Changed in 2.19.0

- Import screen: the screen now reads as two facing tasks, **Bring data in** and
  **Take data out**, with the import mode written as two outcomes, the export
  selection drawn as checkbox chips, an **Inside the .zip** summary, and the
  destructive reset set apart at the foot behind its own danger edge. Copy is
  shorter, the page reports the catalog's counts, and the archive file shows its
  size and ready state once chosen.

- Showcase: a category's `⋯` menu now offers **Rename category…**, and its name
  field is a combobox over the category pool. Picking a label adopts it for this
  Showcase; typing a new name creates a label and uses it here. The label left
  behind is pruned once no Showcase places it. Renaming no longer changes every
  Showcase that used the label, and a name clash inside the same Showcase reads
  "This category is already in the showcase."

### Fixed in 2.19.0

- Showcase: a name dialog's failure now shows once, inside the dialog, instead
  of repeating as a banner and a toast as well.

- Export (desktop): **Download archive** now opens the operating system's save
  dialog, pre-filled with `noteharbor-archive-YYYY-MM-DD.zip` and the downloads
  folder (Documents, then home, when that folder is missing), appends `.zip`
  when the chosen name carries no extension, and writes the zip straight to the
  chosen path. The export claims the `exporting_archive` operation first, so a
  running import reports its conflict instead of letting the user pick a folder
  for nothing. Dismissing the dialog exports nothing, and the result card shows
  the saved name and path. Previously the desktop webview handled the download
  itself — WebKitGTK dropped the file into the system downloads directory with
  no prompt — so there was no way to choose a name or folder.

## [2.18.0] - 2026-11-17

### Fixed in 2.18.0

- Sidebar: a collection's rail count now follows the notes on its table. Adding,
  deleting, or moving a note reports the landed count back to the sidebar, so
  the collapsed badge no longer keeps the number it loaded with at boot. A note
  moved or added into another collection raises that row's badge too, and saving
  a note from a Showcase editor refreshes the showcase row's owned count.

- Note editor: Auto Populate no longer reports "no fields were found" on a first
  scrape in a cold browser. After the navigation settles (or straight away for a
  reused tab) the server now polls the page every 300 ms until it carries the
  data the site's parser reads — up to 15 s — instead of reading it after a
  fixed 2 s delay, so a slow first page load waits for the real page. The shared
  navigation budget also rose from 30 s to 45 s for slow page loads.

- Note editor: a PMG scrape now keeps the full catalog number from the page's
  note reference, which lists the region code first. Romanian **M8** lands as
  `M8` instead of `8`, and `112a1` keeps its trailing digit instead of stopping
  at `112a`.

## [2.17.0] - 2026-11-17

### Added in 2.17.0

- Note editor: a full scan's image card now carries a **View** action that opens
  the Image popover over the draft — Fit first, then **1:1** and the zoom
  ladder, with the note's Front | Back scans as its pages. It shows a pending
  upload or scraped file in place of the stored scan, returns focus to the card
  on close, and leaves the draft untouched.

### Changed in 2.17.0

- Showcase cards: a presentation-only Showcase now draws the same catalog card
  as one with placeholders. Every note leaf carries the compact catalog code,
  the date and denomination row, the grade, the notes preview and the Seen/Owned
  footer, which toggles the note's library-wide ownership. The note card's info
  tooltip and its `i` shortcut are gone. The `N notes` subtitle is removed, the
  ✓ Complete chip appears on every Showcase, and the filter empty states share
  one neutral copy, so the canvas reads the same with or without placeholders.

- Showcase cards: the metadata row now reads the denomination first and the date
  second — `1 leu · 1917` — in both the Library label and the Auction rail.

- Note editor: the first click on a Note image slot now selects it, so a
  screenshot can be pasted with Ctrl/Cmd+V; a second click on the selected
  card's image area opens the file picker. Keyboard activation still opens the
  picker straight away.

- Showcase: the note editor opened from a card now names the note in the URL as
  `#edit/<id>`, so a reload or bookmark lands back in the editor. Closing or
  saving clears it; the drill's `?node=` stays in place. The editor also drops
  the Table screen's position counter, which had read `- / 0` here.

## [2.16.0] - 2026-11-17

### Changed in 2.16.0

- Showcase cards: the record's free-text **notes** now read on the card as a
  preview. The Library label keeps two lines under the caption; the Auction rail
  pins four lines in the identity column behind a margin rule. A catalog card
  shows its primary specimen's notes, and a card without text keeps its old
  height.

- Showcase: every Showcase now shows the full view toolbar — ownership filters,
  owned meter, card layout, photo size, and Slideshow — whether or not it has
  placeholders. A presentation-only Showcase filters and presents its note
  leaves by the same ownership states, so Slideshow plays the notes marked
  owned. The card layout switch now reaches note cards too: Library label stacks
  the photo over its caption, while Auction rail puts the photo beside it. The
  controls keep their slots on an empty showcase, where the chips read 0 and the
  meter stays at 0 of 0 owned, so the trailing cluster never slides left.

- Showcase: the Auction rail's identity column now takes a share of a wide card
  instead of staying a fixed 132px strip, so the photo's spare width goes to the
  name, contents and count; the grouping's contents list wraps onto as many
  lines as it needs instead of ending in an ellipsis. Notes, groupings and
  catalog cards read the one width, so a mixed row keeps a single identity line.

## [2.15.0] - 2026-11-16

### Fixed in 2.15.0

- Showcase: the view toolbar no longer depends on placeholders. Every Showcase
  keeps the row — a presentation-only or empty one shows only the photo-size
  control — while the catalog filters, card layout, and Slideshow appear only
  when the checklist has placeholders.

### Changed in 2.15.0

- Showcase: a Grouping card now reads as a folio. One 34px header carries the
  drag grip, folder, name and actions menu; the cover sits on the same hairline
  plate as a catalog photo; a contents row counts notes, placeholders and nested
  groupings; and a quiet open row closes the card, so its header, photo,
  metadata and action rows line up with the catalog card beside it. In the
  Auction rail the card turns into a rail label: photo left, identity right with
  the folder-led GROUPING kicker, name, contents and a large count.
- Showcase: the New category dialog now says **Add category** places the
  category in the showcase instead of implying that typing the name adds it
  immediately.

## [2.14.0] - 2026-11-16

### Fixed in 2.14.0

- Showcase: an unseen placeholder in the Auction rail now stands as tall as the
  note cards around it; its well keeps the photo's 2/1 shape instead of
  collapsing to the body's 148px floor.
- Showcase: the canvas no longer cuts the last card's bottom edge — the scroller
  leaves a 24px frame under the final row, so its border, rounded corners and
  focus ring stay whole.
- Showcase: the page's scrollbar is no longer clipped in half by the screen's
  edge; the scrolling body and the screen now share the same 8px focus-ring band
  as the collection screens.
- Showcase: the front/back flip chip now disappears when the pointer leaves a
  note or catalog card, even after clicking it parked focus on the card. A card
  focused from the keyboard still keeps the chip visible.
- Showcase: catalog note cards with a distinct back reveal the two-arrow flip
  control on hover or focus again, in both the Library-label and Auction-rail
  layouts. Clicking it (or Shift/Ctrl + ←/→ on the focused card) shows the back
  without opening the slideshow; the pointer or focus leaving returns to the
  front, and activating a note leaf opens its image preview at the face the
  collector can see.
- Showcase: choosing **Medium** in the Auction rail layout now widens the cards;
  the rail's fixed identity column used to floor Small and Medium to the same
  minimum, so the middle size changed nothing. The rail grid now gives each size
  its own column count, so the rows fill the canvas evenly like the Library
  label and each size reads differently.
- Showcase: Tab now walks a catalog card's body, then its actions menu (the
  dots), then its ownership footer, and the next Tab selects the next card.
  Focusing the footer marks its row with a red rule and a soft tint instead of
  stacking a second border on the card's frame; the frame keeps its ring while
  focus stays anywhere inside the card.

### Changed in 2.14.0

- Showcase: the Auction rail's photo now sets the card's height from its width
  like the Library label, so **Large** cards give the plate more room instead of
  leaving it floating in a short card.
- Showcase cards: each card is titled once, in a window bar at the top with the
  drag grip and the actions menu on either side, instead of a caption under the
  photo. The title reads catalog · date · denomination, and shows a short
  **P17** on Small cards and **Pick 17** on Medium and Large, so a narrow card
  keeps the whole line.
- Note editor: an **I own this note** toggle on both create and edit saves the
  note's library-wide ownership flag with the rest of the note; it applies to
  every Showcase the note appears in.
- Note editor: new notes start unowned, including notes restored from a database
  or archive that predates ownership; tick **I own this note** when the note is
  in hand.
- Table screen: the selection bar sets ownership through one **Ownership…**
  panel — pick **Owned** or **Unowned**, then apply — so a whole collection can
  be brought into ownership state without opening notes one by one. The panel
  shows how much of the selection already carries each state, and Escape or
  Cancel leaves the notes untouched.

## [2.13.2] - 2026-11-14

### Fixed in 2.13.2

- Desktop: the window now remembers where you put it on screen as well as its
  size, and un-maximizing — or relaunching after a maximized session — returns
  to the last normal window bounds instead of staying full-screen-sized.

## [2.13.1] - 2026-11-14

### Fixed in 2.13.1

- Image preview: the popover keeps one size when you step the zoom ladder or
  switch to 1:1, cropping inside the frame the fit view already holds instead of
  resizing the room, and it keeps that fit when the window only loses height.

## [2.13.0] - 2026-11-14

### Changed in 2.13.0

- All notes: the filter bar opens on the Catalog field, like the Table screen
  and the Viewer's All notes scope, instead of All fields; every other field
  stays one pick away in the same menu.
- Note editor: Auto Populate waits up to 30 seconds for Chrome's debug endpoint
  after launch, up from 10, so a Chrome update or slow startup no longer aborts
  the scrape.
- Image preview: the wheel zooms at the pointer again with no modifier held, and
  the popover's **Close** wears the slideshow's close treatment — muted ink at
  rest, the same red pill on hover.
- Image preview: the popover is now fluid — `min(1400px, 96vw)` with a wrapping
  top bar — so it fits a 1024px window instead of scrolling sideways, and its
  five-button zoom cluster is one 36px scale control: a segmented
  **Fit**/**1:1** choice beside a minus/level/plus stepper. Zoom keeps its scale
  when a note's front and back are swapped and returns to Fit on another note,
  and the Close hint now says **Esc ×2** while zoomed; a visually hidden hint
  spells out that the first Escape returns a zoomed image to Fit.
- Image preview: the position pill now names its domain — **Image 3 / 7**
  instead of a bare **3 / 7** that reads like the slide's note counter — so the
  two counters no longer say different things with the same shape.
- Image preview: below 900px the panel keeps the scrim's 24px gutter on both
  sides, the neighbour arrows step down to 40px and the stage's gutter tightens
  to 12px; below 700px they leave the tracks and sit over the plate, so a narrow
  Tauri window keeps the scan at the panel's full width instead of a thumbnail
  between two arrows.
- Image preview: a **Front**/**Back** toggle now sits beside the note label, a
  visually hidden status announces the note, side and position on every change,
  and the empty state still covers a side with no image (with **Edit note**
  where the editor is available). A scan whose file is gone shows that same
  state with the file's name, and clicking the scrim now steps back to Fit
  before it closes.
- Note slideshow: the room reads as a catalogue page — a set header (an eyebrow,
  the collection, the active filter chip, and **3 of 240** over a thin progress
  rail), the two neighbours named in a pinned foot whose walk stops at the ends
  (**Start of set** / **End of set**), **Add before** in place of Add note, and
  **Copy fields** as a labelled pill whose success raises the **Note fields
  copied** toast instead of clearing the danger line. Empty values use the
  table's muted em dash, and a plate whose image file is gone shows an
  unavailable state with the file's name and cannot be opened. The room also
  keeps the scrim's 16px gutter and fits the window at any height: the wide
  two-column page shrinks the plates to fit, while the stacked narrow page
  scrolls as one card so the entry and plates stay together.
- Collections: creating, renaming, or editing a collection now puts one
  **Cancel**/**Save** pair beside the name field, replacing the check/cross
  icons there; editing keeps **Delete collection** in the panel rail.
- Sidebar: the hover-expanded and pinned rails hold one fixed 288px width, so a
  long collection or showcase name ellipsises inside its row instead of widening
  the overlay; the 0.18s width transition now animates in WebKit as well as
  Chromium.
- Note editor: the screen now leads with its Display title — **Add note** when
  creating, the note's denomination when editing — over a caption naming its
  Collection, instead of letting the old 0.72rem eyebrow carry the screen's
  name.
- Note editor: the four Note image slots are one named **Note images** group,
  and each card's dropzone is its single action (**Choose or drop Front full
  image**). Clear, delete, and undo wait behind a per-card actions menu named
  for its slot (**Delete Front full image**), while provenance and pending state
  read as plain Body text instead of coloured badges.
- Note editor: **Save** is the one primary action, with **Save & close** kept
  beside it as a secondary carrying its Ctrl+Shift+S badge. Position and **Add
  before** sit together in the heading, and **Delete note** moves to the foot of
  the panel instead of standing next to the save path.
- Note editor: Auto Populate is a visible **Scrape page** action, sized to the
  URL field, that carries its progress on the button, reports the source and
  number of fields it changed with a one-step undo, and marks each filled or
  replaced field as **Scraped**.

## [2.12.1] - 2026-11-09

### Changed in 2.12.1

- Note editor: the add/edit panel is a wider workspace — 1120px instead of 900px
  — so the toolbar's Save & close action clears the panel padding, and its
  fields stand 44px tall at 0.95rem so the two-column grid keeps its
  proportions.

## [2.12.0] - 2026-11-08

### Changed in 2.12.0

- Every editor select now uses the tag field's searchable combobox: the
  collection picker, the move-to-collection dialog, and the showcase filter
  share one `SelectField`. Floating option lists flip and clamp to the space
  available, and the tag field always shows its suggestions chevron.

### Fixed in 2.12.0

- Image preview: the warming thumbnail now paints its veil behind the incoming
  image, so the previous note can no longer peek around it, and a drop shadow
  hugs the bitmap instead of its letterboxed element box.

## [2.11.0] - 2026-11-07

### Added in 2.11.0

- Server: managed image URLs accept `?w=<pixels>` and answer a cached WebP
  preview generated from the full scan (EXIF-oriented, never upscaled, GIFs and
  narrow sources served verbatim). The Note slideshow asks for a 1600px preview
  while the image preview keeps the full scan.

### Changed in 2.11.0

- Note slideshow: a held arrow key moves at most once per 200ms and only the
  newest press in a window survives; the crisp plate is deferred until the walk
  settles (120ms after a single tap, 300ms after a continuous walk), so a fast
  walk no longer starts two large downloads per transient note. Note details are
  fetched 250ms after the last move, and note-to-note moves replace the URL
  entry instead of stacking history.
- Image preview: neighbour prefetches wait 250ms and run at low priority so they
  never compete with the plate being opened.
- Note slideshow and image preview: a small corner spinner reports progress
  while the crisp layer is still loading; the thumbnail stays visible
  underneath.
- Last-visited route: hash-only changes (every slideshow note) no longer rewrite
  localStorage or call the desktop preference bridge.
- Note slideshow and image preview: both screens now wear the Table screen's own
  theme — the grey app ground, white cards and image mats, ink type, the
  ordinary white outline buttons with the red hover, and the standard red focus
  ring — instead of the separate warm paper room, so the overlays read as part
  of the same app.

### Fixed in 2.11.0

- Note slideshow: fast switching no longer starts a preview download for every
  transient note. A burst of taps keeps the crisp layer deferred until the walk
  stops, so the screen cannot sit on an old picture while a queue of previews is
  generated; a single tap still settles in 120ms.

## [2.10.3] - 2026-11-07

### Added in 2.10.3

- Image preview: a visible zoom control (Fit, 100%, −, +) with the current level
  shown; wheel and double-click zoom now share the same ladder.
- Note slideshow: scraped details now show country, catalog, date, grade and
  comment, with the remaining fields behind a "Scraped details · N" disclosure
  and the source page reduced to one host link.

### Changed in 2.10.3

- Note slideshow: the note dominates the room — the image plates take the larger
  share and scale with the window height, so the metadata column and its notes
  and tags stay in view at 1440x900.

### Fixed in 2.10.3

- Image preview: zooming steps up from the fitted image size instead of jumping
  to 100% of the scan's natural pixels, and the first zoom centres the
  double-clicked point instead of landing top-left.
- Note slideshow: a note with no images shows one empty state with a next step
  instead of two Front/Back placeholders, an empty denomination reads as
  "Untitled note", and long denominations and scraped values wrap without moving
  the arrows.
- Note slideshow and image preview: slide plates paint their thumbnail first and
  lay the full scan over it once loaded, while the preview shows the next
  thumbnail immediately, warms and decodes the neighbouring frames, and reuses a
  warmed frame, so walking notes and paging no longer wait on multi-MB decodes.

## [2.10.2] - 2026-11-07

### Fixed in 2.10.2

- Image preview: holding an arrow key pages through the plates without blank
  frames, and paging stops as soon as the key is released (previously it kept
  going for a moment on Windows).
- Desktop (Windows): pressing Alt alone no longer takes keyboard focus away from
  the app.

## [2.10.1] - 2026-11-07

### Fixed in 2.10.1

- Image preview: cached images show before the first paint, so the thumbnail no
  longer flickers when the popover opens.
- Image preview and slideshow: the warm glow behind the plates fades out inside
  the image well instead of ending in hard edges, and the plate shadow is
  softened for the Light room.

## [2.10.0] - 2026-11-07

### Added in 2.10.0

- Slideshow and image preview: the next and previous plates preload in the
  background, and the popover holds the cached thumbnail while the full image
  decodes, so paging and enlarging no longer wait on a blank image well.

### Changed in 2.10.0

- Note slideshow and image preview: both screens now wear the Light room palette
  — a warm paper panel, ink type, white image mats, ordinary ochre tags and warm
  chrome — instead of the neutral ink lightbox.
- Server: image URLs carrying a version (`?v=<updated_at>`) are served with a
  one-year immutable cache, while unversioned requests keep revalidating every
  time.

### Fixed in 2.10.0

- Slideshow: the focused image plate draws a warm ochre ring instead of the
  room's red focus ring, which read as an error border on the white mat.

## [2.9.0] - 2026-11-06

### Added in 2.9.0

- Table screen: the filter field accepts ranges (`22-25`, `M1-M8`, `M1-8`) and
  commits them as one chip per value, exactly like a comma list; a range wider
  than 100 values is refused with a short note while the draft stays in the
  field.

### Changed in 2.9.0

- Table screen: pressing `⏎` in the filter field replaces that field's chips by
  default, so swapping Catalog `22` for `23` no longer leaves both.
  `Shift+Enter` or the field's own mode control latches Add without committing,
  and the choice is remembered across reloads.
- All notes screen: the list requests only the fields the table paints, so the
  scraped details and note text no longer travel with every row; opening a note
  still shows them from the full note. Sorting and filtering now paint the
  controls first and land the new rows in a deferred render, so a large library
  no longer stalls the screen.
- Showcase note picker: loads its notes with the same lean projection, so
  opening the picker no longer transfers every note's scraped details.

### Fixed in 2.9.0

- Connection: a server that stops after boot now reaches the shell's connection
  card on the next route change, notes load, or window focus instead of leaving
  the Table screen's "Couldn't load" panel as the only signal.

## [2.8.0] - 2026-11-02

### Added in 2.8.0

- Table screen: a `Columns` picker shows and hides fields, and the column set
  plus sort order are remembered per collection.
- Table screen: free-text search across the collection, carried into the
  slideshow link alongside the active filters.
- Table screen: active column filters collapse into removable chips with a count
  badge.
- Table screen: one row actions menu with icons (`o`) replaces the inline edit
  and delete controls, and a floating selection bar takes over bulk delete.
- Table screen: rename the collection in place and delete it from the header
  menu.
- Table screen: rows respond to the keyboard (`Space` selects, `b` opens the
  sidebar, `Escape` clears).

### Changed in 2.8.0

- Table screen: the filter field, filter chips, `Add note`, `Reset view` and
  `Columns` move into a rail inside the table card; the page head keeps only the
  title and collection menu.
- Table screen: identity columns stay pinned while the data columns pan, with
  hairline dividers and one header band.
- Table screen: rows are 45px, so the last visible note is no longer cropped.
- Table screen: rows keep a single tint across zebra, hover, selection and
  pinned cells; long values clip instead of wrapping.
- Table screen: tag chips in the table, filter rail and note editor share one
  shape and focus treatment.
- Table screen: scrolling and filtering no longer re-render the whole body; the
  row is the memo boundary and pan and drag state stays out of it.
- Desktop: a failed server connection shows a compact centred card that says the
  notes are unaffected.

### Fixed in 2.8.0

- Table screen: a failed notes request keeps the table's footprint and offers
  `Try again` instead of leaving a bare error line.
- Table screen: missing thumbnails and failed image loads fall back quietly
  instead of showing a broken glyph and spilling alt text.
- Table screen: loading, empty and filter-cleared states keep the card's shape
  and name what the reader is seeing.
- Table screen: drag reordering no longer starts a text selection, keeps the
  insertion rail painted through a save, and stays out of autoscroll while over
  the filter rail.
- Table screen: tag chip and sort-header focus rings stay inside their cells;
  the collection rename field no longer pushes the table down.

## [2.7.5] - 2026-10-28

### Fixed in 2.7.5

- PMG scrape: Obverse/Reverse images land on the matching slots again. 2.7.4
  mapped PMG labels straight onto the faces like PCGS/TQG, but PMG labels come
  out reversed, so scraped sides were inverted.

## [2.7.4] - 2026-10-28

### Fixed in 2.7.4

- Scrape front/back sides: PMG (Obverse/Reverse titles), PCGS (Obverse/Reverse
  embedded labels), and TQG (first/second site image) now land on the matching
  front/back slots instead of swapped.
- Note images with an EXIF orientation tag (seen on TQG scrapes) no longer save
  rotated 90°: uploads, scrape downloads, and generated thumbnails are decoded
  orientation-aware before the WebP transcode strips the tag.

## [2.7.3] - 2026-10-26

### Fixed in 2.7.3

- PMG scrape: descriptions with a trailing printer qualifier (e.g.
  `... 5000 Lei 1940 - Printer: BWC`) now fill in the denomination and issue
  date instead of leaving them blank.

## [2.7.2] - 2026-10-24

### Fixed in 2.7.2

- Table screen: switching collections resets the table to its first fields and
  first rows instead of keeping the previous collection's scroll position. The
  row keyboard cursor is cleared as well.

## [2.7.1] - 2026-10-23

### Fixed in 2.7.1

- Table screen: drag-and-drop reorder works in the desktop app again. Tauri's
  webview-level file-drop handler intercepted drags before the page saw them
  (stuck insertion line, drop disallowed); the shell now disables it. The import
  screen's archive dropzone benefits from the same fix.
- Note editor: PMG scrape fills the denomination when a catalog reference sits
  between the denomination and the date. Descriptions like "Romania / Russian
  Occupation WWII, 500 Lei SB445 1944" left the denomination empty because the
  trailing-amount match only allows pure-alpha words; the catalog token is now
  stripped before extraction.

### Removed in 2.7.1

- `migrate-images` one-time tool: the archive migrations are complete and new
  images land as WebP on ingest. The reusable transcode/store helpers and their
  tests stay in `images.rs`.

## [2.7.0] - 2026-10-18

### Added in 2.7.0

- WebP image pipeline (44% smaller archives): new note images from uploads and
  scrape downloads are stored as WebP (fulls at quality 80, thumbnails at 75)
  instead of verbatim JPEG/PNG. GIFs and undecodable files are kept as-is, and
  existing JPEG rows display unchanged alongside the new WebP files.
- `migrate-images --archive <out.zip>`: packs the migrated copy straight into an
  importable archive using the same zip builder as the export route.
- `migrate-images` now transcodes with a worker pool (one thread per CPU core
  minus one) with stderr progress lines (`[done/total %]`, MB before/after,
  elapsed, ETA), and reruns replace the previous output database instead of
  failing on it.

## [2.6.2] - 2026-10-18

### Fixed in 2.6.2

- Note editor: PMG scrape fills the denomination and date for descriptions with
  a trailing sheet qualifier. Descriptions like "Romania, Banca Nationala,
  10,000 Lei 2000 - Sheet of 4" left both fields empty because the date and
  denomination matches are end-anchored; the sheet qualifier (also `Uncut` and
  bare variants) is now stripped before extraction.

## [2.6.1] - 2026-10-18

### Fixed in 2.6.1

- Table screen: deleting a note (from its row or the note editor) recalculates
  the ID column immediately instead of leaving gaps. Moving a note to another
  collection recalculates it the same way.

## [2.6.0] - 2026-10-18

### Added in 2.6.0

- Server: a `migrate-images` one-time tool that copies a data directory to a new
  location with note images re-encoded (JPEG or WebP, GIFs copied verbatim) and
  rewrites the copied database's image paths to match. Supports
  `--format jpeg|webp`, `--quality`, `--thumbnail-quality`, `--never-grow`,
  `--dry-run`, and `--report`.

### Changed in 2.6.0

- Table screen: the Catalog # column moves to first after the thumbnails.

## [2.5.0] - 2026-10-14

### Added in 2.5.0

- Note editor: pasting a web image from the clipboard re-encodes the decoded PNG
  back to JPEG (quality 0.92, white-flattened, kept only when smaller), so a 1.7
  MB photo no longer lands as an ~8 MB PNG. Explicit file uploads, drag-drop,
  and scraped downloads are untouched.

### Changed in 2.5.0

- Desktop and web: the last-visited restore collapses to the first-level screen
  — a collection reopens on its table, a showcase on its root view.
  Slideshow/preview hashes, `?node=` drills, edit canvases, and the standalone
  note editor fall back to the default destination instead of restoring a
  transient screen.
- Build: the web bundle splits `node_modules` into `react-vendor`, `router`, and
  `vendor` chunks, so no single chunk exceeds the 500 kB warning limit. No
  runtime change.

## [2.4.3] - 2026-10-14

### Fixed in 2.4.3

- Desktop (Tauri): opening the scrape browser or reusing its tab no longer
  flashes a command-prompt window. The Chrome focus helper now spawns PowerShell
  with `CREATE_NO_WINDOW`, and the Chrome launch adds it alongside
  `DETACHED_PROCESS`.

## [2.4.2] - 2026-10-14

### Added in 2.4.2

- Desktop and web: the app reopens on the last visited page across restarts. The
  route is remembered on every navigation and restored on boot; the desktop
  build persists it file-backed and loads it as the window's initial URL (each
  launch is a fresh `localStorage` origin behind the embedded server's random
  port), while web builds keep it in `localStorage`. Root, unknown, and
  `new`-draft addresses fall back to the default destination.

### Fixed in 2.4.2

- Note editor: pasting front and back photos when adding a note no longer fails
  with `Failed to fetch` (Vite `ECONNABORTED`). The note routes get their own
  large body cap covering four 15 MB images, instead of the 10 MiB cap shared by
  the other routes.

## [2.4.1] - 2026-10-12

### Changed in 2.4.1

- Empty-library state: the no-collections prompt uses the shared dashed
  empty-state box (artwork, title, description), so the collections home, the
  note editor, and the table empty cell read as one pattern. "Create a
  collection" is now the primary action, and the empty panels gain eyebrow and
  helper copy.

### Fixed in 2.4.1

- Desktop (Tauri): the installer no longer embeds the `data` directory as a
  bundled resource.

## [2.4.0] - 2026-10-12

### Added in 2.4.0

- Desktop: a Tauri-packaged edition of the Editor with an embedded server,
  window-state restore, file-backed preferences, a Chrome launcher for
  autopopulate, and NSIS (Windows) / AppImage (Linux) installers.
- Server: a Rust backend for the Editor (collections, notes, tags, images,
  showcases, scraping, archive import/export) alongside the Node server.
- Desktop: the menu bar auto-hides on Windows/Linux; a solitary `Alt` press
  toggles it back.
- Sidebar: the app version is pinned at the bottom.
- Note editor: `Alt`+`Left`/`Right` moves to the previous/next note, including
  while typing in a field. The counter tooltips and the shortcuts help list the
  new keys. In the desktop app `Alt`+arrows no longer move through page history.

### Changed in 2.4.0

- Note editor: browser autocomplete is off on all note fields, so previously
  typed values are no longer suggested.
- Note editor: plain arrows and `h`/`l` no longer change notes; note navigation
  is `Alt`+arrows only.

### Fixed in 2.4.0

- Note editor: typing capitals such as "10 Lei" no longer opens the
  discard-changes prompt.
- Archive import streams to disk with per-route body caps.

## [2.3.2] - 2026-10-11

### Changed in 2.3.2

- Note editor: the Pictures help text about shared image slots is gone.

### Fixed in 2.3.2

- Note editor: PMG scrape keeps thousands separators in denominations.
  Descriptions like "Romania, Banca Nationala, 500,000 Lei 2000-04" imported as
  "000 Lei" because parsing kept only the text after the last comma; it now
  matches the trailing amount on the full description.

## [2.3.1] - 2026-10-11

### Fixed in 2.3.1

- Table screen: Add note opens a blank form again instead of the first note in
  the collection for edit. The overlay's explicit "create" signal fell through
  to the collection id in the URL, which the note editor mistook for a note id.

## [2.3.0] - 2026-10-11

### Added in 2.3.0

- Showcase view mode: note cards open a showcase-wide image preview. Click,
  `Enter`, or `Space` on a note opens the shared image popover at the visible
  face (flipped cards open at the back); grouping cards still drill into the
  grouping. The slideshow flattens every imaged note in display order across all
  levels, with the same zoom, pan, keyboard, and counter behavior as the table
  image popover. Closing returns to the level containing the current image, and
  the drill address tracks the shown image while paging so it never names a
  level the image is not on. Notes without images have no preview.

### Fixed in 2.3.0

- Showcase image preview: the popover content owns the on-dark text colour
  itself, so the arrows, counter, and note label no longer inherit the host's
  dark text and fade into the dark background.
- Showcase keyboard: arrow keys from a note/grouping reorder handle move
  relative to the owning card instead of jumping to the first category header.

## [2.2.2] - 2026-10-11

### Fixed in 2.2.2

- Showcase edit mode: a selected grouping, note, or Set-as-cover action now
  reads as one accent-soft cell. The inner card no longer paints its own wash
  over the outer reorder cell, so the grouping's three-tone selection and the
  note's double border are gone; the grouping keeps only its accent spine.

## [2.2.1] - 2026-10-11

### Fixed in 2.2.1

- Showcase photo size: the chosen size (Small/Medium/Large) no longer resets to
  Small every time the desktop app starts. The embedded desktop server listens
  on a random port, so each launch was a fresh `localStorage` origin; the
  preference is now stored in a file-backed desktop preference and restored on
  launch.

## [2.2.0] - 2026-10-11

### Added in 2.2.0

- Showcase note cards: an info tooltip showing the note's description and tags,
  with labeled sections. Hover the info icon after the caption, or press `i` on
  a focused card; notes without either show no icon. The `i` shortcut is
  documented in the shortcuts help.
- Showcase edit keyboard: `e` with no card focused enters edit mode on the same
  level. Entering edit mode focuses the showcase name, `Down` moves from the
  name into the cards, arrow keys work inside the photo-size control, and
  category headers and add tiles join the arrow-key sequence. `Esc` at the root
  level exits edit mode.
- Showcase edit mode: leaving with unsaved changes (Cancel button or `Escape`)
  asks for confirmation before discarding the draft.

### Changed in 2.2.0

- Showcase note cards: the back image no longer appears on hover or focus
  preview. Cards with a distinct back show a flip control in the image's
  bottom-right corner — click it, or press `Shift`/`Ctrl` + `Left`/`Right` on
  the focused card. Moving the pointer out or blurring the card returns to the
  front, while card-body taps keep the back showing. Edit mode never flips.
- Showcase note labels show the catalog number after the denomination, including
  the note picker ("Pick catalog number").
- Showcase category titles are centered, with a hairline dividing the header
  from the grid below.
- Showcase groupings hide the rename icon at small photo size.

### Fixed in 2.2.0

- Showcase edit header: the category move/remove icons no longer crowd the panel
  border, and the selected category name ring has breathing room around the
  text.
- Showcase grouping cover hint no longer sits flush against the note grid.
- Showcase trees now attach note tags server-side (they were always empty), so
  the note info tooltip has tags to show.

## [2.1.0] - 2026-10-11

### Added in 2.1.0

- Collections: a reachable edit mode from the table header. An Edit action next
  to Add note (or the `e` shortcut) opens a single-container edit view where the
  title is a focused text field with icon and action Save/Cancel plus Delete
  collection, while the notes table stays visible. Entering edit mode focuses
  the title for immediate retyping; Escape leaves edit mode like Cancel.
  New-collection drafts show Cancel/Save instead of a disabled Add note.

### Removed in 2.1.0

- Collections: the inline title rename (pencil icon) in the table header is gone
  in favor of the edit mode; the `e` shortcut now enters edit mode instead of
  starting an inline rename.

## [2.0.4] - 2026-10-10

### Fixed in 2.0.4

- Import: the import-mode radios on the Import screen no longer render with
  text-field sizing overlapping their labels; the glyph reset now covers radios
  as well as checkboxes.

## [2.0.3] - 2026-10-10

### Added in 2.0.3

- Import modes: archive import offers Replace (default) and Merge. Replace swaps
  the whole workspace for the archive contents, so collection, note, and
  showcase ids restart from 1; Merge keeps collections and showcases missing
  from the archive untouched while replacing same-named ones.

### Fixed in 2.0.3

- Import: re-importing an archive no longer guts same-named showcases. Showcases
  are replaced by name (mirroring collections) so their notes resolve against
  the freshly imported notes instead of pointing at deleted ones.

## [2.0.2] - 2026-10-10

### Fixed in 2.0.2

- Import: archive import in the packaged desktop app no longer fails with
  `NotFoundError: Not Found` on the post-import navigation to the collections
  screen. The server's SPA fallback passed the absolute entry path to
  `sendFile`, which treats the `.build` directory in the packaged web build path
  as a dotfile and 404s; the entry is now served with dotfiles allowed.
  `sendFile` failures and unknown `/api` routes answer JSON errors instead of
  HTML error pages.

## [2.0.1] - 2026-10-10

### Fixed in 2.0.1

- Export: notes whose `collection_id` is missing or points at a deleted
  collection no longer abort the download with
  `NOT NULL constraint failed: banknotes.collection_id`. They are excluded from
  the archive (with their tags, links, and showcase references) while the live
  data stays untouched.

## [2.0.0] - 2026-10-10

### Added in 2.0.0

- Showcases: a presentation hub in the sidebar for building named presentation
  trees from notes across collections. Create, rename, delete, and reorder
  showcases — drag the sidebar items, or use each group's Reorder toggle with
  grip handles and keyboard-accessible Move up/down buttons. Creation stays a
  draft until Save; Cancel or leaving discards it.
- Showcase view and edit screens with drill-down routes synced to the URL and
  kept across view/edit modes: place Categories from the shared label pool (a
  combobox with suggestions) onto the canvas, nest Groupings inside them, and
  add notes through the note picker. Edits stage as a draft — Save persists,
  Cancel discards.
- Showcase note picker: per-row thumbnails with a full-size hover preview,
  virtualized scrolling for large collections, a result/selection count,
  accumulate and deselect-all behaviour, `/` focusing its filter, and
  Escape/backdrop dismissal.
- Showcase cards: catalog-family grouping on a shared note card, front/back
  cross-fade in view mode, drag-to-reorder with a single drop indicator per gap,
  arrow-key category reorder, inline Grouping and Category rename, and a
  three-way photo size control in the header with a persisted preference.
- Grouping cover image: set a note image as the cover explicitly, or fall back
  to the first note beneath the Grouping; exposed through the API.
- Showcase keyboard support: arrows/`hjkl` move card focus, `Enter`/`Space` open
  the focused card, `Home`/`End` and page-sized jumps, single-key edit actions
  on the focused card, and `?` shortcut help — all guarded against fields,
  dialogs, chords, and sidebar focus.
- Showcase empty states use the dashed-box pattern, and empty Categories and
  Groupings stay hidden in view mode.
- Import screen: showcases are listed alongside collections — selecting one
  auto-selects the collections it needs, and export is blocked (in the UI and
  with a `400` from the server) while a needed collection stays unselected.
  Archives carry the showcase tables through export and import, and a filtered
  export reports the showcases it omitted.
- Collections screen over a reusable records table: per-collection note counts,
  inline title rename with the `e` shortcut, Save/Cancel/Delete, deferred
  creation (no request until Save), and automatic naming.
- Sidebar: full keyboard navigation with a visible cursor, per-item icons,
  per-group (Catalog and Showcases) reorder toggles, and an expanded rail that
  fits its content instead of truncating long names.
- Image popover: the counter is editable — click it, type a position, and press
  `Enter` to jump.
- Startup and connection states: the shell loads without a blocking health probe
  and shows connecting, connection-error, and no-collections states instead of
  redirecting; the health check is database-aware.
- Autopopulate: the Editor launches Chrome and opens the grading tab
  automatically, including when no matching tab exists; the redundant Open
  Chrome button is gone.

### Changed in 2.0.0

- Routes moved under `/catalog` with legacy redirects.
- The sidebar lists every collection in the Catalog group; the global Banknotes
  table route and sidebar item are gone, and the home and standalone Note editor
  resolve to the owning or first collection.
- Collection views embed the banknotes table directly: the view header keeps
  Edit only, the table owns the title, and Edit lives in the table header.
- Note creation always names its collection explicitly; unscoped fallbacks
  resolve to the first collection in sidebar order. Archives carrying the old
  default-collection flag still import (the flag is ignored), and exports no
  longer emit the column.
- Note slideshow: it now renders as a scrim with the panel inside, so the
  sidebar stays visible and hoverable behind it.
- The Editor requires a 1200px minimum width: the narrow-screen responsive mode
  is gone, fixed overlays render at 1200px, and body horizontal scroll locks
  while a full-screen overlay is open.
- The Import screen no longer offers CSV import; the archive card fills the
  screen width with a single merged description.

### Removed in 2.0.0

- Table screen: the bulk "Scrape selected" action, the "Select next unscraped"
  control and its count selector, and the "Scraped" column, along with the
  scrape polling and status badges behind them.
- Server: `GET /api/scrape/status` and `POST /api/scrape/start`, plus the
  `updateScrapeResult` DB helper and the scraper `downloadImages()` methods they
  used. Autopopulate via `POST /api/scrape/preview` is unchanged.
- Exported archives no longer contain the `scrape_status` and `scrape_error`
  columns. Import accepts archives with or without them, and the editor keeps
  the columns in its own database for compatibility.
- Collections: the default-collection concept — the `is_default` column (dropped
  via migration), `PUT /api/collections/:id/default`, the edit-screen checkbox,
  and the table star.
- Navigation: the Active collection select and its global state, plus the
  `/import` and note-editor legacy redirects.
- Server: the `parent_id`/`ids` alias keys on `PUT /api/nodes/order`; only the
  canonical `parent_node_id`/`node_ids` contract remains.

### Fixed in 2.0.0

- Showcase note cards: clicking a card no longer leaves the back image stuck on.

## [1.18.0] - 2026-10-01

### Added in 1.18.0

- Note editor: `Ctrl`/`Cmd`+`S` saves and stays, `Ctrl`/`Cmd`+`Shift`+`S` saves
  and closes, `Ctrl`/`Cmd`+`D` deletes the note being edited, and
  `Ctrl`/`Cmd`+`A` adds a note before it. The action row now has explicit "Add
  before" and "Delete" actions, and every action shows its shortcut in a
  tooltip.
- Table screen: the `a` shortcut adds a note when no row is focused (appending
  at the end) and inserts before the row when focus sits inside one of its
  controls. The `?` shortcuts help lists the new editor keys.

### Changed in 1.18.0

- Note editor: the save actions are named for what they do — "Save"/"Add" saves
  and stays, while "Save & close"/"Add & close" saves and returns — and "Save &
  close" is the primary action. The toolbar's add action is "Add note".
- Note editor: shortcuts are paused while the discard confirmation or a scrape
  conflict is open, and `Ctrl`/`Cmd`+`A` inside a field still selects the
  field's text.
- Note slideshow: the "Add note" button's tooltip now says the new note lands
  before the one on screen.

### Fixed in 1.18.0

- Note slideshow: deleting the note being edited now moves to the neighbouring
  note — or back to the Table screen when it was the only note — instead of
  dropping the editor to the Table screen.

## [1.17.0] - 2026-10-01

### Added in 1.17.0

- Add a Note from the Note slideshow: a top-bar "Add note" action and the `a`
  key start a new Note that lands immediately before the Note on screen, with
  the slideshow kept rendered behind the Note editor overlay; `e` opens the Note
  on screen. The Note editor's counter now also shows a distinct create-mode
  `? / N` (the number of notes in view) instead of a number.
- The counter's first number is editable in both the Note editor and the Note
  slideshow: click it, type a position, and press `Enter` to jump (`Escape`
  reverts, out-of-range values clamp). The counter counts the list the editor
  was opened from, so its position matches the slideshow when opened over it.
- The Note editor gains two save actions: "Save changes"/"Add banknote" saves
  and stays (a create switches to editing the Note just made), while "Save &
  close"/"Add & close" saves and returns to where you came from.
- `Home` and `End` jump the Note slideshow and the Image popover to the first
  and last item.
- `h`/`j`/`k`/`l` now alias the arrow keys across the Table screen, Note
  slideshow, Note editor, and Image popover, and `Ctrl`/`Cmd`/`Shift` are
  interchangeable for the arrow intents.

### Changed in 1.17.0

- Leaving the Note editor — arrows, `←`/`→`/`h`/`l`, typed jumps, the Close
  button, or `Escape` — now asks "Discard changes?" (or "Discard new note?")
  only when the form actually differs from what was loaded. "Keep editing" is
  the safe default and saving never prompts.
- Every destructive confirmation — deleting a Note or a selection, deleting a
  collection, deleting all app data, and importing an archive — now uses the
  app's own dialog instead of the browser's. `Escape` abandons the action, and
  the destructive choice is never the default.
- The Note editor is a true modal: the Table screen and Note slideshow behind it
  are inert, so `Tab` cannot reach behind the overlay.
- The Note slideshow keeps its filter/sort context when a save returns to it,
  matching save-and-stay, so a refresh or bookmark rebuilds the same list.
- The `?` shortcuts help describes the new keys.

### Fixed in 1.17.0

- Editor desktop: the packaged app no longer crashes on startup with
  `ERR_DLOPEN_FAILED` (a stale native-module stamp let a Node build of
  `better-sqlite3` ship in the Electron bundle); a failed startup now shows an
  error dialog instead of quitting silently.
- Table screen: creating, editing, or deleting a Note now places the keyboard
  cursor on the affected row (or the next one when the last row is deleted), so
  `j`/`k`, `e`, and `d` keep working without clicking a row again.

## [1.16.1] - 2026-09-29

### Changed in 1.16.1

- Table screen: a column filter carrying a value is now marked by its accent
  border alone. The fill stays the same as an empty filter, so the field no
  longer changes colour as you type a value into it.
- Table screen: the tags filter's "Clear all" now hovers to the accent tone
  instead of near-black text, keeping it in the warm palette.

## [1.16.0] - 2026-09-26

### Added in 1.16.0

- Table screen: odd rows carry a faint zebra tint so long rows stay trackable,
  re-striping by visual position when filtering or sorting.
- Table screen: the sorted column header stands out in accent, and a column
  filter carrying a value shows the accent border with a soft tint.

### Changed in 1.16.0

- Table screen: sort buttons span the full header-cell width with an accent-soft
  hover tint, and the label-row headers use heavy wide-tracked capitals.

## [1.15.1] - 2026-09-26

### Changed in 1.15.1

- Note slideshow: the image preview now opens with `Enter` or `Space` (`↓` no
  longer opens it), and `↑`/`↓` scroll the slideshow content when it overflows.

## [1.15.0] - 2026-09-27

### Fixed in 1.15.0

- Table screen: the keyboard cursor is now a persistent active-row highlight.
  Closing the slideshow marks the returned row with both the Close button and
  `Esc`, scrolling the cursor row out of view and back keeps its highlight and
  focus, and committing a drag-and-drop reorder lands the cursor on the moved
  row.
- Table screen: pressing the mouse on a row no longer paints the highlight or
  moves the keyboard cursor — selection now happens on drop, arrow-key moves,
  and slideshow return. Dragging the table to pan its columns no longer steals
  the active row either; the pan stays focus-neutral while ordinary clicks keep
  working.

## [1.14.2] - 2026-09-26

### Changed in 1.14.2

- The `?` keyboard shortcuts help now packs its sections tighter: the tall Table
  group keeps the left column while Slideshow, Image preview, and Everywhere
  stack in the right column, removing the empty gap under Slideshow.

## [1.14.1] - 2026-09-25

### Fixed in 1.14.1

- Table screen: dragging a row to reorder it no longer makes the rows jump when
  the pointer is held in the gap between two rows. The drop placeholder stays
  put, and releasing in the gap still commits the move.

## [1.14.0] - 2026-09-24

### Fixed in 1.14.0

- Table screen: a focused row's outline now stays visible while `Tab` moves
  focus onto the controls inside it — the drag handle, selection checkbox,
  denomination, tags, and action buttons. Pressing `Enter`/`Space` on one of
  those controls now activates that control instead of bubbling up and opening
  the note.

## [1.13.0] - 2026-09-24

### Changed in 1.13.0

- The Table screen no longer shows the horizontal scrollbar on a narrow window;
  the right-hand vertical bar is unchanged. Off-screen columns are now reached
  by dragging the table with the mouse — the cursor becomes a closed hand while
  dragging — and with `←`/`→` to pan one step or `Ctrl`/`Cmd` + `←`/`→` to jump
  to the first or last column. The `?` shortcuts help describes the new keys.

## [1.12.0] - 2026-09-24

### Added in 1.12.0

- The Table screen now remembers the last filter field you were in. `/` returns
  to that field instead of always focusing the first one, and `↑` (or `k`) from
  the first row hands focus back up to it, selecting the field's value so you
  can replace it. When nothing is remembered yet, or the remembered column has
  since been hidden, it falls back to the first filter field; the `?` shortcuts
  help describes both keys.

## [1.11.0] - 2026-09-24

### Added in 1.11.0

- Pressing `↓` in any Table screen filter field now jumps straight to the first
  row of the filtered view; in the tags filter this applies when the suggestion
  dropdown is closed or empty, while an open dropdown keeps navigating its
  suggestions.
- `Esc` now walks a full cascade on the Table screen: filter field → first row →
  deselect to the focus anchor → clear the filters when any are set. The `?`
  shortcuts help describes both additions.

## [1.10.0] - 2026-09-20

### Added in 1.10.0

- The Note slideshow URL now carries its Table screen context (collection, `f_*`
  filter values, sort key and direction), so refresh, bookmark, or new-tab open
  rebuilds the same note list instead of falling back to unfiltered collection
  order; closing the slideshow returns to the same filtered view.
- The Import screen now reports CSV and archive upload progress (percent label
  plus progress bar) and shows a blocking progress overlay with a spinner for
  CSV import, archive import, and archive export; `Esc` no longer leaves the
  screen mid-transfer and operation status polls faster while transferring.

### Changed in 1.10.0

- Removed the server-side slideshow sessions (`/api/slideshow` and the
  `slideshow_sessions` table, dropped on startup); slideshow context is encoded
  in the URL.
- Exported archives are now cleaned before zipping: image records are sanitized,
  collection/note/tag IDs are renumbered from 1 with note image paths rewritten
  to match, only referenced images are copied, sequences are reset, and the
  snapshot is foreign-key checked and vacuumed.

### Fixed in 1.10.0

- Legacy databases whose notes table was created via `ALTER TABLE` now gain the
  missing `banknotes → collections` cascade foreign key through a migration that
  preserves existing rows.
- Re-importing an archive over a same-named collection no longer leaves orphaned
  notes, tags, or tag links behind, and the replaced collection's staged images
  are removed.

## [1.9.0] - 2026-09-17

### Added in 1.9.0

- The desktop app now remembers its window state between launches: size,
  position, maximized, and fullscreen are restored on start (kept in
  `window-state.json` under the app's user data directory).

## [1.8.0] - 2026-09-17

### Changed in 1.8.0

- The Table screen's `PgDn`/`PgUp` keys now scroll one page (viewport minus the
  sticky header) and focus the first row in the new view in both directions,
  clamping to the first/last row; the `?` shortcuts help describes this.
- The Table screen's focused-row ring is now 1px painted with an inset shadow
  instead of 2px borders, so focusing a row never shifts its text; the sticky
  header no longer paints a strip underneath itself, so the first row's top ring
  stays visible.

### Fixed in 1.8.0

- Fixed `PgDn` appearing not to scroll the Table screen: the old
  scroll-then-scan approach read stale rows before the virtualized list
  re-rendered and scrolled right back to where it started.

## [1.7.0] - 2026-09-12

### Added in 1.7.0

- Added one shared tags field for the Table screen filter and the Note editor:
  chips with an inline input, a suggestion list anchored under the field,
  arrow-key navigation with `Enter` to pick, comma to commit, `Backspace` on
  empty input to remove the last tag, and duplicate/limit hints instead of
  silent ignores.
- Added a separate suggestion list under the Tags field in the Note editor;
  picking a suggestion adds it through the same path as typing.
- The Table screen now stays responsive while filters change: inputs, chips, and
  counts update instantly and the rows follow a beat later.

### Changed in 1.7.0

- The tags filter field now looks like the other filter fields: `--surface`
  background with the accent focus ring instead of hardcoded white with no focus
  treatment.
- `Tab` in the tags field moves focus to the next element instead of committing
  the typed text.
- The Clear all control in the tags field is pill-shaped, so its focus ring
  matches the chips beside it.
- Row thumbnails now lazy-load with async decoding and the hover preview loads
  on demand, halving the image requests on filter changes.
- Non-ID sorts reuse one cached collator and selection checks use `Set` lookups,
  keeping filter and sort commits fast as collections grow.
- The Import screen hides the "Collections to export" section when the database
  has no collections.

### Fixed in 1.7.0

- Fixed the tags suggestion list rendering underneath the edit overlay where it
  could not be seen; it now paints above the overlay while staying below the
  modal dialogs.

## [1.6.3] - 2026-09-11

### Changed in 1.6.3

- Simplified the Note editor's tags field by removing the native suggestion
  dropdown; tags are now added from the suggestion cloud via `Enter` or Add.

## [1.6.2] - 2026-09-10

### Changed in 1.6.2

- Removed the focus highlight border on the Table screen's tags filter field;
  other filter fields keep their highlight.
- The tags filter suggestions now match anywhere in the tag name instead of
  prefix-only, with tags starting with the typed text ranked above tags
  containing it elsewhere (e.g. typing `digits` suggests `2 digits` and
  `3 digits`).

## [1.6.1] - 2026-09-07

### Fixed in 1.6.1

- Fixed the Table screen's sort headers wrapping the sort arrow underneath the
  column label in narrow columns (most visible on the ID header in the desktop
  app): the label and arrow now stay on one line and the column widens to fit
  them instead.

## [1.6.0] - 2026-09-07

### Added in 1.6.0

- Changing a Table screen filter or sort order now resets keyboard row focus, so
  the next `↓` starts at the first row of the new order instead of continuing
  from the previously focused row's position.

### Changed in 1.6.0

- Reworked the Editor web theme into a warm professional palette: flat warm
  surfaces, a single honey-bronze accent, system sans throughout, unified
  buttons, inputs, tags, and badges, and a CSS token system (`--bg`,
  `--surface`, `--accent`, `--scroll-*`, `--on-dark-*`) so future palette tweaks
  are one-line changes.
- Brought the Note slideshow and Image popover into the same warm theme: warm
  espresso surfaces, honey accent hovers and links, unified corner radii, and
  flat border-highlight hovers on image buttons instead of the lift effect.
- Import/Export collection checkboxes are now smaller (13px) to match the label
  text; Table screen and Note editor checkboxes stay larger for touch use.
- Removed the arrow-key shortcut hints from the slideshow and Image popover
  navigation buttons.

### Fixed in 1.6.0

- Fixed the Table screen's horizontal scrollbar showing the old bronze on hover:
  the vertical and horizontal bars now share the `--scroll-*` tokens so both
  stay in sync.

## [1.5.1] - 2026-09-07

### Fixed in 1.5.1

- Restored the Table screen's adaptive columns after the scrollbar change:
  columns again shrink and stretch with the window width instead of staying
  fixed-width, and the bottom scrollbar only appears once the table reaches its
  minimum width.
- Fixed the Table screen's bottom scrollbar flickering on and off while resizing
  the window near the point where it hides.

## [1.5.0] - 2026-09-07

### Added in 1.5.0

- Added a visible vertical scrollbar to the Table screen that runs alongside the
  rows only, below the sticky header. It can be dragged, paged by clicking the
  track, and operated from the keyboard, and it stays in sync with the
  virtualized rows.
- Added `PgUp`/`PgDn` keyboard scrolling for the Table screen: they move by one
  page and focus the top visible row, so a following `↑`/`↓` continues from
  what's on screen. Both keys are listed in the `?` shortcuts help.
- Added `Home`/`End` keyboard navigation for the Table screen: they focus the
  first and last rows respectively, from anywhere on the screen except while
  typing in a filter field. Both keys are listed in the `?` shortcuts help.

### Changed in 1.5.0

- Table rows now stop before the scrollbar instead of sliding underneath it: the
  header carries a gutter column over the bar while body content ends at the
  last content cell, and the row hover tint and focus ring are painted on the
  cells so the focused row's rectangle stays fully visible.
- The table scrollbar is now opaque (same hues as before), always shows its
  track, and sits flush against the shell border.

### Fixed in 1.5.0

- Fixed keyboard focus landing on rows hidden underneath the sticky header:
  moving focus with `↑`/`↓`, `Home`/`End`, or paging now scrolls the focused row
  fully into view below the header.
- Fixed `PgUp`/`PgDn` on the scrollbar thumb paging twice (once from the thumb,
  once from the table's global handler).
- Replaced the browser's default full-row focus outline with the cell-painted
  focus ring so no extra rectangle spans the scrollbar gutter.

## [1.4.1] - 2026-08-29

### Fixed in 1.4.1

- Zoom view in the Image popover now fills the responsive space available
  between its controls instead of inheriting the fitted Note image's dimensions.
  The point clicked or scrolled over remains visible when entering Zoom view,
  and resizing the window keeps the pannable area in sync.

## [1.4.0] - 2026-08-21

### Added in 1.4.0

- Added a native desktop right-click menu for Note editor text fields in the
  Electron app, with Cut, Copy, Paste, and Select All actions.

## [1.3.0] - 2026-08-21

### Added in 1.3.0

- Added Zoom view to the Note slideshow's Image popover in the Editor app:
  double-click or press `+` to enter natural-size viewing, use further `+`/`-`
  steps or the mouse wheel to zoom up to 400%, drag or use `Shift` + arrow keys
  to pan, and press `Esc` once to return to fit view before closing.

## [1.2.0] - 2026-08-01

### Added in 1.2.0

- Added a chip-based, autocompleting tags filter: type to see matching tag
  suggestions, pick one with the mouse or `↑`/`↓` + `Enter`, remove the last
  chip with `Backspace`, and clear every selected tag at once with the new
  "Clear all" button. The filter row grows to fit the chips instead of clipping
  them.
- Clicking a tag on a note row now adds it to the current tag filter instead of
  replacing it, so you can click several tags in a row to narrow down results;
  Shift+click still replaces the filter with just that tag.
- Tags are now shown as a single-line, fixed-width list per row with a "+N"
  indicator when they don't all fit. Hovering or focusing "+N" opens a popover
  listing the rest, which stays on screen (flipping above the row when there
  isn't room below) and lets you click a tag to filter by it.
- Added row-level keyboard shortcuts for the focused table row: `e` opens it for
  editing, `d` deletes it, `c` copies its details, and `a` inserts a new note
  before it. They only fire while a row genuinely has keyboard focus, not just
  the last one you had focused.
- Added an invisible focus target just above the table: pressing `Esc` from a
  focused row, a filter field, or the header's "select all" checkbox now lands
  there, and pressing `↓` from that point enters the table at the first row
  (previously `Tab` order and `Esc` behavior were less predictable here).
- Pressing `Enter` while typing a tag on the note edit form now adds the
  highlighted suggestion directly, instead of requiring a click on "Add".

### Changed in 1.2.0

- Tag filtering (both the tags column filter and clicking a tag chip) now
  matches by prefix instead of requiring an exact match, e.g. "trav" matches
  "travel".
- Removed the hover tooltip that showed the `/` shortcut hint on the
  denomination column filter; it was distracting.
- Filter input text is now centered instead of left-aligned.

### Fixed in 1.2.0

- Filtering the "Scraped" column now matches the status actually shown on screen
  (e.g. "running"/"queued" while a scrape job is active) instead of only the
  note's underlying stored status.
- Pressing `Esc` in the tags filter no longer requires a second press to leave
  the filters and return to the table when no suggestions are showing.

## [1.1.1] - 2026-07-31

### Added in 1.1.1

- Added macOS support for launching the scrape browser (Chrome), which was
  previously limited to Windows. The desktop app now looks for Google Chrome
  under `/Applications` and `~/Applications`, in addition to honoring the
  `NOTE_HARBOR_CHROME_PATH` override.

## [1.1.0] - 2026-07-31

### Added in 1.1.0

- Added keyboard navigation across the notes table and slideshow: `/` focuses
  the first filter field, `↑`/`↓` (or `j`/`k`) move focus between rows, and
  `Enter`/`↓` opens the image preview from the slideshow. `Esc` steps back up
  one level at a time (filter → table, preview → slideshow, slideshow → table),
  restoring focus to the row you came from.
- Added a `?` keyboard-shortcuts help overlay, plus a "Shortcuts" button in the
  table toolbar and instant hover/focus tooltips on the relevant buttons, so the
  new shortcuts are discoverable without memorizing them.
- Added an option to move notes to a different collection from the note edit
  form.

## [1.0.1] - 2026-07-31

### Fixed in 1.0.1

- Fixed the notes table header rendering: the divider between the column-title
  row and the filter-input row was semi-transparent, and scrolled note rows
  could bleed through the 1px seam at the bottom of the sticky header. Switched
  the table to `border-collapse: separate`, gave header cells an opaque
  background, and scoped the white divider to the title row only.

### Added in 1.0.1

- Added a favicon to the web app, generated from the desktop app's icon so the
  browser tab matches the desktop app icon.

## [1.0.0] - 2026-07-31

### Added in 1.0.0

- Initial release. Aligned `editor_server` and `editor_web` versions with
  `editor_desktop` at 1.0.0, and surfaced the app version in the macOS About
  panel via `app.getVersion()`.
