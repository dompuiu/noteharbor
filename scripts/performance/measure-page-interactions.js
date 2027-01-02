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
Measure opening the row actions menu and closing it with Escape.
@returns {Promise<{ readonly duration: number, readonly isClosed: boolean, readonly isOpen: boolean, readonly items: number }>}
*/
const measureActionsMenuInPage = async function measureActionsMenuInPage() {
  const button = document.querySelector(".row-menu-btn");
  if (!(button instanceof HTMLElement)) {
    throw new TypeError("row actions menu trigger is missing");
  }
  const started = performance.now();
  button.click();
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
  const menu = document.querySelector('[role="menu"]');
  let items = 0;
  if (menu !== null) {
    items = menu.querySelectorAll('[role="menuitem"]').length;
  }
  const duration = performance.now() - started;
  if (menu !== null) {
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
    );
  }
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
  const isClosed = document.querySelector('[role="menu"]') === null;
  return { duration, isClosed, isOpen: menu !== null, items };
};

/**
@param {{ readonly expected: number, readonly selector: string, readonly virtualSelector: string }} options
@returns {number | false}
*/
const waitForShowcaseCardsInPage = function waitForShowcaseCardsInPage({
  expected,
  selector,
  virtualSelector,
}) {
  const count = document.querySelectorAll(selector).length,
    isVirtual = document.querySelector(virtualSelector) !== null;
  if (count > 0 && count <= expected && (isVirtual || count === expected)) {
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

/** @param {string} selector @returns {Promise<void>} */
const startShowcaseDragInPage = async function startShowcaseDragInPage(
  selector,
) {
  const source = [...document.querySelectorAll(selector)].find(
    (cell) => cell instanceof HTMLElement,
  );
  if (source === undefined) {
    throw new Error("showcase drag source is missing");
  }
  const dataTransfer = new DataTransfer();
  source.dispatchEvent(
    new DragEvent("dragstart", {
      bubbles: true,
      cancelable: true,
      dataTransfer,
    }),
  );
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
};

/**
@param {{ readonly cellSelector: string, readonly steps: number }} options
@returns {Promise<void>}
*/
const moveShowcaseDragOverInPage = async function moveShowcaseDragOverInPage(
  options,
) {
  const cells = [...document.querySelectorAll(options.cellSelector)].filter(
    (cell) => cell instanceof HTMLElement,
  );
  if (cells.length < 2) {
    throw new Error("showcase drag targets are missing");
  }
  const TARGET_WINDOW = 8,
    TARGET_OFFSET = 2,
    LEFT_RATIO = 0.1,
    MIDDLE_RATIO = 0.5,
    dataTransfer = new DataTransfer();
  /** @param {number} index @returns {void} */
  const dispatchStep = function dispatchStep(index) {
    const target = cells[(index % TARGET_WINDOW) + TARGET_OFFSET] ?? cells[1],
      bounds = target.getBoundingClientRect();
    target.dispatchEvent(
      new DragEvent("dragover", {
        bubbles: true,
        cancelable: true,
        clientX: bounds.left + bounds.width * LEFT_RATIO,
        clientY: bounds.top + bounds.height * MIDDLE_RATIO,
        dataTransfer,
      }),
    );
  };
  /** @param {number} index @returns {Promise<void>} */
  const moveStep = async function moveStep(index) {
    if (index >= options.steps) {
      return;
    }
    dispatchStep(index);
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
    await moveStep(index + 1);
  };
  await moveStep(0);
};

/** @param {string} selector @returns {void} */
const endShowcaseDragInPage = function endShowcaseDragInPage(selector) {
  const source = [...document.querySelectorAll(selector)].find(
    (cell) => cell instanceof HTMLElement,
  );
  if (source instanceof HTMLElement) {
    source.dispatchEvent(new Event("dragend", { bubbles: true }));
  }
};

const measurePageInteractionsModule = {
  endShowcaseDragInPage,
  focusRowAtInPage,
  isDragRowSwappedInPage,
  measureActionsMenuInPage,
  moveShowcaseDragOverInPage,
  resetTableScrollInPage,
  selectionClickInPage,
  startShowcaseDragInPage,
  uncheckSelectionInPage,
  waitForShowcaseCardsInPage,
  waitForShowcaseImagesInPage,
};

export default measurePageInteractionsModule;
