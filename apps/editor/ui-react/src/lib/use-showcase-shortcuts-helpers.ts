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
const { findNodeById } = showcaseScreenModule,
  { listShowcaseStops, stopIndexForCard } = showcaseGridFocusModule,
  { findParentId } = showcaseTreeModule,
  { hasOwnTextEntry, isEditableElement } = editableElementModule,
  cardShortcutByKey = new Map<string, CardShortcut>([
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
  cardShortcut = function cardShortcut(
    event: LockedDOMKeyboardEvent,
  ): CardShortcut | undefined {
    return cardShortcutByKey.get(event.key);
  },
  pagePitch = function pagePitch(
    tops: readonly number[],
    rects: readonly LockedDOMRect[],
  ): number {
    if (tops.length > 1) {
      return tops[1] - tops[0];
    }
    return rects[0].height;
  },
  pageRowsPerPage = function pageRowsPerPage(pitch: number): number {
    const viewport = window.innerHeight || 0;

    if (pitch > 0 && viewport > 0) {
      return Math.max(1, Math.floor(viewport / pitch));
    }
    return 1;
  },
  pageColumns = function pageColumns(rects: readonly LockedDOMRect[]): number {
    const firstTop = rects[0].top;
    return (
      rects.filter((rect) => Math.abs(rect.top - firstTop) < 1).length || 1
    );
  },
  sortedTops = function sortedTops(rects: readonly LockedDOMRect[]): number[] {
    const tops = [...new Set(rects.map((rect) => Math.round(rect.top)))];
    tops.sort((left, right) => left - right);
    return tops;
  },
  pageStep = function pageStep(cards: readonly LockedHTMLElement[]): number {
    if (cards.length < 2) {
      return 1;
    }

    const rects = cards.map((card) => card.getBoundingClientRect()),
      columns = pageColumns(rects),
      tops = sortedTops(rects);

    return Math.max(1, pageRowsPerPage(pagePitch(tops, rects)) * columns);
  },
  stopElements = function stopElements(
    stops: readonly ShowcaseCardStop[],
  ): LockedHTMLElement[] {
    const elements: LockedHTMLElement[] = [];
    for (const entry of stops) {
      if (entry.element) {
        elements.push(entry.element);
      }
    }
    return elements;
  },
  pageStepForStops = function pageStepForStops(
    stops: readonly ShowcaseCardStop[],
    index: number,
  ): number {
    const stop = stops.at(index),
      controllerStep = stop?.controller?.pageStep();
    if (controllerStep !== undefined) {
      return controllerStep;
    }
    return pageStep(stopElements(stops));
  },
  cardFocusBaseIndex = function cardFocusBaseIndex(
    currentIndex: number,
    offset: number,
  ): number {
    if (currentIndex >= 0) {
      return currentIndex;
    }

    if (offset > 0) {
      return -1;
    }
    return 0;
  },
  cardNodeId = function cardNodeId(
    card: LockedHTMLElement | undefined,
  ): number | undefined {
    const rawNodeId = card?.dataset.showcaseNodeId;

    if (rawNodeId === undefined) {
      return undefined;
    }
    return Number(rawNodeId);
  },
  cardNode = function cardNode(
    card: LockedHTMLElement | undefined,
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode | undefined {
    const nodeId = cardNodeId(card);

    if (nodeId === undefined || !Number.isInteger(nodeId)) {
      return undefined;
    }
    return findNodeById(nodes, nodeId);
  },
  parentNodeFor = function parentNodeFor(
    node: DomainTypes.ShowcaseNode | undefined,
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode | undefined {
    if (!node) {
      return undefined;
    }

    const parentId = findParentId(nodes, node.id);

    if (parentId === undefined) {
      return undefined;
    }
    return findNodeById(nodes, parentId);
  },
  isNonTextEscape = function isNonTextEscape(
    event: LockedDOMKeyboardEvent,
    target: unknown,
  ): boolean {
    return (
      event.key === "Escape" &&
      target instanceof HTMLElement &&
      !hasOwnTextEntry(target)
    );
  },
  isShowcaseShortcutEvent = function isShowcaseShortcutEvent(
    event: LockedDOMKeyboardEvent,
    isEnabled: boolean,
  ): boolean {
    const { target } = event;
    if (
      !isEnabled ||
      (isEditableElement(target) && !isNonTextEscape(event, target))
    ) {
      return false;
    }
    if (target instanceof Element && target.closest("#app-sidebar")) {
      return false;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return false;
    }
    return true;
  },
  cardStopsFor = function cardStopsFor(
    root: LockedElement | null | undefined,
  ): readonly ShowcaseCardStop[] {
    if (!root) {
      return [];
    }
    return listShowcaseStops(domTypeGuards.requireElement(root));
  },
  stopIndexForActive = function stopIndexForActive(
    stops: readonly ShowcaseCardStop[],
    activeCard: LockedHTMLElement | undefined,
  ): number {
    return stopIndexForCard(stops, activeCard);
  },
  useShowcaseShortcutsHelpersModule = {
    cardFocusBaseIndex,
    cardNode,
    cardShortcut,
    cardStopsFor,
    isShowcaseShortcutEvent,
    pageStep,
    pageStepForStops,
    parentNodeFor,
    stopIndexForActive,
  };

export default useShowcaseShortcutsHelpersModule;
