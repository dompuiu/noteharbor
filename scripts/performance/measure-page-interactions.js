// Interaction and stable-state browser callbacks injected by Playwright.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Page callback payloads are plain browser data. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines-per-function -- Browser-injected callbacks cannot call module helpers. */
/* eslint-disable eslint/max-statements -- Browser-injected callbacks list independent steps. */
/* eslint-disable unicorn-js/isolated-functions -- Callbacks run inside Chromium and use browser globals. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser callbacks close over page state. */

/** @typedef {import("./measure-types.js").PerfState} PerfState */
/** @typedef {import("./measure-types.js").PerfWindow} PerfWindow */

/**
@param {string} label
@returns {Promise<{ readonly checked: boolean, readonly duration: number }>}
*/
const selectionClickInPage = async function selectionClickInPage(label) {
  const input = document.querySelector(
    `input[aria-label="${CSS.escape(label)}"]`,
  );
  if (!(input instanceof HTMLInputElement)) {
    throw new TypeError("selection checkbox is missing");
  }
  const started = performance.now();
  input.click();
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
  return {
    checked: input.checked,
    duration: performance.now() - started,
  };
};

/** @param {string} label @returns {void} */
const uncheckSelectionInPage = function uncheckSelectionInPage(label) {
  const input = document.querySelector(
    `input[aria-label="${CSS.escape(label)}"]`,
  );
  if (input instanceof HTMLInputElement) {
    input.click();
  }
};

/** @param {number} rowIndex @returns {void} */
const focusRowAtInPage = function focusRowAtInPage(rowIndex) {
  const row = document.querySelectorAll(
    ".table-scroll-x tbody tr.table-row-link",
  )[rowIndex];
  if (row instanceof HTMLElement) {
    row.focus();
  }
};

/**
@param {{ readonly first: string, readonly second: string }} labels
@returns {boolean}
*/
const isDragRowSwappedInPage = function isDragRowSwappedInPage({
  first,
  second,
}) {
  const row = document.querySelector(".table-scroll-x tbody tr.table-row-link");
  return (
    row?.textContent !== undefined &&
    row.textContent.includes(second) &&
    !row.textContent.includes(first)
  );
};

/** @returns {void} */
const resetTableScrollInPage = function resetTableScrollInPage() {
  const scroller = document.querySelector(".table-scroll-x");
  if (scroller !== null) {
    scroller.scrollTop = 0;
  }
};

/**
@param {{ readonly expected: number, readonly selector: string }} options
@returns {number | false}
*/
const waitForShowcaseCardsInPage = function waitForShowcaseCardsInPage({
  expected,
  selector,
}) {
  if (document.querySelectorAll(selector).length === expected) {
    return performance.now();
  }
  return false;
};

/** @param {string} selector @returns {boolean} */
const waitForShowcaseImagesInPage = function waitForShowcaseImagesInPage(
  selector,
) {
  const images = [...document.querySelectorAll(`${selector} img`)].filter(
    (image) => image instanceof HTMLImageElement,
  );
  return images.length > 0 && images.every((image) => image.complete);
};

const measurePageInteractionsModule = {
  focusRowAtInPage,
  isDragRowSwappedInPage,
  resetTableScrollInPage,
  selectionClickInPage,
  uncheckSelectionInPage,
  waitForShowcaseCardsInPage,
  waitForShowcaseImagesInPage,
};

export default measurePageInteractionsModule;
