// Shared JSDoc types for the benchmark runner modules.

/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./metrics.js").ResultMap} ResultMap */
/** @typedef {import("playwright").Browser} Browser */
/** @typedef {"dev" | "prod"} ModeName */
/** @typedef {"dev" | "prod" | "both"} ModeChoice */
/** @typedef {"react" | "solid"} UiName */
/** @typedef {"react" | "solid" | "both"} UiChoice */
/** @typedef {{ readonly error?: string, readonly metrics?: MetricRecord, readonly name: string }} PhaseResult */
/** @typedef {{ readonly error?: string, readonly name: string }} PhaseStatus */
/** @typedef {{ readonly error?: string, readonly metrics: MetricRecord, readonly phases: readonly PhaseStatus[] }} RunResult */
/** @typedef {Readonly<Partial<Record<string, Readonly<Partial<Record<string, Readonly<Record<string, RunResult | undefined>>>>>>>>} RunTree */
/** @typedef {{ readonly delta: import("./metrics.js").MetricDelta, readonly outcome: import("./metrics.js").ComparisonOutcome, readonly react: number, readonly solid: number }} ComparisonMetric */
/** @typedef {{ readonly metrics: Readonly<Record<string, ComparisonMetric>>, readonly missing: { readonly react: readonly string[], readonly solid: readonly string[] } }} Comparison */
/** @typedef {Readonly<Partial<Record<string, Readonly<Partial<Record<string, Comparison>>>>>>} ComparisonTree */
/** @typedef {{ readonly comparisons: ComparisonTree, readonly environment: Readonly<Record<string, unknown>>, readonly failures: readonly string[], readonly runs: RunTree }} ComparisonArtifact */
/** @typedef {{ readonly environment?: Readonly<Record<string, unknown>>, readonly fixtures: ResultMap }} BaselineFile */
/** @typedef {{ readonly baselinePath: string, readonly mode: ModeChoice, readonly root: string, readonly shouldSkipBuild: boolean, readonly shouldUpdateBaseline: boolean, readonly sizes: readonly number[], readonly throttleRate: number, readonly ui: UiChoice }} RunnerOptions */
/** @typedef {{ readonly baselinePath: string, readonly mode: ModeChoice, readonly shouldSkipBuild: boolean, readonly shouldUpdateBaseline: boolean, readonly sizes: readonly number[], readonly throttleRate: number, readonly ui: UiChoice }} ParsedOptions */
/** @typedef {{ readonly baselinePath?: string, readonly mode?: ModeChoice, readonly shouldSkipBuild?: boolean, readonly shouldUpdateBaseline?: boolean, readonly sizes?: readonly number[], readonly throttleRate?: number, readonly ui?: UiChoice }} OptionUpdate */

const runnerTypesModule = {};

export default runnerTypesModule;
