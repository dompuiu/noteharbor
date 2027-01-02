// Parse command-line options for the real-browser benchmark runner.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines -- Ordered CLI flag parsing stays in one module. */
import nodePath from "node:path";
import planModule from "./plan.js";
import runnerTargetsModule from "./runner-targets.js";

/** @typedef {import("./runner-types.js").ModeChoice} ModeChoice */
/** @typedef {import("./runner-types.js").ParsedOptions} ParsedOptions */
/** @typedef {import("./runner-types.js").OptionUpdate} OptionUpdate */
/** @typedef {import("./runner-types.js").UiChoice} UiChoice */

const { resolve } = nodePath,
  { FIXTURE_SIZES } = planModule,
  { baselinePathFor, isBaselineRun } = runnerTargetsModule,
  DEFAULT_THROTTLE_RATE = 4,
  DEFAULT_ALL_NOTES_RUNS = 3,
  ALL_NOTES_SIZE = 5000,
  MIN_THROTTLE_RATE = 1,
  MIN_RUN_COUNT = 1,
  EXIT_USAGE = 2,
  THROTTLE_ENV = "NOTE_HARBOR_BENCH_THROTTLE",
  USAGE =
    "usage: pnpm benchmark [-- --sizes 5000,20000] [-- --ui react|solid|both] [-- --mode dev|prod|both] [-- --update-baseline] [-- --baseline path] [-- --skip-build] [-- --throttle n]",
  ALL_NOTES_USAGE =
    "usage: pnpm benchmark:all-notes [-- --runs 3] [-- --skip-build] [-- --throttle n]";

/** @type {readonly UiChoice[]} */
const UI_CHOICES = ["react", "solid", "both"];

/** @type {readonly ModeChoice[]} */
const MODE_CHOICES = ["dev", "prod", "both"];

/**
@param {string} message
@returns {Error & { readonly exitCode: number }}
*/
const usageError = function usageError(message, usage = USAGE) {
  return Object.assign(new Error(`${message}\n${usage}`), {
    exitCode: EXIT_USAGE,
  });
};

/**
@param {string} raw
@returns {readonly number[]}
*/
const parseSizes = function parseSizes(raw) {
  if (raw.toLowerCase() === "all") {
    return FIXTURE_SIZES;
  }
  const sizes = raw.split(",").map((part) => Number(part.trim()));
  for (const size of sizes) {
    if (!Number.isInteger(size) || !FIXTURE_SIZES.includes(size)) {
      throw usageError(`unknown fixture size in "${raw}"`);
    }
  }
  return [...new Set(sizes)].toSorted((left, right) => left - right);
};

/**
@param {string} raw
@returns {number}
*/
const parseThrottle = function parseThrottle(raw) {
  const rate = Number(raw);
  if (!Number.isFinite(rate) || rate < MIN_THROTTLE_RATE) {
    throw usageError(`invalid throttle rate "${raw}"`);
  }
  return rate;
};

/**
@template {string} T
@param {string} raw
@param {readonly T[]} choices
@param {string} label
@returns {T}
*/
const parseChoice = function parseChoice(raw, choices, label) {
  const value = raw.trim().toLowerCase(),
    match = choices.find((choice) => choice === value);
  if (match === undefined) {
    throw usageError(`unknown ${label} "${raw}"`);
  }
  return match;
};

/**
@param {string} raw
@returns {ModeChoice}
*/
const parseMode = function parseMode(raw) {
  return parseChoice(raw, MODE_CHOICES, "mode");
};

/**
@param {string} raw
@returns {UiChoice}
*/
const parseUi = function parseUi(raw) {
  return parseChoice(raw, UI_CHOICES, "UI");
};

/**
@param {string} argument
@returns {OptionUpdate | undefined}
*/
const parseFlagOption = function parseFlagOption(argument) {
  if (argument === "--skip-build") {
    return { shouldSkipBuild: true };
  }
  if (argument === "--update-baseline") {
    return { shouldUpdateBaseline: true };
  }
  return void 0;
};

/**
@param {string} nextArgument
@param {string} root
@returns {OptionUpdate}
*/
const parseBaselineOption = function parseBaselineOption(nextArgument, root) {
  return { baselinePath: resolve(root, nextArgument) };
};

/**
@param {string} nextArgument
@returns {OptionUpdate}
*/
const parseThrottleOption = function parseThrottleOption(nextArgument) {
  return { throttleRate: parseThrottle(nextArgument) };
};

/** @type {Readonly<Record<string, ((nextArgument: string, root: string) => OptionUpdate) | undefined>>} */
const VALUE_OPTIONS = {
  "--baseline": parseBaselineOption,
  "--mode": (nextArgument) => ({ mode: parseMode(nextArgument) }),
  "--sizes": (nextArgument) => ({ sizes: parseSizes(nextArgument) }),
  "--throttle": parseThrottleOption,
  "--ui": (nextArgument) => ({ ui: parseUi(nextArgument) }),
};

/**
@param {string} argument
@param {string} nextArgument
@param {string} root
@returns {OptionUpdate}
*/
const parseValueOption = function parseValueOption(
  argument,
  nextArgument,
  root,
) {
  const parser = VALUE_OPTIONS[argument];
  if (parser === undefined) {
    throw usageError(`unknown option "${argument}"`);
  }
  return parser(nextArgument, root);
};

/**
@param {string} argument
@param {string} nextArgument
@param {string} root
@returns {OptionUpdate}
*/
const parseOption = function parseOption(argument, nextArgument, root) {
  const flag = parseFlagOption(argument);
  if (flag !== undefined) {
    return flag;
  }
  return parseValueOption(argument, nextArgument, root);
};

/**
@param {string} argument
@returns {boolean}
*/
const isValueOption = function isValueOption(argument) {
  return Object.hasOwn(VALUE_OPTIONS, argument);
};

/**
@param {{ readonly arguments_: readonly string[], readonly root: string }} context
@param {number} index
@param {string} argument
@returns {{ readonly index: number, readonly value: string }}
*/
const optionValue = function optionValue(context, index, argument) {
  const { arguments_ } = context;
  if (!isValueOption(argument)) {
    return { index, value: "" };
  }
  const nextIndex = index + 1,
    candidate = arguments_[nextIndex];
  if (
    nextIndex >= arguments_.length ||
    candidate === "" ||
    candidate.startsWith("--")
  ) {
    throw usageError(`missing value for ${argument}`);
  }
  return { index: nextIndex, value: candidate };
};

/**
@param {{ readonly arguments_: readonly string[], readonly root: string }} context
@param {number} index
@param {string} argument
@returns {{ readonly index: number, readonly update: OptionUpdate }}
*/
const readOption = function readOption(context, index, argument) {
  const { index: nextIndex, value } = optionValue(context, index, argument);
  return {
    index: nextIndex,
    update: parseOption(argument, value, context.root),
  };
};

/**
@param {{ readonly arguments_: readonly string[], readonly root: string }} context
@param {number} index
@param {string} argument
@returns {{ readonly index: number, readonly update: OptionUpdate }}
*/
const optionStep = function optionStep(context, index, argument) {
  if (argument === "--") {
    return { index, update: {} };
  }
  return readOption(context, index, argument);
};

/**
@param {string} root
@returns {ParsedOptions}
*/
const defaultOptions = function defaultOptions(root) {
  return {
    baselinePath: baselinePathFor(root, "react"),
    mode: "dev",
    shouldSkipBuild: false,
    shouldUpdateBaseline: false,
    sizes: FIXTURE_SIZES,
    throttleRate: parseThrottle(
      process.env[THROTTLE_ENV] ?? String(DEFAULT_THROTTLE_RATE),
    ),
    ui: "react",
  };
};

/**
@param {{ readonly arguments_: readonly string[], readonly root: string }} context
@param {ParsedOptions} options
@returns {void}
*/
const applyArgumentSteps = function applyArgumentSteps(context, options) {
  for (let index = 0; index < context.arguments_.length; index += 1) {
    const step = optionStep(context, index, context.arguments_[index]);
    ({ index } = step);
    Object.assign(options, step.update);
  }
};

/**
@param {ParsedOptions} options
@returns {void}
*/
const validateBaselineUpdate = function validateBaselineUpdate(options) {
  if (options.shouldUpdateBaseline && !isBaselineRun(options)) {
    throw usageError(
      "--update-baseline requires a React or Solid dev baseline run",
    );
  }
};

/**
@param {readonly string[]} arguments_
@param {string} root
@returns {ParsedOptions}
*/
const parseArguments = function parseArguments(arguments_, root) {
  const options = defaultOptions(root),
    context = { arguments_, root },
    hasExplicitBaseline = arguments_.includes("--baseline");
  applyArgumentSteps(context, options);
  if (!hasExplicitBaseline && options.ui === "solid") {
    Object.assign(options, { baselinePath: baselinePathFor(root, "solid") });
  }
  validateBaselineUpdate(options);
  return options;
};

/**
@param {string | undefined} raw
@returns {number}
*/
const parseAllNotesRuns = function parseAllNotesRuns(raw) {
  if (raw === undefined || raw === "" || raw.startsWith("--")) {
    throw usageError("missing value for --runs", ALL_NOTES_USAGE);
  }
  const runs = Number(raw);
  if (!Number.isInteger(runs) || runs < MIN_RUN_COUNT) {
    throw usageError(`invalid run count "${raw}"`, ALL_NOTES_USAGE);
  }
  return runs;
};

/**
@param {readonly string[]} arguments_
@returns {{ readonly arguments_: readonly string[], readonly runs: number }}
*/
const extractAllNotesRuns = function extractAllNotesRuns(arguments_) {
  let runs = DEFAULT_ALL_NOTES_RUNS;
  /** @type {string[]} */
  const remaining = [];
  for (let index = 0; index < arguments_.length; index += 1) {
    if (arguments_[index] === "--runs") {
      runs = parseAllNotesRuns(arguments_[index + 1]);
      index += 1;
    } else {
      remaining.push(arguments_[index]);
    }
  }
  return { arguments_: remaining, runs };
};

/**
@param {ParsedOptions} options
@returns {void}
*/
const validateAllNotesOptions = function validateAllNotesOptions(options) {
  if (options.ui !== "solid" || options.mode !== "dev") {
    throw usageError(
      "all-notes benchmark supports only Solid dev",
      ALL_NOTES_USAGE,
    );
  }
  if (options.sizes.length !== 1 || options.sizes[0] !== ALL_NOTES_SIZE) {
    throw usageError(
      "all-notes benchmark supports only 5000 notes",
      ALL_NOTES_USAGE,
    );
  }
};

/**
@param {readonly string[]} arguments_
@param {string} root
@returns {{ readonly options: ParsedOptions & { readonly root: string }, readonly runs: number }}
*/
const parseAllNotesArguments = function parseAllNotesArguments(
  arguments_,
  root,
) {
  const extracted = extractAllNotesRuns(arguments_),
    options = parseArguments(
      [
        "--ui",
        "solid",
        "--mode",
        "dev",
        "--sizes",
        String(ALL_NOTES_SIZE),
        ...extracted.arguments_,
      ],
      root,
    );
  validateAllNotesOptions(options);
  return { options: { ...options, root }, runs: extracted.runs };
};

const runnerOptionsModule = {
  parseAllNotesArguments,
  parseArguments,
};

export default runnerOptionsModule;
