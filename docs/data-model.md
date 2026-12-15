# Data model

SQLite lives at `data/banknotes.db` by default and is created on first start.
Migrations run when the server opens the database.

## Collections

Collections are independent archives in one database. A note belongs to one
collection. Unscoped API routes use the first collection in `display_order`,
then `id`.

`collections` columns:

- `id`: integer primary key, auto-increment
- `name`: unique case-insensitive name
- `display_order`: manual order; new collections append
- `created_at`: SQLite datetime
- `updated_at`: SQLite datetime

Deleting a collection removes its notes, tags, and note image files. There is
no default collection flag.

## Banknotes

`banknotes` columns:

- `id`: integer primary key, auto-increment
- `collection_id`: foreign key to `collections.id`, cascades on delete
- `display_order`: order inside the collection
- `denomination`: display label
- `issue_date`: free-form date text
- `catalog_number`: catalog identifier
- `grading_company`: grading company, for example `PMG` or `TQG`
- `grade`: grade label, for example `65 EPQ`
- `watermark`: watermark description
- `serial`: serial number
- `url`: external grading or source URL
- `notes`: user notes
- `owned`: integer boolean, `1` when the collector holds the note
- `scraped_data`: JSON object
- `images`: JSON array of stored image records
- `created_at`: SQLite datetime
- `updated_at`: SQLite datetime

Legacy databases can still have `scrape_status` and `scrape_error`. New
archives omit those columns, and import accepts archives with or without them.

There is no unique constraint on `(catalog_number, serial)`.

Siblings share a normalized Catalog value, denomination, and issue date across
the library. The server computes this relation.

## Tags and banknote_tags

Tags belong to a collection and have unique names per collection, ignoring
case. `tags` has `id`, `name`, and `collection_id`.

`banknote_tags` links notes and tags many-to-many through `banknote_id` and
`tag_id`. Deleting either row removes the link. Moving a note to another
collection re-attaches its tags to the destination collection.

## Categories

Categories are shared labels used by Showcase placements. Renaming a pool label
updates every Showcase that places it. A Showcase can place each label once.

`categories` columns:

- `id`: integer primary key, auto-increment
- `name`: unique case-insensitive name
- `created_at`: SQLite datetime
- `updated_at`: SQLite datetime

A placement can switch to another pool label or create one. The abandoned label
is deleted when no placement still references it. `DELETE /api/categories/:id`
also deletes an unused label and refuses while a Showcase places it.

## Showcases

A Showcase is a named presentation tree.

`showcases` columns:

- `id`: integer primary key, auto-increment
- `name`: unique case-insensitive name
- `display_order`: sidebar order; new showcases append
- `created_at`: SQLite datetime
- `updated_at`: SQLite datetime

## Showcase nodes

`showcase_nodes` stores one ordered self-referential tree per Showcase. See
[ADR 0001](adr/0001-showcase-node-tree.md). `node_type` is one of `category`,
`grouping`, `note`, or `catalog_entry`. A `catalog_entry` is a Placeholder in
the editor UI.

`showcase_nodes` columns:

- `id`: integer primary key, auto-increment
- `showcase_id`: foreign key to `showcases.id`, cascades on delete
- `parent_node_id`: foreign key to `showcase_nodes.id`, cascades on delete;
  null for a top-level Category placement
- `node_type`: `category`, `grouping`, `note`, or `catalog_entry`
- `category_id`: foreign key to `categories.id` for a Category placement; at
  most one placement per `(showcase_id, category_id)`
- `name`: local name for a Grouping
- `note_id`: foreign key to `banknotes.id` for a note node, cascades on delete
- `cover_note_id`: manual cover Note for a Grouping; foreign key to
  `banknotes.id`, set to null when the Note is deleted
- `catalog_number`: Placeholder catalog value
- `denomination`: Placeholder denomination
- `issue_date`: Placeholder issue date
- `source`: Placeholder source
- `notes`: Placeholder free-text reminder, separate from library Note notes
- `position`: order among siblings
- `created_at`: SQLite datetime
- `updated_at`: SQLite datetime

## Archives

An archive is a zip containing `banknotes.db` and `images/`. Collections,
banknotes, tags, categories, and Showcases travel in the database. Images use
paths relative to `images/`.
