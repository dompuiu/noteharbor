// Deterministic SQLite and image fixtures for the real-browser benchmark.
//
// The Rust server creates the schema once; this module then fills a fresh
// Database in one transaction and writes tiny PNG files for the 500 notes
// Whose thumbnails the Table and Showcase request.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Fixture seeding lists the setup steps. */
import { mkdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import nodePath from "node:path";

import planModule from "./plan.js";

/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./plan.js").PlannedCollection} PlannedCollection */

const { join } = nodePath,
  {
    catalogForNote,
    companyForNote,
    denominationForNote,
    gradeForNote,
    imagesForNote,
    issueDateForNote,
    isOwnedForNote,
    scrapedDataForNote,
    tagName,
  } = planModule,
  FIXED_TIMESTAMP = "2026-01-01 00:00:00",
  TAGS_PER_COLLECTION = 6,
  IMAGE_NOTE_LIMIT = 500,
  TINY_PNG_BASE64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl5sAAAAASUVORK5CYII=";

/**
@param {DatabaseSync} database
@param {readonly PlannedCollection[]} collections
@returns {void}
*/
const insertCollections = function insertCollections(database, collections) {
  const statement = database.prepare(
    "INSERT INTO collections (id, name, display_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
  );
  for (const collection of collections) {
    statement.run(
      collection.id,
      collection.name,
      collection.id,
      FIXED_TIMESTAMP,
      FIXED_TIMESTAMP,
    );
  }
};

/**
@param {DatabaseSync} database
@param {readonly PlannedCollection[]} collections
@returns {void}
*/
const insertTags = function insertTags(database, collections) {
  const statement = database.prepare(
    "INSERT INTO tags (id, name, collection_id) VALUES (?, ?, ?)",
  );
  for (const collection of collections) {
    for (let index = 0; index < TAGS_PER_COLLECTION; index += 1) {
      const tagId = (collection.id - 1) * TAGS_PER_COLLECTION + index + 1;
      statement.run(tagId, tagName(index), collection.id);
    }
  }
};

/**
@param {DatabaseSync} database
@param {PlannedCollection} collection
@param {{ readonly localIndex: number, readonly noteId: number }} note
@returns {void}
*/
const insertNote = function insertNote(
  database,
  collection,
  { localIndex, noteId },
) {
  const statement = database.prepare(
    `INSERT INTO banknotes (
       id, collection_id, display_order, denomination, issue_date,
       catalog_number, grading_company, grade, watermark, serial, url,
       notes, scraped_data, images, created_at, updated_at, owned
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  statement.run(
    noteId,
    collection.id,
    localIndex + 1,
    denominationForNote(noteId),
    issueDateForNote(noteId),
    catalogForNote(noteId),
    companyForNote(noteId),
    gradeForNote(noteId),
    "Perf watermark",
    `SER-${noteId}`,
    "",
    `Synthetic note ${noteId}`,
    scrapedDataForNote(noteId),
    imagesForNote(noteId),
    FIXED_TIMESTAMP,
    FIXED_TIMESTAMP,
    Number(isOwnedForNote(noteId)),
  );
};

/**
@param {DatabaseSync} database
@param {{ readonly collectionId: number, readonly localIndex: number, readonly noteId: number }} note
@returns {void}
*/
const insertNoteTags = function insertNoteTags(
  database,
  { collectionId, localIndex, noteId },
) {
  const statement = database.prepare(
      "INSERT INTO banknote_tags (banknote_id, tag_id) VALUES (?, ?)",
    ),
    baseTagId = (collectionId - 1) * TAGS_PER_COLLECTION,
    firstTagId = baseTagId + (localIndex % TAGS_PER_COLLECTION) + 1,
    secondTagId = baseTagId + ((localIndex + 2) % TAGS_PER_COLLECTION) + 1;
  statement.run(noteId, firstTagId);
  statement.run(noteId, secondTagId);
};

/**
@param {DatabaseSync} database
@param {readonly PlannedCollection[]} collections
@returns {void}
*/
const insertNotes = function insertNotes(database, collections) {
  for (const collection of collections) {
    for (let index = 0; index < collection.noteCount; index += 1) {
      const noteId = collection.startNoteId + index;
      insertNote(database, collection, { localIndex: index, noteId });
      insertNoteTags(database, {
        collectionId: collection.id,
        localIndex: index,
        noteId,
      });
    }
  }
};

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const insertShowcase = function insertShowcase(database, plan) {
  database
    .prepare(
      "INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
    )
    .run(1, plan.showcase.category, FIXED_TIMESTAMP, FIXED_TIMESTAMP);
  database
    .prepare(
      "INSERT INTO showcases (id, name, display_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(
      plan.showcase.id,
      plan.showcase.name,
      plan.showcase.id,
      FIXED_TIMESTAMP,
      FIXED_TIMESTAMP,
    );
  const categoryStatement = database.prepare(
      `INSERT INTO showcase_nodes (
         id, showcase_id, parent_node_id, node_type, category_id, note_id,
         position, created_at, updated_at
       ) VALUES (1, ?, NULL, 'category', 1, NULL, 0, ?, ?)`,
    ),
    noteStatement = database.prepare(
      `INSERT INTO showcase_nodes (
         id, showcase_id, parent_node_id, node_type, category_id, note_id,
         position, created_at, updated_at
       ) VALUES (?, ?, 1, 'note', NULL, ?, ?, ?, ?)`,
    );
  categoryStatement.run(plan.showcase.id, FIXED_TIMESTAMP, FIXED_TIMESTAMP);
  for (let noteId = 1; noteId <= plan.showcaseCards; noteId += 1) {
    noteStatement.run(
      noteId + 1,
      plan.showcase.id,
      noteId,
      noteId,
      FIXED_TIMESTAMP,
      FIXED_TIMESTAMP,
    );
  }
};

/**
@param {DatabaseSync} database
@returns {void}
*/
const clearTables = function clearTables(database) {
  database.exec(
    `DELETE FROM banknote_tags;
     DELETE FROM tags;
     DELETE FROM showcase_nodes;
     DELETE FROM showcases;
     DELETE FROM categories;
     DELETE FROM banknotes;
     DELETE FROM collections;`,
  );
};

/**
@param {string} notesImagesDirectory
@param {number} noteCount
@returns {number}
*/
const writeImages = function writeImages(notesImagesDirectory, noteCount) {
  const bytes = Buffer.from(TINY_PNG_BASE64, "base64");
  let fileCount = 0;
  for (let noteId = 1; noteId <= noteCount; noteId += 1) {
    const noteDirectory = join(notesImagesDirectory, String(noteId));
    mkdirSync(noteDirectory, { recursive: true });
    for (const name of ["front-thumbnail.png", "front-full.png"]) {
      writeFileSync(join(noteDirectory, name), bytes);
      fileCount += 1;
    }
  }
  return fileCount;
};

/**
@param {{ readonly dataDir: string, readonly plan: FixturePlan }} options
@returns {{ readonly imageFiles: number, readonly notes: number, readonly showcaseCards: number }}
*/
const seedDatabase = function seedDatabase({ dataDir, plan }) {
  const database = new DatabaseSync(join(dataDir, "banknotes.db")),
    imagesRoot = join(dataDir, "images", "notes");
  try {
    database.exec("BEGIN");
    clearTables(database);
    insertCollections(database, plan.collections);
    insertTags(database, plan.collections);
    insertNotes(database, plan.collections);
    insertShowcase(database, plan);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  } finally {
    database.close();
  }
  const imageFiles = writeImages(
    imagesRoot,
    Math.min(plan.showcaseCards, IMAGE_NOTE_LIMIT),
  );
  return {
    imageFiles,
    notes: plan.totalNotes,
    showcaseCards: plan.showcaseCards,
  };
};

const fixturesModule = { seedDatabase, writeImages };

export default fixturesModule;
