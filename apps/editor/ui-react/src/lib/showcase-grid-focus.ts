// Focus registry for the virtualized Showcase grids. A virtual grid owns the
// Card stops inside its item list even when a row is scrolled out of the DOM.
// The shortcut walker and the focus restore helpers read this registry to
// Reveal an off-screen card before focusing it.

import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";

interface FocusController {
  readonly pageStep: () => number;
  readonly readItems: () => readonly DomainTypes.ShowcaseNode[];
  readonly revealIndex: (index: number) => boolean;
  readonly revealNode: (nodeId: number, selector?: string) => boolean;
}

interface ShowcaseCardStop {
  readonly controller: FocusController | undefined;
  readonly element: LockedHTMLElement | undefined;
  readonly focus: () => void;
  readonly nodeId: number | undefined;
}

const VIRTUAL_GRID_SELECTOR = '[data-showcase-virtual-grid="true"]',
  SHOWCASE_STOP_SELECTOR = ".showcase-card, .showcase-ghost-add",
  NODE_ID_SELECTOR_PATTERN = /\[data-showcase-node-id="(?<id>\d+)"\]/,
  controllersByGrid = new WeakMap<LockedHTMLElement, FocusController>(),
  finiteNumberOrUndefined = function finiteNumberOrUndefined(
    raw: string | undefined,
  ): number | undefined {
    if (raw === undefined || raw === "") {
      return undefined;
    }
    const value = Number(raw);
    if (Number.isFinite(value)) {
      return value;
    }
    return undefined;
  },
  parseShowcaseNodeIdSelector = function parseShowcaseNodeIdSelector(
    selector: string,
  ): number | undefined {
    return finiteNumberOrUndefined(
      NODE_ID_SELECTOR_PATTERN.exec(selector)?.groups?.id,
    );
  },
  nodeIdOf = function nodeIdOf(element: LockedHTMLElement): number | undefined {
    return finiteNumberOrUndefined(element.dataset.showcaseNodeId);
  },
  directStop = function directStop(
    element: LockedHTMLElement,
  ): ShowcaseCardStop {
    return {
      controller: undefined,
      element,
      focus: (): void => {
        element.focus();
      },
      nodeId: nodeIdOf(element),
    };
  },
  virtualCardStop = function virtualCardStop(
    controller: FocusController,
    nodeId: number,
    index: number,
  ): ShowcaseCardStop {
    return {
      controller,
      element: undefined,
      focus: (): void => {
        void controller.revealIndex(index);
      },
      nodeId,
    };
  },
  virtualStopsForController = function virtualStopsForController(
    controller: FocusController,
    gridElement: LockedHTMLElement,
  ): ShowcaseCardStop[] {
    const stops = controller
        .readItems()
        .map((item, index) => virtualCardStop(controller, item.id, index)),
      add = gridElement.querySelector<HTMLElement>(".showcase-ghost-add");
    if (add) {
      stops.push(directStop(add));
    }
    return stops;
  },
  virtualStopsFor = function virtualStopsFor(
    gridElement: LockedHTMLElement,
  ): ShowcaseCardStop[] {
    const controller = controllersByGrid.get(gridElement);
    if (!controller) {
      return [];
    }
    return virtualStopsForController(controller, gridElement);
  },
  stopsForCandidate = function stopsForCandidate(
    candidate: LockedElement,
  ): readonly ShowcaseCardStop[] {
    if (!(candidate instanceof HTMLElement)) {
      return [];
    }
    if (candidate.matches(VIRTUAL_GRID_SELECTOR)) {
      return virtualStopsFor(candidate);
    }
    if (candidate.closest(VIRTUAL_GRID_SELECTOR) !== null) {
      return [];
    }
    return [directStop(candidate)];
  },
  listShowcaseStops = function listShowcaseStops(
    root: LockedElement,
  ): readonly ShowcaseCardStop[] {
    const stops: ShowcaseCardStop[] = [],
      candidates = root.querySelectorAll(
        `${SHOWCASE_STOP_SELECTOR}, ${VIRTUAL_GRID_SELECTOR}`,
      );
    for (const candidate of candidates) {
      stops.push(...stopsForCandidate(candidate));
    }
    return stops;
  },
  isCardStopMatched = function isCardStopMatched(
    stop: Readonly<ShowcaseCardStop>,
    card: LockedHTMLElement,
    nodeId: number | undefined,
  ): boolean {
    if (
      stop.element &&
      (stop.element === card ||
        stop.element.contains(domTypeGuards.requireNode(card)))
    ) {
      return true;
    }
    return (
      nodeId !== undefined &&
      stop.controller !== undefined &&
      stop.nodeId === nodeId
    );
  },
  stopIndexForCard = function stopIndexForCard(
    stops: readonly ShowcaseCardStop[],
    card: LockedHTMLElement | undefined,
  ): number {
    if (!card) {
      return -1;
    }
    const cardNodeId = nodeIdOf(card);
    return stops.findIndex((stop) => isCardStopMatched(stop, card, cardNodeId));
  },
  registerShowcaseGridController = function registerShowcaseGridController(
    gridElement: LockedHTMLElement,
    controller: FocusController,
  ): () => void {
    controllersByGrid.set(gridElement, controller);
    return (): void => {
      if (controllersByGrid.get(gridElement) === controller) {
        controllersByGrid.delete(gridElement);
      }
    };
  },
  isNodeRevealedInGrid = function isNodeRevealedInGrid(
    grid: LockedHTMLElement,
    nodeId: number,
    selector: string | undefined,
  ): boolean | undefined {
    const controller = controllersByGrid.get(grid);
    if (
      !controller ||
      controller.readItems().every((item) => item.id !== nodeId)
    ) {
      return undefined;
    }
    return controller.revealNode(nodeId, selector);
  },
  isShowcaseGridNodeRevealed = function isShowcaseGridNodeRevealed(
    root: LockedElement,
    nodeId: number,
    selector?: string,
  ): boolean {
    const grids = root.querySelectorAll<HTMLElement>(VIRTUAL_GRID_SELECTOR);
    for (const grid of grids) {
      const result = isNodeRevealedInGrid(grid, nodeId, selector);
      if (result !== undefined) {
        return result;
      }
    }
    return false;
  },
  showcaseGridFocusModule = {
    VIRTUAL_GRID_SELECTOR,
    isShowcaseGridNodeRevealed,
    listShowcaseStops,
    parseShowcaseNodeIdSelector,
    registerShowcaseGridController,
    stopIndexForCard,
  };

export default showcaseGridFocusModule;

// eslint-disable-next-line import/no-named-export -- Named type exports keep helpers typed across modules.
export type { FocusController, ShowcaseCardStop };
