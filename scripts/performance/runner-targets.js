// Expand UI and mode choices into concrete benchmark runs.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import nodePath from "node:path";

/** @typedef {import("./runner-types.js").ModeChoice} ModeChoice */
/** @typedef {import("./runner-types.js").ModeName} ModeName */
/** @typedef {import("./runner-types.js").UiChoice} UiChoice */
/** @typedef {import("./runner-types.js").UiName} UiName */

const { join } = nodePath,
  UI_NAMES = /** @type {readonly UiName[]} */ (["react", "solid"]),
  MODE_NAMES = /** @type {readonly ModeName[]} */ (["dev", "prod"]),
  UI_DIRECTORIES = /** @type {Readonly<Record<UiName, string>>} */ ({
    react: join("apps", "editor", "ui-react"),
    solid: join("apps", "editor", "ui-solid"),
  }),
  BASELINE_FILES = /** @type {Readonly<Record<UiName, string>>} */ ({
    react: join("docs", "performance-baseline.json"),
    solid: join("docs", "performance-baseline-solid.json"),
  });

/**
@param {UiChoice} choice
@returns {readonly UiName[]}
*/
const selectedUis = function selectedUis(choice) {
  if (choice === "both") {
    return UI_NAMES;
  }
  return /** @type {readonly UiName[]} */ ([choice]);
};

/**
@param {ModeChoice} choice
@returns {readonly ModeName[]}
*/
const selectedModes = function selectedModes(choice) {
  if (choice === "both") {
    return MODE_NAMES;
  }
  return /** @type {readonly ModeName[]} */ ([choice]);
};

/**
@param {string} root
@param {UiName} ui
@returns {string}
*/
const uiDirectory = function uiDirectory(root, ui) {
  return join(root, UI_DIRECTORIES[ui]);
};

/**
@param {{ readonly mode: ModeChoice, readonly ui: UiChoice }} options
@returns {boolean}
*/
const isBaselineRun = function isBaselineRun(options) {
  return (
    options.mode === "dev" && (options.ui === "react" || options.ui === "solid")
  );
};

/**
@param {string} root
@param {UiName} ui
@returns {string}
*/
const baselinePathFor = function baselinePathFor(root, ui) {
  return join(root, BASELINE_FILES[ui]);
};

const runnerTargetsModule = {
  MODE_NAMES,
  UI_NAMES,
  baselinePathFor,
  isBaselineRun,
  selectedModes,
  selectedUis,
  uiDirectory,
};

export default runnerTargetsModule;
