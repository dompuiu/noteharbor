import { useEffect, useEffectEvent } from "react";
import type { RefObject } from "react";
import { isEditableElement } from "./editableElement";
import { findNodeById, SHOWCASE_CARD_SELECTOR } from "./showcaseScreen";
import { findParentId } from "./showcaseTree";
import type { ShowcaseNode } from "../types/domain";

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
  nodesRef: RefObject<ShowcaseNode[]>;
  enabled: boolean;
  drillDepth: number;
  onShowHelp: () => void;
  onNavigateUp: (targetIndex: number) => void;
  onAddAfter: (parent: ShowcaseNode, node: ShowcaseNode) => void;
}

// The canvas's key map as one table: the order of the checks is the shortcut
// Precedence, so the walk, the page jumps, the add key and Escape cannot
// Disagree with the help sheet.
let cardShortcut = function cardShortcut(
    event: KeyboardEvent,
  ): CardShortcut | undefined {
    if (event.key === "ArrowDown" || event.key === "j") {
      return "next";
    }

    if (event.key === "ArrowUp" || event.key === "k") {
      return "previous";
    }

    if (event.key === "ArrowRight" || event.key === "l") {
      return "next";
    }

    if (event.key === "ArrowLeft" || event.key === "h") {
      return "previous";
    }

    if (event.key === "Home") {
      return "first";
    }

    if (event.key === "End") {
      return "last";
    }

    if (event.key === "PageDown") {
      return "page-forward";
    }

    if (event.key === "PageUp") {
      return "page-back";
    }

    if (event.key === "a") {
      return "add";
    }

    if (event.key === "Escape") {
      return "escape";
    }

    return undefined;
  },
  pageStep = function pageStep(cards: HTMLElement[]) {
    if (cards.length < 2) {
      return 1;
    }

    const rects = cards.map((card) => card.getBoundingClientRect()),
      firstTop = rects[0].top,
      columns =
        rects.filter((rect) => Math.abs(rect.top - firstTop) < 1).length || 1,
      tops = [...new Set(rects.map((rect) => Math.round(rect.top)))].sort(
        (left, right) => left - right,
      );
    let pitch, viewport, rowsPerPage;
    if (tops.length > 1) {
      pitch = tops[1] - tops[0];
    } else {
      pitch = rects[0].height;
    }

    viewport = window.innerHeight || 0;
    if (pitch > 0 && viewport > 0) {
      rowsPerPage = Math.max(1, Math.floor(viewport / pitch));
    } else {
      rowsPerPage = 1;
    }

    return Math.max(1, rowsPerPage * columns);
  };

// ── Keyboard navigation ─────────────────────────────────────────────────
// The canvas owns one window-level key map. Overlays and editable fields take
// The keys first, then the map walks the card stops the way the screen reads.
export const useShowcaseShortcuts = function useShowcaseShortcuts({
  sectionRef,
  nodesRef,
  enabled,
  drillDepth,
  onShowHelp,
  onNavigateUp,
  onAddAfter,
}: UseShowcaseShortcutsOptions) {
  let cardElements = function cardElements(): HTMLElement[] {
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
        const current = focusedCard();
        let currentIndex, baseIndex, nextIndex;
        if (current) {
          currentIndex = cards.indexOf(current);
        } else {
          currentIndex = -1;
        }

        if (currentIndex >= 0) {
          baseIndex = currentIndex;
        } else {
          if (offset > 0) {
            baseIndex = -1;
          } else {
            baseIndex = 0;
          }
        }

        nextIndex = Math.min(Math.max(baseIndex + offset, 0), cards.length - 1);

        cards[nextIndex]?.focus();
      }
    },
    pageCardFocus = function pageCardFocus(direction: number) {
      const cards = cardElements();

      if (cards.length === 0) {
        return;
      }

      {
        const current = focusedCard();
        let currentIndex, baseIndex;
        if (current) {
          currentIndex = cards.indexOf(current);
        } else {
          currentIndex = -1;
        }

        baseIndex = Math.max(currentIndex, 0);

        focusCardAt(baseIndex + direction * pageStep(cards));
      }
    },
    addAfterFocusedCard = function addAfterFocusedCard(): boolean {
      const card = focusedCard();
      let nodeId, node, parentId, parent;
      if (card?.dataset.showcaseNodeId != undefined) {
        nodeId = Number(card.dataset.showcaseNodeId);
      } else {
        nodeId = undefined;
      }

      if (Number.isInteger(nodeId)) {
        node = findNodeById(nodesRef.current, nodeId);
      } else {
        node = undefined;
      }

      if (node) {
        parentId = findParentId(nodesRef.current, node.id);
      } else {
        parentId = undefined;
      }

      if (parentId == undefined) {
        parent = undefined;
      } else {
        parent = findNodeById(nodesRef.current, parentId);
      }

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

      if (drillDepth > 0) {
        event.preventDefault();
        onNavigateUp(drillDepth - 2);
      }
    },
    runCardShortcut = function runCardShortcut(
      shortcut: CardShortcut,
      event: KeyboardEvent,
    ) {
      switch (shortcut) {
        case "next": {
          event.preventDefault();
          moveCardFocus(1);
          return;
        }
        case "previous": {
          event.preventDefault();
          moveCardFocus(-1);
          return;
        }
        case "first": {
          event.preventDefault();
          focusCardAt(0);
          return;
        }
        case "last": {
          event.preventDefault();
          focusCardAt(cardElements().length - 1);
          return;
        }
        case "page-forward": {
          event.preventDefault();
          pageCardFocus(1);
          return;
        }
        case "page-back": {
          event.preventDefault();
          pageCardFocus(-1);
          return;
        }
        case "add": {
          if (addAfterFocusedCard()) {
            event.preventDefault();
          }
          return;
        }
        case "escape": {
          runEscape(event);
          return;
        }
        default:
      }
    };

  const handleGlobalKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!enabled) {
      return;
    }

    if (isEditableElement(event.target)) {
      return;
    }

    if (
      event.target instanceof Element &&
      event.target.closest("#app-sidebar")
    ) {
      return;
    }

    if (event.metaKey || event.ctrlKey || event.altKey) {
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
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  return { focusCardAt };
};
