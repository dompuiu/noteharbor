import domTypeGuards from "./dom-guards";

const ROW_ESTIMATESolid = 64,
  PREVIEW_MARGINSolid = 8,
  DEFAULT_VISIBLE_ROWSSolid = 5,
  pageHeightForSolid = function pageHeightForSolid(
    shellSolid: LockedHTMLDivElement | null | undefined,
  ): number {
    const heightSolid = shellSolid?.clientHeight;
    if (heightSolid !== undefined && heightSolid > 0) {
      return heightSolid;
    }
    return ROW_ESTIMATESolid * DEFAULT_VISIBLE_ROWSSolid;
  },
  observePreviewResizeSolid = function observePreviewResizeSolid(
    shellSolid: LockedHTMLDivElement | null,
    callbackSolid: () => void,
  ): ResizeObserver | undefined {
    if (!shellSolid || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observerSolid = new ResizeObserver(callbackSolid);
    observerSolid.observe(domTypeGuards.requireElement(shellSolid));
    return observerSolid;
  },
  stepDirectionSolid = function stepDirectionSolid(
    offsetSolid: number,
  ): 1 | -1 {
    if (offsetSolid > 0) {
      return 1;
    }
    return -1;
  },
  moveBaseIndexSolid = function moveBaseIndexSolid(
    currentIndexSolid: number,
    offsetSolid: number,
  ): number {
    if (currentIndexSolid !== -1) {
      return currentIndexSolid;
    }

    if (offsetSolid > 0) {
      return -1;
    }
    return 0;
  },
  pageBaseIndexSolid = function pageBaseIndexSolid(
    currentIndexSolid: number,
  ): number {
    if (currentIndexSolid !== -1) {
      return currentIndexSolid;
    }
    return 0;
  },
  pageSizeForSolid = function pageSizeForSolid(
    shellSolid: LockedHTMLDivElement | null | undefined,
  ): number {
    return Math.max(
      1,
      Math.floor(pageHeightForSolid(shellSolid) / ROW_ESTIMATESolid),
    );
  },
  isRowCheckboxTargetSolid = function isRowCheckboxTargetSolid(
    targetSolid: LockedEventTarget | null,
  ): targetSolid is HTMLInputElement {
    if (!(targetSolid instanceof HTMLInputElement)) {
      return false;
    }

    return (
      targetSolid.type === "checkbox" &&
      targetSolid.closest(".showcase-note-row") !== null
    );
  },
  handleRowEnterSolid = function handleRowEnterSolid(
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
    targetSolid: LockedHTMLInputElement,
  ): void {
    if (eventSolid.key !== "Enter") {
      return;
    }

    // Space is the native checkbox toggle; Enter is offered as the same
    // Action so the list needs no modifier to pick a note.
    eventSolid.preventDefault();

    if (!targetSolid.disabled) {
      targetSolid.click();
    }
  },
  showcasePickerListHelpersModuleSolid = {
    PREVIEW_MARGIN: PREVIEW_MARGINSolid,
    ROW_ESTIMATE: ROW_ESTIMATESolid,
    handleRowEnter: handleRowEnterSolid,
    isRowCheckboxTarget: isRowCheckboxTargetSolid,
    moveBaseIndex: moveBaseIndexSolid,
    observePreviewResize: observePreviewResizeSolid,
    pageBaseIndex: pageBaseIndexSolid,
    pageSizeFor: pageSizeForSolid,
    stepDirection: stepDirectionSolid,
  };

export default showcasePickerListHelpersModuleSolid;
