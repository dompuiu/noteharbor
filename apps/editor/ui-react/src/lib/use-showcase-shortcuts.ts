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
    cardNode,
    cardShortcut,
    cardStopsFor,
    isShowcaseShortcutEvent,
    pageStepForStops,
    parentNodeFor,
    stopIndexForActive,
  } = useShowcaseShortcutsHelpersModule,
  // ── Keyboard navigation ─────────────────────────────────────────────────
  // The canvas owns one window-level key map. Overlays and editable fields take
  // The keys first, then the map walks the card stops the way the screen reads.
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
  focusedStopIndex = function focusedStopIndex(
    context: Readonly<UseShowcaseShortcutsOptions>,
    stops: ReturnType<typeof cardStopsFor>,
  ): number {
    return stopIndexForActive(stops, focusedCard(context));
  },
  focusStopAt = function focusStopAt(
    context: Readonly<UseShowcaseShortcutsOptions>,
    index: number,
  ): void {
    const stops = cardStopsFor(context.sectionRef.current),
      clamped = Math.min(Math.max(index, 0), stops.length - 1);
    if (stops.length > 0) {
      stops[clamped]?.focus();
    }
  },
  focusCardAt = function focusCardAt(
    context: Readonly<UseShowcaseShortcutsOptions>,
    index: number,
  ): void {
    focusStopAt(context, index);
  },
  moveCardFocus = function moveCardFocus(
    context: Readonly<UseShowcaseShortcutsOptions>,
    offset: number,
  ): void {
    const stops = cardStopsFor(context.sectionRef.current),
      currentIndex = focusedStopIndex(context, stops),
      baseIndex = cardFocusBaseIndex(currentIndex, offset),
      nextIndex = Math.min(Math.max(baseIndex + offset, 0), stops.length - 1);
    if (stops.length > 0) {
      stops[nextIndex]?.focus();
    }
  },
  pageCardFocus = function pageCardFocus(
    context: Readonly<UseShowcaseShortcutsOptions>,
    direction: number,
  ): void {
    const stops = cardStopsFor(context.sectionRef.current),
      currentIndex = focusedStopIndex(context, stops),
      baseIndex = Math.max(currentIndex, 0),
      step = pageStepForStops(stops, currentIndex),
      nextIndex = Math.min(
        Math.max(baseIndex + direction * step, 0),
        stops.length - 1,
      );
    if (stops.length > 0) {
      stops[nextIndex]?.focus();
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
  blurFocusedElement = function blurFocusedElement(
    event: LockedDOMKeyboardEvent,
    active: LockedElement | null,
  ): void {
    event.preventDefault();
    if (active instanceof HTMLElement) {
      active.blur();
    }
  },
  isSectionFocus = function isSectionFocus(
    context: Readonly<UseShowcaseShortcutsOptions>,
    active: LockedElement | null,
  ): boolean {
    return (
      active instanceof HTMLElement &&
      active !== document.body &&
      active !== document.documentElement &&
      context.sectionRef.current?.contains(active) === true
    );
  },
  runEscape = function runEscape(
    context: Readonly<UseShowcaseShortcutsOptions>,
    event: LockedDOMKeyboardEvent,
  ): void {
    const card = focusedCard(context),
      active = document.activeElement;
    if (card || isSectionFocus(context, active)) {
      blurFocusedElement(event, active);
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
      focusCardAt(context, cardStopsFor(context.sectionRef.current).length - 1);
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
