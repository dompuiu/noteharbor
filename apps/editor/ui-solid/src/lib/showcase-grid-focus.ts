// Focus registry for the virtualized Showcase grids. A virtual grid owns the
// Card stops inside its item list even when a row is scrolled out of the DOM.
// The shortcut walker and the focus restore helpers read this registry to
// Reveal an off-screen card before focusing it.

import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";

interface FocusController {
  readonly pageStep: () => number;
  readonly readItems: () => readonly DomainTypes.ShowcaseNode[];
  readonly revealIndex: (indexSolid: number) => boolean;
  readonly revealNode: (nodeIdSolid: number, selectorSolid?: string) => boolean;
}

interface ShowcaseCardStop {
  readonly controller: FocusController | undefined;
  readonly element: LockedHTMLElement | undefined;
  readonly focus: () => void;
  readonly nodeId: number | undefined;
}

const VIRTUAL_GRID_SELECTORSolid = '[data-showcase-virtual-grid="true"]',
  SHOWCASE_STOP_SELECTORSolid = ".showcase-card, .showcase-ghost-add",
  NODE_ID_SELECTOR_PATTERNSolid = /\[data-showcase-node-id="(?<id>\d+)"\]/,
  controllersByGridSolid = new WeakMap<LockedHTMLElement, FocusController>(),
  finiteNumberOrUndefinedSolid = function finiteNumberOrUndefinedSolid(
    rawSolid: string | undefined,
  ): number | undefined {
    if (rawSolid === undefined || rawSolid === "") {
      return undefined;
    }
    const valueSolid = Number(rawSolid);
    if (Number.isFinite(valueSolid)) {
      return valueSolid;
    }
    return undefined;
  },
  parseShowcaseNodeIdSelectorSolid = function parseShowcaseNodeIdSelectorSolid(
    selectorSolid: string,
  ): number | undefined {
    return finiteNumberOrUndefinedSolid(
      NODE_ID_SELECTOR_PATTERNSolid.exec(selectorSolid)?.groups?.id,
    );
  },
  nodeIdOfSolid = function nodeIdOfSolid(
    elementSolid: LockedHTMLElement,
  ): number | undefined {
    return finiteNumberOrUndefinedSolid(elementSolid.dataset.showcaseNodeId);
  },
  directStopSolid = function directStopSolid(
    elementSolid: LockedHTMLElement,
  ): ShowcaseCardStop {
    return {
      controller: undefined,
      element: elementSolid,
      focus: (): void => {
        elementSolid.focus();
      },
      nodeId: nodeIdOfSolid(elementSolid),
    };
  },
  virtualCardStopSolid = function virtualCardStopSolid(
    controllerSolid: FocusController,
    nodeIdSolid: number,
    indexSolid: number,
  ): ShowcaseCardStop {
    return {
      controller: controllerSolid,
      element: undefined,
      focus: (): void => {
        void controllerSolid.revealIndex(indexSolid);
      },
      nodeId: nodeIdSolid,
    };
  },
  virtualStopsForControllerSolid = function virtualStopsForControllerSolid(
    controllerSolid: FocusController,
    gridElementSolid: LockedHTMLElement,
  ): ShowcaseCardStop[] {
    const stopsSolid = controllerSolid
        .readItems()
        .map((itemSolid, indexSolid) =>
          virtualCardStopSolid(controllerSolid, itemSolid.id, indexSolid),
        ),
      addSolid = gridElementSolid.querySelector<HTMLElement>(
        ".showcase-ghost-add",
      );
    if (addSolid) {
      stopsSolid.push(directStopSolid(addSolid));
    }
    return stopsSolid;
  },
  virtualStopsForSolid = function virtualStopsForSolid(
    gridElementSolid: LockedHTMLElement,
  ): ShowcaseCardStop[] {
    const controllerSolid = controllersByGridSolid.get(gridElementSolid);
    if (!controllerSolid) {
      return [];
    }
    return virtualStopsForControllerSolid(controllerSolid, gridElementSolid);
  },
  stopsForCandidateSolid = function stopsForCandidateSolid(
    candidateSolid: LockedElement,
  ): readonly ShowcaseCardStop[] {
    if (!(candidateSolid instanceof HTMLElement)) {
      return [];
    }
    if (candidateSolid.matches(VIRTUAL_GRID_SELECTORSolid)) {
      return virtualStopsForSolid(candidateSolid);
    }
    if (candidateSolid.closest(VIRTUAL_GRID_SELECTORSolid) !== null) {
      return [];
    }
    return [directStopSolid(candidateSolid)];
  },
  listShowcaseStopsSolid = function listShowcaseStopsSolid(
    rootSolid: LockedElement,
  ): readonly ShowcaseCardStop[] {
    const stopsSolid: ShowcaseCardStop[] = [],
      candidatesSolid = rootSolid.querySelectorAll(
        `${SHOWCASE_STOP_SELECTORSolid}, ${VIRTUAL_GRID_SELECTORSolid}`,
      );
    for (const candidateSolid of candidatesSolid) {
      stopsSolid.push(...stopsForCandidateSolid(candidateSolid));
    }
    return stopsSolid;
  },
  isCardStopMatchedSolid = function isCardStopMatchedSolid(
    stopSolid: Readonly<ShowcaseCardStop>,
    cardSolid: LockedHTMLElement,
    nodeIdSolid: number | undefined,
  ): boolean {
    if (
      stopSolid.element &&
      (stopSolid.element === cardSolid ||
        stopSolid.element.contains(domTypeGuards.requireNode(cardSolid)))
    ) {
      return true;
    }
    return (
      nodeIdSolid !== undefined &&
      stopSolid.controller !== undefined &&
      stopSolid.nodeId === nodeIdSolid
    );
  },
  stopIndexForCardSolid = function stopIndexForCardSolid(
    stopsSolid: readonly ShowcaseCardStop[],
    cardSolid: LockedHTMLElement | undefined,
  ): number {
    if (!cardSolid) {
      return -1;
    }
    const cardNodeIdSolid = nodeIdOfSolid(cardSolid);
    return stopsSolid.findIndex((stopSolid) =>
      isCardStopMatchedSolid(stopSolid, cardSolid, cardNodeIdSolid),
    );
  },
  registerShowcaseGridControllerSolid =
    function registerShowcaseGridControllerSolid(
      gridElementSolid: LockedHTMLElement,
      controllerSolid: FocusController,
    ): () => void {
      controllersByGridSolid.set(gridElementSolid, controllerSolid);
      return (): void => {
        if (controllersByGridSolid.get(gridElementSolid) === controllerSolid) {
          controllersByGridSolid.delete(gridElementSolid);
        }
      };
    },
  isNodeRevealedInGridSolid = function isNodeRevealedInGridSolid(
    gridSolid: LockedHTMLElement,
    nodeIdSolid: number,
    selectorSolid: string | undefined,
  ): boolean | undefined {
    const controllerSolid = controllersByGridSolid.get(gridSolid);
    if (
      !controllerSolid ||
      controllerSolid
        .readItems()
        .every((itemSolid) => itemSolid.id !== nodeIdSolid)
    ) {
      return undefined;
    }
    return controllerSolid.revealNode(nodeIdSolid, selectorSolid);
  },
  isShowcaseGridNodeRevealedSolid = function isShowcaseGridNodeRevealedSolid(
    rootSolid: LockedElement,
    nodeIdSolid: number,
    selectorSolid?: string,
  ): boolean {
    const gridsSolid = rootSolid.querySelectorAll<HTMLElement>(
      VIRTUAL_GRID_SELECTORSolid,
    );
    for (const gridSolid of gridsSolid) {
      const resultSolid = isNodeRevealedInGridSolid(
        gridSolid,
        nodeIdSolid,
        selectorSolid,
      );
      if (resultSolid !== undefined) {
        return resultSolid;
      }
    }
    return false;
  },
  showcaseGridFocusModuleSolid = {
    VIRTUAL_GRID_SELECTOR: VIRTUAL_GRID_SELECTORSolid,
    isShowcaseGridNodeRevealed: isShowcaseGridNodeRevealedSolid,
    listShowcaseStops: listShowcaseStopsSolid,
    parseShowcaseNodeIdSelector: parseShowcaseNodeIdSelectorSolid,
    registerShowcaseGridController: registerShowcaseGridControllerSolid,
    stopIndexForCard: stopIndexForCardSolid,
  };

export default showcaseGridFocusModuleSolid;

// eslint-disable-next-line import/no-named-export -- Named type exports keep helpers typed across modules.
export type { FocusController, ShowcaseCardStop };
