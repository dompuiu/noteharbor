import type DomainTypes from "../types/domain";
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
  { findParentId } = showcaseTreeModule,
  { isEditableElement } = editableElementModule,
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
  pageStep = function pageStep(cards: readonly LockedHTMLElement[]): number {
    if (cards.length < 2) {
      return 1;
    }

    const rects = cards.map((card) => card.getBoundingClientRect()),
      firstTop = rects[0].top,
      columns =
        rects.filter((rect: LockedDOMRect) => Math.abs(rect.top - firstTop) < 1)
          .length || 1;
    {
      const tops = [
        ...new Set(rects.map((rect: LockedDOMRect) => Math.round(rect.top))),
      ];
      tops.sort((left, right) => left - right);

      return Math.max(1, pageRowsPerPage(pagePitch(tops, rects)) * columns);
    }
  },
  cardIndex = function cardIndex(
    cards: readonly LockedHTMLElement[],
    current: LockedHTMLElement | undefined,
  ): number {
    if (current) {
      return cards.indexOf(current);
    }
    return -1;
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
  isShowcaseShortcutEvent = function isShowcaseShortcutEvent(
    event: LockedDOMKeyboardEvent,
    isEnabled: boolean,
  ): boolean {
    if (!isEnabled || isEditableElement(event.target)) {
      return false;
    }

    if (
      event.target instanceof Element &&
      event.target.closest("#app-sidebar")
    ) {
      return false;
    }

    if (event.metaKey || event.ctrlKey || event.altKey) {
      return false;
    }
    return true;
  },
  useShowcaseShortcutsHelpersModule = {
    cardFocusBaseIndex,
    cardIndex,
    cardNode,
    cardShortcut,
    isShowcaseShortcutEvent,
    pageStep,
    parentNodeFor,
  };

export default useShowcaseShortcutsHelpersModule;
