// Parse command-line options for the real-browser benchmark runner.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import nodePath from "node:path";

import planModule from "./plan.js";

/** @typedef {import("./runner-types.js").ParsedOptions} ParsedOptions */
/** @typedef {import("./runner-types.js").OptionUpdate} OptionUpdate */

const { resolve } = nodePath,
  { FIXTURE_SIZES } = planModule,
  BASELINE_DEFAULT = nodePath.join("docs", "performance-baseline.json"),
  DEFAULT_THROTTLE_RATE = 4,
  MIN_THROTTLE_RATE = 1,
  EXIT_USAGE = 2,
  THROTTLE_ENV = "NOTE_HARBOR_BENCH_THROTTLE",
  USAGE =
    "usage: pnpm benchmark [-- --sizes 5000,20000] [-- --update-baseline] [-- --baseline path] [-- --skip-build] [-- --throttle n]";

/**
@param {string} message
@returns {Error & { readonly exitCode: number }}
*/
const usageError = function usageError(message) {
  return Object.assign(new Error(`${message}\n${USAGE}`), {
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
  switch (argument) {
    case "--baseline": {
      return { baselinePath: resolve(root, nextArgument) };
    }
    case "--sizes": {
      return { sizes: parseSizes(nextArgument) };
    }
    case "--throttle": {
      return { throttleRate: parseThrottle(nextArgument) };
    }
    default: {
      throw usageError(`unknown option "${argument}"`);
    }
  }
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
  return ["--baseline", "--sizes", "--throttle"].includes(argument);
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
    baselinePath: resolve(root, BASELINE_DEFAULT),
    shouldSkipBuild: false,
    shouldUpdateBaseline: false,
    sizes: FIXTURE_SIZES,
    throttleRate: parseThrottle(
      process.env[THROTTLE_ENV] ?? String(DEFAULT_THROTTLE_RATE),
    ),
  };
};

/**
@param {readonly string[]} arguments_
@param {string} root
@returns {ParsedOptions}
*/
const parseArguments = function parseArguments(arguments_, root) {
  const options = defaultOptions(root),
    context = { arguments_, root };
  for (let index = 0; index < arguments_.length; index += 1) {
    const step = optionStep(context, index, arguments_[index]);
    ({ index } = step);
    Object.assign(options, step.update);
  }
  return options;
};

const runnerOptionsModule = {
  parseArguments,
};

export default runnerOptionsModule;
