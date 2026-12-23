import domTypeGuards from "./dom-guards";

const ROW_ESTIMATE = 64,
  PREVIEW_MARGIN = 8,
  DEFAULT_VISIBLE_ROWS = 5,
  pageHeightFor = function pageHeightFor(
    shell: LockedHTMLDivElement | null | undefined,
  ): number {
    const height = shell?.clientHeight;
    if (height !== undefined && height > 0) {
      return height;
    }
    return ROW_ESTIMATE * DEFAULT_VISIBLE_ROWS;
  },
  observePreviewResize = function observePreviewResize(
    shell: LockedHTMLDivElement | null,
    callback: () => void,
  ): ResizeObserver | undefined {
    if (!shell || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(callback);
    observer.observe(domTypeGuards.requireElement(shell));
    return observer;
  },
  stepDirection = function stepDirection(offset: number): 1 | -1 {
    if (offset > 0) {
      return 1;
    }
    return -1;
  },
  moveBaseIndex = function moveBaseIndex(
    currentIndex: number,
    offset: number,
  ): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }

    if (offset > 0) {
      return -1;
    }
    return 0;
  },
  pageBaseIndex = function pageBaseIndex(currentIndex: number): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }
    return 0;
  },
  pageSizeFor = function pageSizeFor(
    shell: LockedHTMLDivElement | null | undefined,
  ): number {
    return Math.max(1, Math.floor(pageHeightFor(shell) / ROW_ESTIMATE));
  },
  isRowCheckboxTarget = function isRowCheckboxTarget(
    target: LockedEventTarget | null,
  ): target is HTMLInputElement {
    if (!(target instanceof HTMLInputElement)) {
      return false;
    }

    return (
      target.type === "checkbox" &&
      target.closest(".showcase-note-row") !== null
    );
  },
  handleRowEnter = function handleRowEnter(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    target: LockedHTMLInputElement,
  ): void {
    if (event.key !== "Enter") {
      return;
    }

    // Space is the native checkbox toggle; Enter is offered as the same
    // Action so the list needs no modifier to pick a note.
    event.preventDefault();

    if (!target.disabled) {
      target.click();
    }
  },
  showcasePickerListHelpersModule = {
    PREVIEW_MARGIN,
    ROW_ESTIMATE,
    handleRowEnter,
    isRowCheckboxTarget,
    moveBaseIndex,
    observePreviewResize,
    pageBaseIndex,
    pageSizeFor,
    stepDirection,
  };

export default showcasePickerListHelpersModule;
