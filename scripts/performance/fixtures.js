// Deterministic SQLite and image fixtures for the real-browser benchmark.
//
// The Rust server creates the schema once; this module then fills a fresh
// Database in one transaction and writes tiny PNG files for the 500 notes
// Whose thumbnails the Table and Showcase request.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Fixture seeding lists the setup steps. */
/* eslint-disable unicorn-js/prefer-dispose -- The SQLite handle closes in a finally block. */
import { DatabaseSync } from "node:sqlite";
import nodePath from "node:path";

import fixtureImagesModule from "./fixture-images.js";
import fixtureShowcaseModule from "./fixture-showcase.js";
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
  { writeImages } = fixtureImagesModule,
  { insertShowcase } = fixtureShowcaseModule,
  FIXED_TIMESTAMP = "2026-01-01 00:00:00",
  TAGS_PER_COLLECTION = 6,
  IMAGE_NOTE_LIMIT = 500,
  INSERT_NOTE_SQL = `INSERT INTO banknotes (
       id, collection_id, display_order, denomination, issue_date,
       catalog_number, grading_company, grade, watermark, serial, url,
       notes, scraped_data, images, created_at, updated_at, owned
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  INSERT_NOTE_TAG_SQL =
    "INSERT INTO banknote_tags (banknote_id, tag_id) VALUES (?, ?)";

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
@param {PlannedCollection} collection
@param {{ readonly localIndex: number, readonly noteId: number }} note
@returns {readonly number[]}
*/
const noteIdentityValues = function noteIdentityValues(
  collection,
  { localIndex, noteId },
) {
  return [noteId, collection.id, localIndex + 1];
};

/**
@param {number} noteId
@returns {readonly (number | string)[]}
*/
const noteContentValues = function noteContentValues(noteId) {
  return [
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
  ];
};

/**
@param {number} noteId
@returns {readonly (number | string)[]}
*/
const noteOwnershipValues = function noteOwnershipValues(noteId) {
  return [FIXED_TIMESTAMP, FIXED_TIMESTAMP, Number(isOwnedForNote(noteId))];
};

/**
@param {import("node:sqlite").StatementSync} statement
@param {PlannedCollection} collection
@param {{ readonly localIndex: number, readonly noteId: number }} note
@returns {void}
*/
const insertNote = function insertNote(statement, collection, note) {
  statement.run(
    ...noteIdentityValues(collection, note),
    ...noteContentValues(note.noteId),
    ...noteOwnershipValues(note.noteId),
  );
};

/**
@param {import("node:sqlite").StatementSync} statement
@param {PlannedCollection} collection
@param {{ readonly localIndex: number, readonly noteId: number }} note
@returns {void}
*/
const insertNoteTags = function insertNoteTags(
  statement,
  collection,
  { localIndex, noteId },
) {
  const baseTagId = (collection.id - 1) * TAGS_PER_COLLECTION,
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
  const noteStatement = database.prepare(INSERT_NOTE_SQL),
    tagStatement = database.prepare(INSERT_NOTE_TAG_SQL);
  for (const collection of collections) {
    for (let index = 0; index < collection.noteCount; index += 1) {
      const noteId = collection.startNoteId + index;
      const note = { localIndex: index, noteId };
      insertNote(noteStatement, collection, note);
      insertNoteTags(tagStatement, collection, note);
    }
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
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const seedSchema = function seedSchema(database, plan) {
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
  }
};

/**
@param {{ readonly dataDir: string, readonly plan: FixturePlan }} options
@returns {{ readonly imageFiles: number, readonly notes: number, readonly showcaseCards: number }}
*/
const seedDatabase = function seedDatabase({ dataDir, plan }) {
  const database = new DatabaseSync(join(dataDir, "banknotes.db"));
  try {
    seedSchema(database, plan);
  } finally {
    database.close();
  }
  const imageFiles = writeImages(
    join(dataDir, "images", "notes"),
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
