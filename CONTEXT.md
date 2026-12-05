# Note Harbor

Note Harbor is a local collection software for managing and presenting banknote archives. It has one authoritative store of data (the Editor) and read-only presenters that consume exported archives (the Viewers).

## Language

## Apps

**Editor**:
The authoritative app for building and maintaining a banknote collection: browsing, adding, editing, reordering, and scraping notes.
_Avoid_: Collection manager, note manager

**Viewer**:
A read-only app that presents the collections of an imported archive, on iOS or on desktop.
_Avoid_: Presentation app

**Editor app**:
The web and desktop builds of the Editor.
_Avoid_: Web editor, desktop editor (as app names)

**Viewer app**:
The iOS and desktop builds of the Viewer. Uses the same screen names as the Editor.

## Editor screens

**Table screen**:
The Editor's main screen: the collection's notes as a table, with search, filtering, reordering, and bulk actions.
_Sidebar label_: Banknotes
_Avoid_: Notes table, list view

**All notes screen**:
The Editor's read-only union of every collection's notes in one table, with its own collection picker, filters, sorting, find, column choice, keyboard row navigation, and a slideshow over the current view. Its sidebar label is **All notes**; it is a destination beside the collections, not a mode of one. Closing that slideshow with Esc returns to the screen. Its **Add note** action opens the Note editor with no collection selected; the new note's collection and position are chosen there before it can be saved.
_Avoid_: Notes table (that is the Table screen), library

**Import screen**:
The Editor screen for importing and exporting collection data and managing collections.
_Avoid_: Data screen (when meaning import only)

**Note editor**:
The Editor screen for creating a new note or editing an existing one, including where the note sits in the collection's order. Has a create mode and an edit mode.
_Avoid_: Add note screen, edit note screen (as separate screens)

**Note slideshow**:
A full-screen overlay that presents one note at a time — its images, metadata, tags, and scraped details — with previous/next navigation through the current view. In the Editor's All notes and in the Viewer, its top bar names the current note's collection beside the note counter.
_Avoid_: Detail view, presentation mode

**Image popover**:
The enlarged, single-image view opened from a note's image in the Note slideshow, or from a full scan's **View** action in the Note editor, navigable over the images of the view that opened it — front and back of each note in the slideshow, the note's own two scans in the editor. Shown in fit view by default, or in **Zoom view** on command. Its position pill names the domain — **Image 2 of 7** — so it never reads like the slideshow's note counter; when the sequence spans notes, a second line names the note. Its header names the note's collection beneath the title; in the Viewer it also carries the issue date. Each page's mat carries its face, and the exit reads **Back to note**. The header also carries a **Front | Back** toggle and a scale instrument — **Fit | 1:1** and a minus/level/plus stepper — so the face and the scale are reachable without a gesture. A note keeps its magnification across its two faces; another note opens at fit. Page changes step with the room's 220ms animation unless the reader asked for reduced motion, which swaps them instantly.
_Avoid_: Lightbox, 2nd level slideshow

**Zoom view**:
The Image popover's stepped view above the fit view, walking a ladder of 1.25×, 1.5×, 2×, 3× and 4× the fitted image, up to **1:1** — one image pixel per screen pixel; the image is pannable inside the fit view's frame, which the room keeps at the same size, and it is never shown smaller than the fit view.
_Avoid_: Full size, 100% zoom, lightbox zoom

## Editor navigation

**Catalog**:
The Editor's management hub in the sidebar: Banknotes, Collections, and Import/Export.
_Avoid_: Manage

**Showcases**:
The Editor's presentation hub in the sidebar; it lists the workspace's Showcases and creates new ones.
_Avoid_: Portfolio

**Showcase**:
A named presentation tree the Editor author builds from notes across collections, made of Categories, Groupings, notes, and Catalog entries.
_Avoid_: Album, gallery

**Category**:
A reusable label from the workspace's shared pool; placing it into a Showcase creates a Placement that holds that showcase's own notes, groupings, and catalog entries.
_Avoid_: Tag, group

**Grouping**:
A standalone node inside a Showcase that nests further Groupings, notes, and Catalog entries; owned by its parent and never shared between Categories or Showcases.

**Placement**:
One occurrence of a Category inside a Showcase, owning the notes, groupings, and Catalog entries shown there.
_Avoid_: Instance, occurrence

**Placeholder**:
A planned Showcase leaf that represents one Catalog value. It carries catalog metadata and its own free-text Notes, never a library Note: it is a placeholder that becomes that note card in place once the collector picks a library note. A Showcase with placeholders reads as a catalog checklist; without them it stays a presentation-only Showcase.
_Avoid_: Slot, want, specimen container, catalog shell

**Owned / Seen / Unseen**:
The state of a Note or Placeholder. **Owned**: the Note is owned. **Seen**: a Note that is not owned. **Unseen**: a Placeholder that still has no note. **Missing** is the umbrella for Seen and Unseen.
_Avoid_: Have / want, present / absent (as states)

**Cover image**:
The one note image shown for a Grouping card; the Grouping may set its own, otherwise it derives the first note beneath it. Categories have no cover image — a Category card shows its name only.
_Avoid_: Thumbnail, thumb

## Viewer screens

The Viewer's screens are a read-only **Table screen** and **Note slideshow** (with **Image popover**), plus an **Import screen** for loading an archive into the Viewer. The Table screen's title is a collection switcher; it also offers the read-only **All notes scope**, which changes which notes the table shows, never which screen is open.

**All notes scope**:
The Viewer Table screen's view of every collection's notes, chosen from the collection switcher. Unlike the Editor's **All notes screen**, it is a scope of the Table screen, not a destination of its own; the active collection stays selected underneath, so leaving the scope returns to that collection's table. Notes open grouped by collection name, and the Collection column — shown only in this scope — names each note's collection and sorts like the other columns. Below 700 logical px the card list shows the collection on every card.
_Avoid_: All notes screen (that is the Editor's), library

## Domain

**Note**:
One physical banknote (or banknote group) in the collection: its denomination, issue date, catalog number, grading, associated images, and whether it is owned.
_Avoid_: Banknote, note_record, banknote row

**Sibling**:
A Note whose Catalog value, Denomination, and Issue date equal another Note's after normalization. A library relation, not a Showcase relation: siblings span Collections, and a sibling may already be presented by another Note card.
_Avoid_: Match, duplicate, copy, variant

**Catalog family**:
The set of notes whose catalog number shares a base number, each optionally followed by a single trailing letter: `22`, `22a`, `22b`, and `22s` are one family, while `220` and `221` are not. A base made only of letters is a prefix instead: `M` is the family of `M`, `M1`, `M2`, `M10`, `M1a`, and `MA`.
_Avoid_: Variation set

**Catalog value**:
The normalized catalog number that identifies a Catalog entry: `22a` and `22b` are different values in one Catalog family.
_Avoid_: Variation, family (as the identity)

**Collection**:
A named group of notes forming one archive. Each note belongs to exactly one collection, and a collection's notes have an order.
_Avoid_: Album, group

**Position**:
Where a note sits in a collection's order: the start, the end, or immediately before or after a reference note.
_Avoid_: Index, slot, rank

**Move**:
Changing a note's collection, optionally placing it at a Position in the destination. A move leaves the source collection and re-attaches the note's Tags to the destination.
_Avoid_: Transfer, copy

**Scrape status**:
The progress of a note's Scrape: pending, in progress, succeeded, or failed with an error.
_Avoid_: Fetch state

**Tag**:
A short label attached to notes, scoped to a collection.
_Avoid_: Label, category

**Note image**:
An image of a note's face or reverse, stored in full and thumbnail variants, either uploaded or fetched by scraping. The slideshow also asks the server for a cache-only preview derived from the full scan.
_Avoid_: Picture, photo, front/back (as the whole image)

**Scrape**:
Fetching a graded note's images and catalog details from its grading company (PMG, PCGS, TQG) using the note's serial number.
_Avoid_: Fetch, catalog lookup

**Archive**:
A portable bundle of one or more collections — their data and images — for transfer between the Editor and Viewers, or between machines. A Viewer presents one imported archive.
_Avoid_: Export, backup, dataset
