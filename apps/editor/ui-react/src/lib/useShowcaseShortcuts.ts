import { useEffect } from "react";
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
  sectionRef: RefObject<HTMLElement | null>;
  nodesRef: RefObject<ShowcaseNode[]>;
  enabled: boolean;
  drillDepth: number;
  onShowHelp: () => void;
  onNavigateUp: (targetIndex: number) => void;
  onAddAfter: (parent: ShowcaseNode, node: ShowcaseNode) => void;
}

// The canvas's key map as one table: the order of the checks is the shortcut
// precedence, so the walk, the page jumps, the add key and Escape cannot
// disagree with the help sheet.
function cardShortcut(event: KeyboardEvent): CardShortcut | null {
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

  return null;
}

function pageStep(cards: HTMLElement[]) {
  if (cards.length < 2) {
    return 1;
  }

  const rects = cards.map((card) => card.getBoundingClientRect());
  const firstTop = rects[0].top;
  const columns =
    rects.filter((rect) => Math.abs(rect.top - firstTop) < 1).length || 1;
  const tops = Array.from(
    new Set(rects.map((rect) => Math.round(rect.top))),
  ).sort((a, b) => a - b);
  const pitch = tops.length > 1 ? tops[1] - tops[0] : rects[0].height;
  const viewport = window.innerHeight || 0;
  const rowsPerPage =
    pitch > 0 && viewport > 0 ? Math.max(1, Math.floor(viewport / pitch)) : 1;

  return Math.max(1, rowsPerPage * columns);
}

// ── Keyboard navigation ─────────────────────────────────────────────────
// The canvas owns one window-level key map. Overlays and editable fields take
// the keys first, then the map walks the card stops the way the screen reads.
export function useShowcaseShortcuts({
  sectionRef,
  nodesRef,
  enabled,
  drillDepth,
  onShowHelp,
  onNavigateUp,
  onAddAfter,
}: UseShowcaseShortcutsOptions) {
  function cardElements(): HTMLElement[] {
    const root = sectionRef.current;

    if (!root) {
      return [];
    }

    return Array.from(
      root.querySelectorAll<HTMLElement>(SHOWCASE_CARD_SELECTOR),
    );
  }

  function focusedCard(): HTMLElement | null {
    const active = document.activeElement;

    if (!(active instanceof Element) || !sectionRef.current?.contains(active)) {
      return null;
    }

    return (
      active.closest<HTMLElement>(SHOWCASE_CARD_SELECTOR) ??
      active
        .closest<HTMLElement>(".showcase-reorder-cell, .showcase-cell")
        ?.querySelector<HTMLElement>(".showcase-card") ??
      null
    );
  }

  function focusCardAt(index: number) {
    const cards = cardElements();

    if (!cards.length) {
      return;
    }

    const clamped = Math.min(Math.max(index, 0), cards.length - 1);
    cards[clamped]?.focus();
  }

  function moveCardFocus(offset: number) {
    const cards = cardElements();

    if (!cards.length) {
      return;
    }

    const current = focusedCard();
    const currentIndex = current ? cards.indexOf(current) : -1;
    const baseIndex = currentIndex >= 0 ? currentIndex : offset > 0 ? -1 : 0;
    const nextIndex = Math.min(
      Math.max(baseIndex + offset, 0),
      cards.length - 1,
    );

    cards[nextIndex]?.focus();
  }

  function pageCardFocus(direction: number) {
    const cards = cardElements();

    if (!cards.length) {
      return;
    }

    const current = focusedCard();
    const currentIndex = current ? cards.indexOf(current) : -1;
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;

    focusCardAt(baseIndex + direction * pageStep(cards));
  }

  function addAfterFocusedCard(): boolean {
    const card = focusedCard();
    const nodeId =
      card?.dataset?.showcaseNodeId != null
        ? Number(card.dataset.showcaseNodeId)
        : null;
    const node = Number.isInteger(nodeId)
      ? findNodeById(nodesRef.current, nodeId)
      : null;
    const parentId = node ? findParentId(nodesRef.current, node.id) : null;
    const parent =
      parentId == null ? null : findNodeById(nodesRef.current, parentId);

    if (node && parent) {
      onAddAfter(parent, node);
      return true;
    }

    return false;
  }

  function runEscape(event: KeyboardEvent) {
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
  }

  function runCardShortcut(shortcut: CardShortcut, event: KeyboardEvent) {
    switch (shortcut) {
      case "next":
        event.preventDefault();
        moveCardFocus(1);
        return;
      case "previous":
        event.preventDefault();
        moveCardFocus(-1);
        return;
      case "first":
        event.preventDefault();
        focusCardAt(0);
        return;
      case "last":
        event.preventDefault();
        focusCardAt(cardElements().length - 1);
        return;
      case "page-forward":
        event.preventDefault();
        pageCardFocus(1);
        return;
      case "page-back":
        event.preventDefault();
        pageCardFocus(-1);
        return;
      case "add":
        if (addAfterFocusedCard()) {
          event.preventDefault();
        }
        return;
      case "escape":
        runEscape(event);
        return;
      default:
    }
  }

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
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
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
    // The callbacks capture the latest tree and dialogs; the effect only has
    // to rerun when the map becomes blocked or unblocked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, drillDepth, onAddAfter, onNavigateUp, onShowHelp]);

  return { focusCardAt };
}
