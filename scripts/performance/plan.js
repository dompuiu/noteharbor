// Deterministic synthetic fixture plans for the real-browser benchmark.
//
// A plan names every collection, how many notes it holds, and the first note
// Id it owns. The benchmark seeds a SQLite database from the same plan on
// Every run, so selectors, counts and budgets stay in lockstep.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/** @typedef {{ readonly collections: number, readonly notes: number, readonly primaryNotes: number, readonly showcaseCards: number }} FixtureConfig */
/** @typedef {{ readonly id: number, readonly name: string, readonly noteCount: number, readonly startNoteId: number }} PlannedCollection */
/** @typedef {{ readonly category: string, readonly id: number, readonly name: string }} PlannedShowcase */
/** @typedef {{ readonly collections: readonly PlannedCollection[], readonly filterQuery: string, readonly firstDenomination: string, readonly primaryCollectionId: number, readonly primaryNoteCount: number, readonly secondDenomination: string, readonly secondRowIndex: number, readonly selectLabel: string, readonly showcase: PlannedShowcase, readonly showcaseCards: number, readonly size: number, readonly totalNotes: number }} FixturePlan */

/* eslint-disable eslint/max-statements -- Fixture planning lists the derived fields together. */
const FIXTURE_CONFIGS =
    /** @type {Readonly<Record<number, FixtureConfig>>} */ ({
      20_000: {
        collections: 24,
        notes: 20_000,
        primaryNotes: 16_000,
        showcaseCards: 500,
      },
      5000: {
        collections: 12,
        notes: 5000,
        primaryNotes: 4000,
        showcaseCards: 500,
      },
    }),
  FIXTURE_SIZES = /** @type {readonly number[]} */ (
    Object.keys(FIXTURE_CONFIGS)
      .map(Number)
      .toSorted((left, right) => left - right)
  ),
  NUMBER_PAD = 5,
  CATALOG_DIVISOR = 3,
  SECOND_ROW_INDEX = 2,
  SECOND_NOTE_ID = 2,
  FILTER_QUERY = "Denom 0001",
  SHOWCASE_ID = 1,
  PRIMARY_COLLECTION_ID = 1,
  SHOWCASE_CATEGORY = "Perf Cards",
  SHOWCASE_NAME = "Perf Showcase 500",
  GRADES = ["65 EPQ", "62", "66 EPQ", "58", "64"],
  COMPANIES = ["PMG", "PCGS", "TQG"],
  YEAR_BASE = 1900,
  YEAR_SPAN = 120,
  MONTHS_PER_YEAR = 12,
  DAYS_PER_MONTH = 28,
  SHOWCASE_NOTE_LIMIT = 500,
  OWNED_MODULUS = 4;

/** @param {number} value @returns {string} */
const padded = function padded(value) {
  return String(value).padStart(NUMBER_PAD, "0");
};

/**
@param {number} noteId
@returns {string}
*/
const denominationForNote = function denominationForNote(noteId) {
  return `Denom ${padded(noteId)}`;
};

/**
@param {number} noteId
@returns {string}
*/
const catalogForNote = function catalogForNote(noteId) {
  return `CAT-${padded(Math.ceil(noteId / CATALOG_DIVISOR))}`;
};

/**
@param {{ readonly collectionId: number, readonly count: number, readonly size: number, readonly startNoteId: number }} options
@returns {PlannedCollection}
*/
const plannedCollection = function plannedCollection({
  collectionId,
  count,
  size,
  startNoteId,
}) {
  return {
    id: collectionId,
    name: `Perf ${size} ${String(collectionId).padStart(2, "0")}`,
    noteCount: count,
    startNoteId,
  };
};

/**
@param {{ readonly collectionCount: number, readonly primaryNotes: number, readonly total: number }} options
@returns {number[]}
*/
const splitNoteCounts = function splitNoteCounts({
  collectionCount,
  primaryNotes,
  total,
}) {
  const counts = [primaryNotes],
    secondaryCount = collectionCount - 1,
    remaining = total - primaryNotes,
    baseCount = Math.floor(remaining / secondaryCount),
    extraCount = remaining % secondaryCount;
  for (let index = 0; index < secondaryCount; index += 1) {
    let count = baseCount;
    if (index < extraCount) {
      count += 1;
    }
    counts.push(count);
  }
  return counts;
};

/**
@param {{ readonly collectionCount: number, readonly primaryNotes: number, readonly size: number, readonly total: number }} options
@returns {readonly PlannedCollection[]}
*/
const splitCollections = function splitCollections(options) {
  const counts = splitNoteCounts(options);
  /** @type {PlannedCollection[]} */
  const collections = [];
  let startNoteId = 1;
  for (const [index, count] of counts.entries()) {
    collections.push(
      plannedCollection({
        collectionId: index + 1,
        count,
        size: options.size,
        startNoteId,
      }),
    );
    startNoteId += count;
  }
  return collections;
};

/**
@param {number} size
@returns {{ readonly filterQuery: string, readonly firstDenomination: string, readonly secondDenomination: string, readonly selectLabel: string, readonly showcase: { readonly category: string, readonly id: number, readonly name: string }, readonly showcaseCards: number, readonly size: number }}
*/
const fixtureMetadata = function fixtureMetadata(size) {
  const config = FIXTURE_CONFIGS[size],
    secondDenomination = denominationForNote(SECOND_NOTE_ID);
  return {
    filterQuery: FILTER_QUERY,
    firstDenomination: denominationForNote(1),
    secondDenomination,
    selectLabel: `Select ${secondDenomination}`,
    showcase: {
      category: SHOWCASE_CATEGORY,
      id: SHOWCASE_ID,
      name: SHOWCASE_NAME,
    },
    showcaseCards: config.showcaseCards,
    size,
  };
};

/**
@param {readonly PlannedCollection[]} collections
@returns {number}
*/
const plannedNoteTotal = function plannedNoteTotal(collections) {
  return collections.reduce(
    (total, collection) => total + collection.noteCount,
    0,
  );
};

/**
@param {number} size
@returns {FixturePlan}
*/
const createFixturePlan = function createFixturePlan(size) {
  const config = FIXTURE_CONFIGS[size],
    collections = splitCollections({
      collectionCount: config.collections,
      primaryNotes: config.primaryNotes,
      size,
      total: config.notes,
    }),
    totalNotes = plannedNoteTotal(collections);
  return {
    ...fixtureMetadata(size),
    collections,
    primaryCollectionId: PRIMARY_COLLECTION_ID,
    primaryNoteCount: config.primaryNotes,
    secondRowIndex: SECOND_ROW_INDEX,
    totalNotes,
  };
};

/** @param {number} index @returns {string} */
const tagName = function tagName(index) {
  return `Perf tag ${index + 1}`;
};

/** @param {number} noteId @returns {string} */
const gradeForNote = function gradeForNote(noteId) {
  return GRADES[(noteId - 1) % GRADES.length];
};

/** @param {number} noteId @returns {string} */
const companyForNote = function companyForNote(noteId) {
  return COMPANIES[(noteId - 1) % COMPANIES.length];
};

/** @param {number} noteId @returns {string} */
const issueDateForNote = function issueDateForNote(noteId) {
  const year = YEAR_BASE + ((noteId - 1) % YEAR_SPAN),
    month = ((noteId - 1) % MONTHS_PER_YEAR) + 1,
    day = ((noteId - 1) % DAYS_PER_MONTH) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

/** @param {number} noteId @returns {boolean} */
const isOwnedForNote = function isOwnedForNote(noteId) {
  return noteId <= SHOWCASE_NOTE_LIMIT || noteId % OWNED_MODULUS !== 0;
};

/** @param {number} noteId @returns {string} */
const scrapedDataForNote = function scrapedDataForNote(noteId) {
  return JSON.stringify({
    catalog_number: catalogForNote(noteId),
    source: "perf-fixture",
  });
};

/** @param {number} noteId @returns {string} */
const imagesForNote = function imagesForNote(noteId) {
  if (noteId > SHOWCASE_NOTE_LIMIT) {
    return "[]";
  }
  return JSON.stringify([
    {
      localPath: `/api/images/notes/${noteId}/front-full.png`,
      origin: "uploaded",
      type: "front",
      variant: "full",
    },
    {
      localPath: `/api/images/notes/${noteId}/front-thumbnail.png`,
      origin: "uploaded",
      type: "front",
      variant: "thumbnail",
    },
  ]);
};

const planModule = {
  FIXTURE_SIZES,
  catalogForNote,
  companyForNote,
  createFixturePlan,
  denominationForNote,
  gradeForNote,
  imagesForNote,
  isOwnedForNote,
  issueDateForNote,
  scrapedDataForNote,
  tagName,
};

export default planModule;
