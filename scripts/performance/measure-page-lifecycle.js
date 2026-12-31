// Functions injected into Chromium pages through Playwright.
//
// Each function is serialized on its own and runs with browser globals only,
// So page callbacks cannot call module helpers. Their shared state lives on
// `globalThis.__nhPerf` and `globalThis.__nhKeyTiming`.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Page callback payloads are plain browser data. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines -- Injected browser callbacks and observers stay in one serialized module. */
/* eslint-disable eslint/max-lines-per-function -- Browser-injected callbacks cannot call module helpers. */
/* eslint-disable eslint/max-statements -- Browser-injected callbacks list independent steps. */
/* eslint-disable unicorn-js/isolated-functions -- Callbacks run inside Chromium and use browser globals. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser callbacks close over page state. */

/** @typedef {import("./measure-types.js").PerfState} PerfState */
/** @typedef {import("./measure-types.js").PerfWindow} PerfWindow */
/** @typedef {import("./measure-types.js").KeyTimingState} KeyTimingState */
/** @typedef {import("./measure-types.js").KeyWindow} KeyWindow */
/** @typedef {import("./measure-types.js").SlideWindow} SlideWindow */
/** @typedef {{ duration: number }} PaintTimingEntry */

/** @returns {number} */
const readAttachedElementCountInPage =
  function readAttachedElementCountInPage() {
    return document.querySelectorAll("*").length;
  };

/** @returns {string} */
const readCurrentSlideImageSourceInPage =
  function readCurrentSlideImageSourceInPage() {
    const full = document.querySelector(".slide-plate-full");
    if (full instanceof HTMLImageElement) {
      return full.src;
    }
    const thumb = document.querySelector(".slide-plate-thumb");
    if (thumb instanceof HTMLImageElement) {
      return thumb.src;
    }
    return "";
  };

/** @returns {number} */
const readResourceTransferBytesInPage =
  function readResourceTransferBytesInPage() {
    let total = 0;
    for (const entry of performance.getEntries()) {
      if (entry instanceof PerformanceResourceTiming) {
        if (entry.transferSize > 0) {
          total += entry.transferSize;
        } else {
          total += entry.encodedBodySize;
        }
      }
    }
    return total;
  };

/**
@param {{ readonly selector: string, readonly steps: number }} options
@returns {Promise<void>}
*/
const scrollLongListInPage = async function scrollLongListInPage({
  selector,
  steps,
}) {
  const scroller = document.querySelector(selector);
  if (!(scroller instanceof HTMLElement)) {
    throw new TypeError("scroll container is missing");
  }
  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  if (maxScroll === 0 || steps <= 0) {
    return;
  }
  scroller.scrollTop = 0;
  const stepSize = maxScroll / steps;
  /** @type {Promise<void>} */
  const frame = new Promise((resolve) => {
    /** @param {number} index */
    const tick = function tick(index) {
      if (index >= steps) {
        scroller.scrollTop = maxScroll;
        requestAnimationFrame(() => {
          resolve();
        });
        return;
      }
      scroller.scrollTop = Math.min(
        maxScroll,
        Math.round(stepSize * (index + 1)),
      );
      requestAnimationFrame(() => {
        tick(index + 1);
      });
    };
    requestAnimationFrame(() => {
      tick(0);
    });
  });
  await frame;
};

/** @returns {void} */
const initializePerformanceState = function initializePerformanceState() {
  const state = { fcp: 0, lcp: [], longTasks: [] };
  Reflect.set(globalThis, "__nhPerf", state);
};

/** @returns {void} */
const observeLongTasks = function observeLongTasks() {
  const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
  if (state === undefined) {
    throw new Error("perf state is missing");
  }
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      state.longTasks.push({
        duration: entry.duration,
        startTime: entry.startTime,
      });
    }
  });
  observer.observe({ entryTypes: ["longtask"] });
};

/** @returns {void} */
const observePaints = function observePaints() {
  const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
  if (state === undefined) {
    throw new Error("perf state is missing");
  }
  const paintObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.name === "first-contentful-paint") {
        state.fcp = entry.startTime;
      }
    }
  });
  paintObserver.observe({ buffered: true, type: "paint" });
  const lcpObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      state.lcp.push({ startTime: entry.startTime });
    }
  });
  lcpObserver.observe({ buffered: true, type: "largest-contentful-paint" });
};

/** @returns {Promise<void>} */
const waitForPaintInPage = async function waitForPaintInPage() {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
};

/**
@param {number} expectedNotes
@returns {number | false}
*/
const waitForTableReadyInPage = function waitForTableReadyInPage(
  expectedNotes,
) {
  const rows = document.querySelectorAll(
      ".table-scroll-x tbody tr.table-row-link",
    ).length,
    footer = document.querySelector(".table-footer-summary")?.textContent ?? "";
  if (rows > 0 && footer.includes(`of ${expectedNotes} notes`)) {
    return performance.now();
  }
  return false;
};

/** @returns {boolean} */
const isThumbPreviewImageLoadedInPage =
  function isThumbPreviewImageLoadedInPage() {
    const image = document.querySelector(".table-thumb-preview.is-visible img");
    return image instanceof HTMLImageElement && image.complete;
  };

/** @returns {boolean} */
const areTableImagesLoadedInPage = function areTableImagesLoadedInPage() {
  const images = [...document.querySelectorAll("img.table-thumb")].filter(
    (image) => image instanceof HTMLImageElement,
  );
  return images.every((image) => image.complete);
};

/** @returns {PerfState} */
const readPerformanceStateInPage = function readPerformanceStateInPage() {
  const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
  if (state === undefined) {
    throw new Error("perf observers are missing");
  }
  return {
    fcp: state.fcp,
    lcp: state.lcp.map((entry) => ({ startTime: entry.startTime })),
    longTasks: state.longTasks.map((entry) => ({ ...entry })),
  };
};

/** @returns {void} */
const resetPerformanceStateInPage = function resetPerformanceStateInPage() {
  const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
  if (state === undefined) {
    throw new Error("perf observers are missing");
  }
  state.longTasks = [];
  state.lcp = [];
  state.fcp = 0;
};

/** @param {string} name @returns {void} */
const clearCommitsInPage = function clearCommitsInPage(name) {
  performance.clearMeasures(name);
};

/** @param {string} name @returns {readonly { readonly duration: number, readonly rows: number }[]} */
const readCommitsInPage = function readCommitsInPage(name) {
  /** @param {unknown} value @returns {value is { readonly rows: number }} */
  // eslint-disable-next-line unicorn/consistent-function-scoping -- Must stay inside the serialized page callback.
  const hasRowsDetail = function hasRowsDetail(value) {
    return (
      typeof value === "object" &&
      value !== null &&
      "rows" in value &&
      typeof value.rows === "number"
    );
  };
  const measures = performance
    .getEntriesByType("measure")
    .filter((entry) => entry.name === name);
  return measures.map((entry) => {
    const detail = /** @type {unknown} */ (Reflect.get(entry, "detail"));
    let rows = 0;
    if (hasRowsDetail(detail)) {
      ({ rows } = detail);
    }
    return { duration: entry.duration, rows };
  });
};

/**
@param {{ readonly duration: number, readonly scrollSelector: string, readonly step: number }} options
@returns {Promise<{ readonly elapsedMs: number, readonly intervals: readonly number[] }>}
*/
const collectScrollRawInPage = async function collectScrollRawInPage({
  duration,
  scrollSelector,
  step,
}) {
  const found = document.querySelector(scrollSelector);
  if (!(found instanceof HTMLElement)) {
    throw new TypeError("scroll container is missing");
  }
  found.scrollTop = 0;
  /** @type {number[]} */
  const intervals = [];
  /** @type {number} */
  let last = performance.now();
  const start = last;
  /** @type {Promise<void>} */
  const frame = new Promise((resolve) => {
    /** @param {number} now */
    const tick = function tick(now) {
      intervals.push(now - last);
      last = now;
      found.scrollTop += step;
      if (now - start < duration) {
        requestAnimationFrame(tick);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });
  await frame;
  return { elapsedMs: performance.now() - start, intervals };
};

/** @returns {void} */
const installKeyTimingInPage = function installKeyTimingInPage() {
  const target = /** @type {KeyWindow} */ (globalThis);
  if (target.__nhKeyTiming !== undefined) {
    return;
  }
  /** @type {KeyTimingState} */
  const state = { events: [] };
  Reflect.set(globalThis, "__nhKeyTiming", state);
  document.addEventListener(
    "keydown",
    (event) => {
      const started = performance.now();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          state.events.push({
            duration: performance.now() - started,
            key: event.key,
          });
        });
      });
    },
    { capture: true },
  );
};

/** @returns {void} */
const installSlideTimingInPage = function installSlideTimingInPage() {
  const target = /** @type {SlideWindow} */ (globalThis);
  if (target.__nhSlideTiming !== undefined) {
    return;
  }
  /**
  @param {Element | null} element
  @returns {string}
  */
  // eslint-disable-next-line unicorn/consistent-function-scoping -- Runs inside the serialized browser callback.
  const sourceOf = function sourceOf(element) {
      if (element instanceof HTMLImageElement) {
        return element.getAttribute("src") ?? "";
      }
      return "";
    },
    readDisplaySource = function readDisplaySource() {
      return `${sourceOf(document.querySelector(".slide-plate-thumb"))}|${sourceOf(document.querySelector(".slide-plate-full"))}`;
    };
  /** @type {KeyTimingState} */
  const state = { events: [] };
  Reflect.set(globalThis, "__nhSlideTiming", state);
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "ArrowRight") {
        return;
      }
      const started = performance.now(),
        { key } = event,
        initialSource = readDisplaySource();
      let frames = 0;
      // eslint-disable-next-line eslint/no-magic-numbers -- Twenty frames covers a missing slide change before giving up.
      const frameLimit = 20;
      const record = function record() {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              state.events.push({ duration: performance.now() - started, key });
            });
          });
        },
        check = function check() {
          const nextSource = readDisplaySource();
          if (nextSource !== initialSource) {
            record();
            return;
          }
          if (frames >= frameLimit) {
            return;
          }
          frames += 1;
          requestAnimationFrame(check);
        };
      requestAnimationFrame(check);
    },
    { capture: true },
  );
};

/** @returns {void} */
const resetSlideTimingInPage = function resetSlideTimingInPage() {
  const state = /** @type {SlideWindow} */ (globalThis).__nhSlideTiming;
  if (state === undefined) {
    throw new Error("slide timing listener is missing");
  }
  state.events = [];
};

/** @returns {boolean} */
const hasSlideTimingEventInPage = function hasSlideTimingEventInPage() {
  const state = /** @type {SlideWindow} */ (globalThis).__nhSlideTiming;
  return state !== undefined && state.events.length > 0;
};

/** @returns {number} */
const readFirstSlideTimingDurationInPage =
  function readFirstSlideTimingDurationInPage() {
    const state = /** @type {SlideWindow} */ (globalThis).__nhSlideTiming;
    return state?.events[0]?.duration ?? 0;
  };

/** @returns {void} */
const resetKeyTimingInPage = function resetKeyTimingInPage() {
  const state = /** @type {KeyWindow} */ (globalThis).__nhKeyTiming;
  if (state === undefined) {
    throw new Error("key timing listener is missing");
  }
  state.events = [];
};

/** @returns {boolean} */
const hasKeyTimingEventInPage = function hasKeyTimingEventInPage() {
  const state = /** @type {KeyWindow} */ (globalThis).__nhKeyTiming;
  return state !== undefined && state.events.length > 0;
};

/** @returns {number} */
const readFirstKeyDurationInPage = function readFirstKeyDurationInPage() {
  const state = /** @type {KeyWindow} */ (globalThis).__nhKeyTiming;
  return state?.events[0]?.duration ?? 0;
};

/**
@param {{ readonly maxWaitMs: number, readonly pollMs: number, readonly quietMs: number }} options
@returns {Promise<PerfState>}
*/
const settleQuietInPage = async function settleQuietInPage({
  maxWaitMs,
  pollMs,
  quietMs,
}) {
  const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
  if (state === undefined) {
    throw new Error("perf observers are missing");
  }
  const started = performance.now();
  const snapshot = function snapshot() {
    return {
      fcp: state.fcp,
      lcp: state.lcp.map((entry) => ({ startTime: entry.startTime })),
      longTasks: state.longTasks.map((entry) => ({ ...entry })),
    };
  };
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      const now = performance.now();
      let latest = started;
      for (const task of state.longTasks) {
        latest = Math.max(latest, task.startTime + task.duration);
      }
      if (now - latest < quietMs && now - started < maxWaitMs) {
        return;
      }
      clearInterval(timer);
      resolve(snapshot());
    }, pollMs);
  });
};

const measurePageLifecycleModule = {
  areTableImagesLoadedInPage,
  clearCommitsInPage,
  collectScrollRawInPage,
  hasKeyTimingEventInPage,
  hasSlideTimingEventInPage,
  initializePerformanceState,
  installKeyTimingInPage,
  installSlideTimingInPage,
  isThumbPreviewImageLoadedInPage,
  observeLongTasks,
  observePaints,
  readAttachedElementCountInPage,
  readCommitsInPage,
  readCurrentSlideImageSourceInPage,
  readFirstKeyDurationInPage,
  readFirstSlideTimingDurationInPage,
  readPerformanceStateInPage,
  readResourceTransferBytesInPage,
  resetKeyTimingInPage,
  resetPerformanceStateInPage,
  resetSlideTimingInPage,
  scrollLongListInPage,
  settleQuietInPage,
  waitForPaintInPage,
  waitForTableReadyInPage,
};

export default measurePageLifecycleModule;
