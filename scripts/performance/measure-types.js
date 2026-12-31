// JSDoc types shared by the browser measurement modules.

/** @typedef {import("playwright").Browser} Browser */
/** @typedef {import("playwright").BrowserContext} BrowserContext */
/** @typedef {import("playwright").CDPSession} CdpSession */
/** @typedef {import("playwright").Page} Page */
/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {{ readonly duration: number, readonly startTime: number }} LongTaskEntry */
/** @typedef {{ readonly startTime: number }} PaintEntry */
/** @typedef {{ fcp: number, lcp: PaintEntry[], longTasks: LongTaskEntry[] }} PerfState */
/** @typedef {typeof globalThis & { readonly __nhPerf?: PerfState }} PerfWindow */
/** @typedef {{ events: { duration: number, key: string }[] }} KeyTimingState */
/** @typedef {typeof globalThis & { readonly __nhKeyTiming?: KeyTimingState }} KeyWindow */
/** @typedef {typeof globalThis & { readonly __nhSlideTiming?: KeyTimingState }} SlideWindow */
/** @typedef {{ readonly duration: number, readonly rows: number }} CommitSample */
/** @typedef {{ readonly attachedElements: number, readonly cdpNodes: number, readonly harnessHeapMb: number, readonly retainedHeapMb: number }} HeapSample */
/** @typedef {{ readonly attachedElements: number, readonly retainedHeapMb: number }} RetainedHeapSample */
/** @typedef {{ readonly elapsedMs: number, readonly intervals: readonly number[] }} ScrollRaw */
/** @typedef {{ readonly droppedFrameRatio: number, readonly fps: number, readonly frameP95Ms: number, readonly frames: number }} ScrollSummary */
/** @typedef {{ readonly baseUrl: string, readonly browser: Browser, readonly plan: FixturePlan, readonly throttleRate: number }} FixtureMeasureOptions */
/** @typedef {{ readonly cdp: CdpSession, readonly imageRequests: string[], readonly page: Page }} MeasuredPage */

const measureTypesModule = {};

export default measureTypesModule;
