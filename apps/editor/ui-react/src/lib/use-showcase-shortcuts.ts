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
  useShowcaseShortcuts = function useShowcaseShortcuts({
    sectionRef,
    nodesRef,
    enabled,
    drillDepth,
    onShowHelp,
    onNavigateUp,
    onAddAfter,
  }: UseShowcaseShortcutsOptions): { focusCardAt: (index: number) => void } {
    type CardShortcut = NonNullable<
      ReturnType<typeof useShowcaseShortcutsHelpersModule.cardShortcut>
    >;

    const cardElements = function cardElements(): readonly HTMLElement[] {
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
          sectionRef.current === null ||
          sectionRef.current === undefined ||
          !sectionRef.current.contains(active)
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
      focusCardAt = function focusCardAt(index: number): void {
        const cards = cardElements();

        if (cards.length === 0) {
          return;
        }

        {
          const clamped = Math.min(Math.max(index, 0), cards.length - 1);
          cards[clamped]?.focus();
        }
      },
      moveCardFocus = function moveCardFocus(offset: number): void {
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
      pageCardFocus = function pageCardFocus(direction: number): void {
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
      runEscape = function runEscape(event: LockedDOMKeyboardEvent): void {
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
        event: LockedDOMKeyboardEvent,
      ): void {
        const actions: Record<
          CardShortcut,
          (event: LockedDOMKeyboardEvent) => void
        > = {
          add: (event) => {
            if (doesAddAfterFocusedCard()) {
              event.preventDefault();
            }
          },
          escape: (event) => {
            runEscape(event);
          },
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
      handleGlobalKeyDown = useEffectEvent((event: LockedDOMKeyboardEvent) => {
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
      return (): void => {
        removeEventListener("keydown", handleGlobalKeyDown);
      };
    }, []);

    return { focusCardAt };
  };

export default useShowcaseShortcuts;
