// Shared JSDoc types for the benchmark runner modules.

/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./metrics.js").ResultMap} ResultMap */
/** @typedef {import("playwright").Browser} Browser */
/** @typedef {{ readonly environment?: Readonly<Record<string, unknown>>, readonly fixtures: ResultMap }} BaselineFile */
/** @typedef {{ readonly baselinePath: string, readonly root: string, readonly shouldSkipBuild: boolean, readonly shouldUpdateBaseline: boolean, readonly sizes: readonly number[], readonly throttleRate: number }} RunnerOptions */
/** @typedef {{ readonly baselinePath: string, readonly shouldSkipBuild: boolean, readonly shouldUpdateBaseline: boolean, readonly sizes: readonly number[], readonly throttleRate: number }} ParsedOptions */
/** @typedef {{ readonly baselinePath?: string, readonly shouldSkipBuild?: boolean, readonly shouldUpdateBaseline?: boolean, readonly sizes?: readonly number[], readonly throttleRate?: number }} OptionUpdate */

const runnerTypesModule = {};

export default runnerTypesModule;
