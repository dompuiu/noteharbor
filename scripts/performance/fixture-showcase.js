// Showcase rows for the deterministic benchmark fixture database.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Fixture seeding lists the setup steps. */
/** @typedef {import("node:sqlite").DatabaseSync} DatabaseSync */
/** @typedef {import("node:sqlite").StatementSync} StatementSync */
/** @typedef {import("./plan.js").FixturePlan} FixturePlan */

const FIXED_TIMESTAMP = "2026-01-01 00:00:00";

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const insertShowcaseCategory = function insertShowcaseCategory(database, plan) {
  database
    .prepare(
      "INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
    )
    .run(1, plan.showcase.category, FIXED_TIMESTAMP, FIXED_TIMESTAMP);
};

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const insertShowcaseRow = function insertShowcaseRow(database, plan) {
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
};

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const insertShowcaseRootNode = function insertShowcaseRootNode(database, plan) {
  database
    .prepare(
      `INSERT INTO showcase_nodes (
         id, showcase_id, parent_node_id, node_type, category_id, note_id,
         position, created_at, updated_at
       ) VALUES (1, ?, NULL, 'category', 1, NULL, 0, ?, ?)`,
    )
    .run(plan.showcase.id, FIXED_TIMESTAMP, FIXED_TIMESTAMP);
};

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
/**
@param {StatementSync} statement
@param {number} showcaseId
@param {number} noteId
@returns {void}
*/
const insertShowcaseNote = function insertShowcaseNote(
  statement,
  showcaseId,
  noteId,
) {
  statement.run(
    noteId + 1,
    showcaseId,
    noteId,
    noteId,
    FIXED_TIMESTAMP,
    FIXED_TIMESTAMP,
  );
};

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const insertShowcaseNoteNodes = function insertShowcaseNoteNodes(
  database,
  plan,
) {
  const statement = database.prepare(
    `INSERT INTO showcase_nodes (
       id, showcase_id, parent_node_id, node_type, category_id, note_id,
       position, created_at, updated_at
     ) VALUES (?, ?, 1, 'note', NULL, ?, ?, ?, ?)`,
  );
  for (let noteId = 1; noteId <= plan.showcaseCards; noteId += 1) {
    insertShowcaseNote(statement, plan.showcase.id, noteId);
  }
};

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const insertShowcaseNodes = function insertShowcaseNodes(database, plan) {
  insertShowcaseRootNode(database, plan);
  insertShowcaseNoteNodes(database, plan);
};

/**
@param {DatabaseSync} database
@param {FixturePlan} plan
@returns {void}
*/
const insertShowcase = function insertShowcase(database, plan) {
  insertShowcaseCategory(database, plan);
  insertShowcaseRow(database, plan);
  insertShowcaseNodes(database, plan);
};

const fixtureShowcaseModule = { insertShowcase };

export default fixtureShowcaseModule;
