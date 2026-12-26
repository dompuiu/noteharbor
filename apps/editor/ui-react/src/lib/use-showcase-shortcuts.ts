"use no memo";

import { useEffect, useEffectEvent } from "react";
import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";
import useShowcaseShortcutsHelpersModule from "./use-showcase-shortcuts-helpers";

interface UseShowcaseShortcutsOptions {
  readonly sectionRef: LockedReferenceObject<
    LockedHTMLElement | null | undefined
  >;
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly enabled: boolean;
  readonly drillDepth: number;
  readonly onShowHelp: () => void;
  readonly onNavigateUp: (targetIndex: number) => void;
  readonly onAddAfter: (
    parent: DomainTypes.ShowcaseNode,
    node: DomainTypes.ShowcaseNode,
  ) => void;
}

type CardShortcut = NonNullable<
  ReturnType<typeof useShowcaseShortcutsHelpersModule.cardShortcut>
>;

const { SHOWCASE_CARD_SELECTOR } = showcaseScreenModule,
  {
    cardFocusBaseIndex,
    cardIndex,
    cardNode,
    cardShortcut,
    isShowcaseShortcutEvent,
    pageStep,
    parentNodeFor,
  } = useShowcaseShortcutsHelpersModule,
  // ── Keyboard navigation ─────────────────────────────────────────────────
  // The canvas owns one window-level key map. Overlays and editable fields take
  // The keys first, then the map walks the card stops the way the screen reads.
  cardElements = function cardElements(
    context: Readonly<UseShowcaseShortcutsOptions>,
  ): readonly HTMLElement[] {
    const root = context.sectionRef.current;
    if (!root) {
      return [];
    }
    return [...root.querySelectorAll<HTMLElement>(SHOWCASE_CARD_SELECTOR)];
  },
  focusedCard = function focusedCard(
    context: Readonly<UseShowcaseShortcutsOptions>,
  ): HTMLElement | undefined {
    const active = document.activeElement;
    if (
      !(active instanceof Element) ||
      !(context.sectionRef.current?.contains(active) ?? false)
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
  focusCardAt = function focusCardAt(
    context: Readonly<UseShowcaseShortcutsOptions>,
    index: number,
  ): void {
    const cards = cardElements(context);
    if (cards.length === 0) {
      return;
    }
    {
      const clamped = Math.min(Math.max(index, 0), cards.length - 1);
      cards[clamped]?.focus();
    }
  },
  moveCardFocus = function moveCardFocus(
    context: Readonly<UseShowcaseShortcutsOptions>,
    offset: number,
  ): void {
    const cards = cardElements(context);
    if (cards.length === 0) {
      return;
    }
    {
      const current = focusedCard(context),
        currentIndex = cardIndex(cards, current),
        baseIndex = cardFocusBaseIndex(currentIndex, offset),
        nextIndex = Math.min(Math.max(baseIndex + offset, 0), cards.length - 1);
      cards[nextIndex]?.focus();
    }
  },
  pageCardFocus = function pageCardFocus(
    context: Readonly<UseShowcaseShortcutsOptions>,
    direction: number,
  ): void {
    const cards = cardElements(context);
    if (cards.length === 0) {
      return;
    }
    {
      const current = focusedCard(context),
        currentIndex = cardIndex(cards, current),
        baseIndex = Math.max(currentIndex, 0);
      focusCardAt(context, baseIndex + direction * pageStep(cards));
    }
  },
  doesAddAfterFocusedCard = function doesAddAfterFocusedCard(
    context: Readonly<UseShowcaseShortcutsOptions>,
  ): boolean {
    const card = focusedCard(context),
      node = cardNode(card, context.nodesRef.current),
      parent = parentNodeFor(node, context.nodesRef.current);
    if (node && parent) {
      context.onAddAfter(parent, node);
      return true;
    }
    return false;
  },
  runEscape = function runEscape(
    context: Readonly<UseShowcaseShortcutsOptions>,
    event: LockedDOMKeyboardEvent,
  ): void {
    const card = focusedCard(context);
    if (card) {
      event.preventDefault();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      return;
    }
    if (!(context.drillDepth > 0)) {
      return;
    }
    event.preventDefault();
    context.onNavigateUp(context.drillDepth - 2);
  },
  cardShortcutHandlers: Record<
    CardShortcut,
    (
      context: Readonly<UseShowcaseShortcutsOptions>,
      event: LockedDOMKeyboardEvent,
    ) => void
  > = {
    add: (context, event) => {
      if (doesAddAfterFocusedCard(context)) {
        event.preventDefault();
      }
    },
    escape: (context, event) => {
      runEscape(context, event);
    },
    first: (context, event) => {
      event.preventDefault();
      focusCardAt(context, 0);
    },
    last: (context, event) => {
      event.preventDefault();
      focusCardAt(context, cardElements(context).length - 1);
    },
    next: (context, event) => {
      event.preventDefault();
      moveCardFocus(context, 1);
    },
    "page-back": (context, event) => {
      event.preventDefault();
      pageCardFocus(context, -1);
    },
    "page-forward": (context, event) => {
      event.preventDefault();
      pageCardFocus(context, 1);
    },
    previous: (context, event) => {
      event.preventDefault();
      moveCardFocus(context, -1);
    },
  },
  runCardShortcut = function runCardShortcut(
    context: Readonly<UseShowcaseShortcutsOptions>,
    shortcut: CardShortcut,
    event: LockedDOMKeyboardEvent,
  ): void {
    cardShortcutHandlers[shortcut](context, event);
  },
  handleShowcaseShortcutEvent = function handleShowcaseShortcutEvent(
    event: LockedDOMKeyboardEvent,
    context: Readonly<UseShowcaseShortcutsOptions>,
  ): void {
    if (!isShowcaseShortcutEvent(event, context.enabled)) {
      return;
    }
    if (event.key === "?") {
      event.preventDefault();
      context.onShowHelp();
      return;
    }
    const shortcut = cardShortcut(event);
    if (shortcut) {
      runCardShortcut(context, shortcut, event);
    }
  },
  useShowcaseShortcuts = function useShowcaseShortcuts(
    options: Readonly<UseShowcaseShortcutsOptions>,
  ): { focusCardAt: (index: number) => void } {
    const handleGlobalKeyDown = useEffectEvent(
      (event: LockedDOMKeyboardEvent) => {
        handleShowcaseShortcutEvent(event, options);
      },
    );
    useEffect(() => {
      addEventListener("keydown", handleGlobalKeyDown);
      return (): void => {
        removeEventListener("keydown", handleGlobalKeyDown);
      };
    }, []);
    return {
      focusCardAt: (index: number): void => {
        focusCardAt(options, index);
      },
    };
  };

export default useShowcaseShortcuts;
