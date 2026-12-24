// Shared constants and environment helpers for the benchmark unit tests.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep test values readable. */

const SMALL_FIXTURE = 5000,
  SMALL_PRIMARY = 4000,
  SMALL_COLLECTIONS = 12,
  LARGE_FIXTURE = 20_000,
  LARGE_PRIMARY = 16_000,
  LARGE_COLLECTIONS = 24,
  LAST_LARGE_INDEX = 23,
  LAST_SMALL_INDEX = 11,
  SHOWCASE_CARDS = 500,
  FILTER_QUERY = "Denom 0001",
  IMAGE_NOTE_COUNT = 3,
  IMAGE_FILE_TOTAL = 6,
  TEMP_PREFIX = "noteharbor-perf-",
  THROTTLE_ENV = "NOTE_HARBOR_BENCH_THROTTLE",
  REPO_ROOT = "/repo",
  ROWS_FIRST = 1,
  ROWS_SECOND = 2,
  ROWS_UPDATED = 3;

/**
@param {string} name
@param {string | undefined} value
@returns {void}
*/
const restoreEnvironment = function restoreEnvironment(name, value) {
  if (value === undefined) {
    Reflect.deleteProperty(process.env, name);
    return;
  }
  process.env[name] = value;
};

const performanceSupport = {
  FILTER_QUERY,
  IMAGE_FILE_TOTAL,
  IMAGE_NOTE_COUNT,
  LARGE_COLLECTIONS,
  LARGE_FIXTURE,
  LARGE_PRIMARY,
  LAST_LARGE_INDEX,
  LAST_SMALL_INDEX,
  REPO_ROOT,
  ROWS_FIRST,
  ROWS_SECOND,
  ROWS_UPDATED,
  SHOWCASE_CARDS,
  SMALL_COLLECTIONS,
  SMALL_FIXTURE,
  SMALL_PRIMARY,
  TEMP_PREFIX,
  THROTTLE_ENV,
  restoreEnvironment,
};

export default performanceSupport;
