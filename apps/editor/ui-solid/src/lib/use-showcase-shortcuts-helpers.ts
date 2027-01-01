import showcaseGridFocusModule, {
  type ShowcaseCardStop,
} from "./showcase-grid-focus";
import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import editableElementModule from "./editable-element";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

type CardShortcut =
  | "next"
  | "previous"
  | "first"
  | "last"
  | "page-forward"
  | "page-back"
  | "add"
  | "escape";

// The canvas's key map as one table: the order of the checks is the shortcut
// Precedence, so the walk, the page jumps, the add key and Escape cannot
// Disagree with the help sheet.
const { findNodeById: findNodeByIdSolid } = showcaseScreenModule,
  {
    listShowcaseStops: listShowcaseStopsSolid,
    stopIndexForCard: stopIndexForCardSolid,
  } = showcaseGridFocusModule,
  { findParentId: findParentIdSolid } = showcaseTreeModule,
  {
    hasOwnTextEntry: hasOwnTextEntrySolid,
    isEditableElement: isEditableElementSolid,
  } = editableElementModule,
  cardShortcutByKeySolid = new Map<string, CardShortcut>([
    ["ArrowDown", "next"],
    ["ArrowLeft", "previous"],
    ["ArrowRight", "next"],
    ["ArrowUp", "previous"],
    ["End", "last"],
    ["Escape", "escape"],
    ["Home", "first"],
    ["PageDown", "page-forward"],
    ["PageUp", "page-back"],
    ["a", "add"],
    ["h", "previous"],
    ["j", "next"],
    ["k", "previous"],
    ["l", "next"],
  ]),
  cardShortcutSolid = function cardShortcutSolid(
    eventSolid: LockedDOMKeyboardEvent,
  ): CardShortcut | undefined {
    return cardShortcutByKeySolid.get(eventSolid.key);
  },
  pagePitchSolid = function pagePitchSolid(
    topsSolid: readonly number[],
    rectsSolid: readonly LockedDOMRect[],
  ): number {
    if (topsSolid.length > 1) {
      return topsSolid[1] - topsSolid[0];
    }
    return rectsSolid[0].height;
  },
  pageRowsPerPageSolid = function pageRowsPerPageSolid(
    pitchSolid: number,
  ): number {
    const viewportSolid = window.innerHeight || 0;

    if (pitchSolid > 0 && viewportSolid > 0) {
      return Math.max(1, Math.floor(viewportSolid / pitchSolid));
    }
    return 1;
  },
  pageColumnsSolid = function pageColumnsSolid(
    rectsSolid: readonly LockedDOMRect[],
  ): number {
    const firstTopSolid = rectsSolid[0].top;
    return (
      rectsSolid.filter(
        (rectSolid) => Math.abs(rectSolid.top - firstTopSolid) < 1,
      ).length || 1
    );
  },
  sortedTopsSolid = function sortedTopsSolid(
    rectsSolid: readonly LockedDOMRect[],
  ): number[] {
    const topsSolid = [
      ...new Set(rectsSolid.map((rectSolid) => Math.round(rectSolid.top))),
    ];
    topsSolid.sort((leftSolid, rightSolid) => leftSolid - rightSolid);
    return topsSolid;
  },
  pageStepSolid = function pageStepSolid(
    cardsSolid: readonly LockedHTMLElement[],
  ): number {
    if (cardsSolid.length < 2) {
      return 1;
    }

    const rectsSolid = cardsSolid.map((cardSolid) =>
        cardSolid.getBoundingClientRect(),
      ),
      columnsSolid = pageColumnsSolid(rectsSolid),
      topsSolid = sortedTopsSolid(rectsSolid);

    return Math.max(
      1,
      pageRowsPerPageSolid(pagePitchSolid(topsSolid, rectsSolid)) *
        columnsSolid,
    );
  },
  stopElementsSolid = function stopElementsSolid(
    stopsSolid: readonly ShowcaseCardStop[],
  ): LockedHTMLElement[] {
    const elementsSolid: LockedHTMLElement[] = [];
    for (const entrySolid of stopsSolid) {
      if (entrySolid.element) {
        elementsSolid.push(entrySolid.element);
      }
    }
    return elementsSolid;
  },
  pageStepForStopsSolid = function pageStepForStopsSolid(
    stopsSolid: readonly ShowcaseCardStop[],
    indexSolid: number,
  ): number {
    const stopSolid = stopsSolid.at(indexSolid),
      controllerStepSolid = stopSolid?.controller?.pageStep();
    if (controllerStepSolid !== undefined) {
      return controllerStepSolid;
    }
    return pageStepSolid(stopElementsSolid(stopsSolid));
  },
  cardFocusBaseIndexSolid = function cardFocusBaseIndexSolid(
    currentIndexSolid: number,
    offsetSolid: number,
  ): number {
    if (currentIndexSolid >= 0) {
      return currentIndexSolid;
    }

    if (offsetSolid > 0) {
      return -1;
    }
    return 0;
  },
  cardNodeIdSolid = function cardNodeIdSolid(
    cardSolid: LockedHTMLElement | undefined,
  ): number | undefined {
    const rawNodeIdSolid = cardSolid?.dataset.showcaseNodeId;

    if (rawNodeIdSolid === undefined) {
      return undefined;
    }
    return Number(rawNodeIdSolid);
  },
  cardNodeSolid = function cardNodeSolid(
    cardSolid: LockedHTMLElement | undefined,
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode | undefined {
    const nodeIdSolid = cardNodeIdSolid(cardSolid);

    if (nodeIdSolid === undefined || !Number.isInteger(nodeIdSolid)) {
      return undefined;
    }
    return findNodeByIdSolid(nodesSolid, nodeIdSolid);
  },
  parentNodeForSolid = function parentNodeForSolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode | undefined {
    if (!nodeSolid) {
      return undefined;
    }

    const parentIdSolid = findParentIdSolid(nodesSolid, nodeSolid.id);

    if (parentIdSolid === undefined) {
      return undefined;
    }
    return findNodeByIdSolid(nodesSolid, parentIdSolid);
  },
  isSidebarTargetSolid = function isSidebarTargetSolid(
    target: unknown,
  ): boolean {
    return target instanceof Element && target.closest("#app-sidebar") !== null;
  },
  isNonTextEscapeSolid = function isNonTextEscapeSolid(
    eventSolid: LockedDOMKeyboardEvent,
    targetSolid: unknown,
  ): boolean {
    return (
      eventSolid.key === "Escape" &&
      targetSolid instanceof HTMLElement &&
      !hasOwnTextEntrySolid(targetSolid)
    );
  },
  isShowcaseShortcutEventSolid = function isShowcaseShortcutEventSolid(
    eventSolid: LockedDOMKeyboardEvent,
    isEnabledSolid: boolean,
  ): boolean {
    const targetSolid = eventSolid.target;
    return (
      isEnabledSolid &&
      (!isEditableElementSolid(targetSolid) ||
        isNonTextEscapeSolid(eventSolid, targetSolid)) &&
      !isSidebarTargetSolid(targetSolid) &&
      !eventSolid.metaKey &&
      !eventSolid.ctrlKey &&
      !eventSolid.altKey
    );
  },
  cardStopsForSolid = function cardStopsForSolid(
    rootSolid: LockedElement | null | undefined,
  ): readonly ShowcaseCardStop[] {
    if (!rootSolid) {
      return [];
    }
    return listShowcaseStopsSolid(domTypeGuards.requireElement(rootSolid));
  },
  stopIndexForActiveSolid = function stopIndexForActiveSolid(
    stopsSolid: readonly ShowcaseCardStop[],
    activeCardSolid: LockedHTMLElement | undefined,
  ): number {
    return stopIndexForCardSolid(stopsSolid, activeCardSolid);
  },
  useShowcaseShortcutsHelpersModuleSolid = {
    cardFocusBaseIndex: cardFocusBaseIndexSolid,
    cardNode: cardNodeSolid,
    cardShortcut: cardShortcutSolid,
    cardStopsFor: cardStopsForSolid,
    isShowcaseShortcutEvent: isShowcaseShortcutEventSolid,
    pageStep: pageStepSolid,
    pageStepForStops: pageStepForStopsSolid,
    parentNodeFor: parentNodeForSolid,
    stopIndexForActive: stopIndexForActiveSolid,
  };

export default useShowcaseShortcutsHelpersModuleSolid;
