import { type RefObject, useEffect, useEffectEvent } from "react";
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

interface UseShowcaseShortcutsOptions {
  sectionRef: RefObject<HTMLElement | null | undefined>;
  nodesRef: RefObject<DomainTypes.ShowcaseNode[]>;
  enabled: boolean;
  drillDepth: number;
  onShowHelp: () => void;
  onNavigateUp: (targetIndex: number) => void;
  onAddAfter: (
    parent: DomainTypes.ShowcaseNode,
    node: DomainTypes.ShowcaseNode,
  ) => void;
}

// The canvas's key map as one table: the order of the checks is the shortcut
// Precedence, so the walk, the page jumps, the add key and Escape cannot
// Disagree with the help sheet.
const { SHOWCASE_CARD_SELECTOR, findNodeById } = showcaseScreenModule,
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
    event: KeyboardEvent,
  ): CardShortcut | undefined {
    return cardShortcutByKey.get(event.key);
  },
  pagePitch = function pagePitch(tops: number[], rects: DOMRect[]): number {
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
  pageStep = function pageStep(cards: HTMLElement[]) {
    if (cards.length < 2) {
      return 1;
    }

    const rects = cards.map((card) => card.getBoundingClientRect()),
      firstTop = rects[0].top,
      columns =
        rects.filter((rect) => Math.abs(rect.top - firstTop) < 1).length || 1;
    {
      const tops = [...new Set(rects.map((rect) => Math.round(rect.top)))];
      tops.sort((left, right) => left - right);

      return Math.max(1, pageRowsPerPage(pagePitch(tops, rects)) * columns);
    }
  },
  cardIndex = function cardIndex(
    cards: HTMLElement[],
    current: HTMLElement | undefined,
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
    card: HTMLElement | undefined,
  ): number | undefined {
    const rawNodeId = card?.dataset.showcaseNodeId;

    if (rawNodeId == undefined) {
      return undefined;
    }
    return Number(rawNodeId);
  },
  cardNode = function cardNode(
    card: HTMLElement | undefined,
    nodes: DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode | undefined {
    const nodeId = cardNodeId(card);

    if (nodeId == undefined || !Number.isInteger(nodeId)) {
      return undefined;
    }
    return findNodeById(nodes, nodeId);
  },
  parentNodeFor = function parentNodeFor(
    node: DomainTypes.ShowcaseNode | undefined,
    nodes: DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode | undefined {
    if (!node) {
      return undefined;
    }

    const parentId = findParentId(nodes, node.id);

    if (parentId == undefined) {
      return undefined;
    }
    return findNodeById(nodes, parentId);
  },
  isShowcaseShortcutEvent = function isShowcaseShortcutEvent(
    event: KeyboardEvent,
    isEnabled: boolean,
  ): boolean {
    if (!isEnabled) {
      return false;
    }

    if (isEditableElement(event.target)) {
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
  // ── Keyboard navigation ─────────────────────────────────────────────────
  // The canvas owns one window-level key map. Overlays and editable fields take
  // The keys first, then the map walks the card stops the way the screen reads.
  useShowcaseShortcuts = function useShowcaseShortcuts({
    sectionRef,
    nodesRef,
    enabled,
    drillDepth,
    onShowHelp,
    onNavigateUp,
    onAddAfter,
  }: UseShowcaseShortcutsOptions) {
    const cardElements = function cardElements(): HTMLElement[] {
        const root = sectionRef.current;

        if (!root) {
          return [];
        }

        return [...root.querySelectorAll<HTMLElement>(SHOWCASE_CARD_SELECTOR)];
      },
      focusedCard = function focusedCard(): HTMLElement | undefined {
        const active = document.activeElement;

        if (
          !(active instanceof Element) ||
          !sectionRef.current?.contains(active)
        ) {
          return undefined;
        }

        return (
          active.closest<HTMLElement>(SHOWCASE_CARD_SELECTOR) ??
          active
            .closest<HTMLElement>(".showcase-reorder-cell, .showcase-cell")
            ?.querySelector<HTMLElement>(".showcase-card") ??
          undefined
        );
      },
      focusCardAt = function focusCardAt(index: number) {
        const cards = cardElements();

        if (cards.length === 0) {
          return;
        }

        {
          const clamped = Math.min(Math.max(index, 0), cards.length - 1);
          cards[clamped]?.focus();
        }
      },
      moveCardFocus = function moveCardFocus(offset: number) {
        const cards = cardElements();

        if (cards.length === 0) {
          return;
        }

        {
          const current = focusedCard(),
            currentIndex = cardIndex(cards, current),
            baseIndex = cardFocusBaseIndex(currentIndex, offset),
            nextIndex = Math.min(
              Math.max(baseIndex + offset, 0),
              cards.length - 1,
            );

          cards[nextIndex]?.focus();
        }
      },
      pageCardFocus = function pageCardFocus(direction: number) {
        const cards = cardElements();

        if (cards.length === 0) {
          return;
        }

        {
          const current = focusedCard(),
            currentIndex = cardIndex(cards, current),
            baseIndex = Math.max(currentIndex, 0);

          focusCardAt(baseIndex + direction * pageStep(cards));
        }
      },
      doesAddAfterFocusedCard = function doesAddAfterFocusedCard(): boolean {
        const card = focusedCard(),
          node = cardNode(card, nodesRef.current),
          parent = parentNodeFor(node, nodesRef.current);

        if (node && parent) {
          onAddAfter(parent, node);
          return true;
        }

        return false;
      },
      runEscape = function runEscape(event: KeyboardEvent) {
        const card = focusedCard();

        if (card) {
          event.preventDefault();

          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }

          return;
        }

        if (!(drillDepth > 0)) {
          return;
        }

        event.preventDefault();
        onNavigateUp(drillDepth - 2);
      },
      runCardShortcut = function runCardShortcut(
        shortcut: CardShortcut,
        event: KeyboardEvent,
      ) {
        const actions: Record<CardShortcut, (event: KeyboardEvent) => void> = {
          add: (event) => {
            if (doesAddAfterFocusedCard()) {
              event.preventDefault();
            }
          },
          escape: (event) => runEscape(event),
          first: (event) => {
            event.preventDefault();
            focusCardAt(0);
          },
          last: (event) => {
            event.preventDefault();
            focusCardAt(cardElements().length - 1);
          },
          next: (event) => {
            event.preventDefault();
            moveCardFocus(1);
          },
          "page-back": (event) => {
            event.preventDefault();
            pageCardFocus(-1);
          },
          "page-forward": (event) => {
            event.preventDefault();
            pageCardFocus(1);
          },
          previous: (event) => {
            event.preventDefault();
            moveCardFocus(-1);
          },
        };

        actions[shortcut](event);
      },
      handleGlobalKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (!isShowcaseShortcutEvent(event, enabled)) {
          return;
        }

        if (event.key === "?") {
          event.preventDefault();
          onShowHelp();
          return;
        }

        const shortcut = cardShortcut(event);

        if (shortcut) {
          runCardShortcut(shortcut, event);
        }
      });

    useEffect(() => {
      addEventListener("keydown", handleGlobalKeyDown);
      return () => removeEventListener("keydown", handleGlobalKeyDown);
    }, []);

    return { focusCardAt };
  };

export default useShowcaseShortcuts;
