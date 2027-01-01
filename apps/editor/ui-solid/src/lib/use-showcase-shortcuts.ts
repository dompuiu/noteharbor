/* oxlint-disable typescript/prefer-readonly-parameter-types -- The use-showcase-shortcuts module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import { onSettled } from "solid-js";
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
  readonly onNavigateUp: (targetIndexSolid: number) => void;
  readonly onAddAfter: (
    parentSolid: DomainTypes.ShowcaseNode,
    nodeSolid: DomainTypes.ShowcaseNode,
  ) => void;
}

type CardShortcut = NonNullable<
  ReturnType<typeof useShowcaseShortcutsHelpersModule.cardShortcut>
>;

const { SHOWCASE_CARD_SELECTOR: SHOWCASE_CARD_SELECTORSolid } =
    showcaseScreenModule,
  {
    cardFocusBaseIndex: cardFocusBaseIndexSolid,
    cardNode: cardNodeSolid,
    cardShortcut: cardShortcutSolid,
    cardStopsFor: cardStopsForSolid,
    isShowcaseShortcutEvent: isShowcaseShortcutEventSolid,
    pageStepForStops: pageStepForStopsSolid,
    parentNodeFor: parentNodeForSolid,
    stopIndexForActive: stopIndexForActiveSolid,
  } = useShowcaseShortcutsHelpersModule,
  focusedCardSolid = function focusedCardSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
  ): HTMLElement | undefined {
    const activeSolid = document.activeElement;
    if (
      !(activeSolid instanceof Element) ||
      !(contextSolid.sectionRef.current?.contains(activeSolid) ?? false)
    ) {
      return undefined;
    }
    return (
      activeSolid.closest<HTMLElement>(SHOWCASE_CARD_SELECTORSolid) ??
      activeSolid
        .closest<HTMLElement>(".showcase-reorder-cell, .showcase-cell")
        ?.querySelector<HTMLElement>(".showcase-card") ??
      undefined
    );
  },
  focusedStopIndexSolid = function focusedStopIndexSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    stopsSolid: ReturnType<typeof cardStopsForSolid>,
  ): number {
    return stopIndexForActiveSolid(stopsSolid, focusedCardSolid(contextSolid));
  },
  focusStopAtSolid = function focusStopAtSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    indexSolid: number,
  ): void {
    const stopsSolid = cardStopsForSolid(contextSolid.sectionRef.current),
      clampedSolid = Math.min(Math.max(indexSolid, 0), stopsSolid.length - 1);
    if (stopsSolid.length > 0) {
      stopsSolid[clampedSolid]?.focus();
    }
  },
  focusCardAtSolid = function focusCardAtSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    indexSolid: number,
  ): void {
    focusStopAtSolid(contextSolid, indexSolid);
  },
  moveCardFocusSolid = function moveCardFocusSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    offsetSolid: number,
  ): void {
    const stopsSolid = cardStopsForSolid(contextSolid.sectionRef.current),
      currentIndexSolid = focusedStopIndexSolid(contextSolid, stopsSolid),
      baseIndexSolid = cardFocusBaseIndexSolid(currentIndexSolid, offsetSolid),
      nextIndexSolid = Math.min(
        Math.max(baseIndexSolid + offsetSolid, 0),
        stopsSolid.length - 1,
      );
    if (stopsSolid.length > 0) {
      stopsSolid[nextIndexSolid]?.focus();
    }
  },
  pageCardFocusSolid = function pageCardFocusSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    directionSolid: number,
  ): void {
    const stopsSolid = cardStopsForSolid(contextSolid.sectionRef.current),
      currentIndexSolid = focusedStopIndexSolid(contextSolid, stopsSolid),
      baseIndexSolid = Math.max(currentIndexSolid, 0),
      stepSolid = pageStepForStopsSolid(stopsSolid, currentIndexSolid),
      nextIndexSolid = Math.min(
        Math.max(baseIndexSolid + directionSolid * stepSolid, 0),
        stopsSolid.length - 1,
      );
    if (stopsSolid.length > 0) {
      stopsSolid[nextIndexSolid]?.focus();
    }
  },
  doesAddAfterFocusedCardSolid = function doesAddAfterFocusedCardSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
  ): boolean {
    const cardSolid = focusedCardSolid(contextSolid),
      nodeSolid = cardNodeSolid(cardSolid, contextSolid.nodesRef.current),
      parentSolid = parentNodeForSolid(
        nodeSolid,
        contextSolid.nodesRef.current,
      );
    if (nodeSolid && parentSolid) {
      contextSolid.onAddAfter(parentSolid, nodeSolid);
      return true;
    }
    return false;
  },
  blurFocusedElementSolid = function blurFocusedElementSolid(
    eventSolid: LockedDOMKeyboardEvent,
    activeSolid: LockedElement | null,
  ): void {
    eventSolid.preventDefault();
    if (activeSolid instanceof HTMLElement) {
      activeSolid.blur();
    }
  },
  isSectionFocusSolid = function isSectionFocusSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    activeSolid: LockedElement | null,
  ): boolean {
    return (
      activeSolid instanceof HTMLElement &&
      activeSolid !== document.body &&
      activeSolid !== document.documentElement &&
      contextSolid.sectionRef.current?.contains(activeSolid) === true
    );
  },
  runEscapeSolid = function runEscapeSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    eventSolid: LockedDOMKeyboardEvent,
  ): void {
    const cardSolid = focusedCardSolid(contextSolid),
      activeSolid = document.activeElement;
    if (cardSolid || isSectionFocusSolid(contextSolid, activeSolid)) {
      blurFocusedElementSolid(eventSolid, activeSolid);
      return;
    }
    if (!(contextSolid.drillDepth > 0)) {
      return;
    }
    eventSolid.preventDefault();
    contextSolid.onNavigateUp(contextSolid.drillDepth - 2);
  },
  cardShortcutHandlersSolid: Record<
    CardShortcut,
    (
      contextSolid: Readonly<UseShowcaseShortcutsOptions>,
      eventSolid: LockedDOMKeyboardEvent,
    ) => void
  > = {
    add: (contextSolid, eventSolid): void => {
      if (doesAddAfterFocusedCardSolid(contextSolid)) {
        eventSolid.preventDefault();
      }
    },
    escape: (contextSolid, eventSolid): void => {
      runEscapeSolid(contextSolid, eventSolid);
    },
    first: (contextSolid, eventSolid): void => {
      eventSolid.preventDefault();
      focusCardAtSolid(contextSolid, 0);
    },
    last: (contextSolid, eventSolid): void => {
      eventSolid.preventDefault();
      focusCardAtSolid(
        contextSolid,
        cardStopsForSolid(contextSolid.sectionRef.current).length - 1,
      );
    },
    next: (contextSolid, eventSolid): void => {
      eventSolid.preventDefault();
      moveCardFocusSolid(contextSolid, 1);
    },
    "page-back": (contextSolid, eventSolid): void => {
      eventSolid.preventDefault();
      pageCardFocusSolid(contextSolid, -1);
    },
    "page-forward": (contextSolid, eventSolid): void => {
      eventSolid.preventDefault();
      pageCardFocusSolid(contextSolid, 1);
    },
    previous: (contextSolid, eventSolid): void => {
      eventSolid.preventDefault();
      moveCardFocusSolid(contextSolid, -1);
    },
  },
  runCardShortcutSolid = function runCardShortcutSolid(
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
    shortcutSolid: CardShortcut,
    eventSolid: LockedDOMKeyboardEvent,
  ): void {
    cardShortcutHandlersSolid[shortcutSolid](contextSolid, eventSolid);
  },
  handleShowcaseShortcutEventSolid = function handleShowcaseShortcutEventSolid(
    eventSolid: LockedDOMKeyboardEvent,
    contextSolid: Readonly<UseShowcaseShortcutsOptions>,
  ): void {
    if (!isShowcaseShortcutEventSolid(eventSolid, contextSolid.enabled)) {
      return;
    }
    if (eventSolid.key === "?") {
      eventSolid.preventDefault();
      contextSolid.onShowHelp();
      return;
    }
    const shortcutSolid = cardShortcutSolid(eventSolid);
    if (shortcutSolid) {
      runCardShortcutSolid(contextSolid, shortcutSolid, eventSolid);
    }
  },
  useShowcaseShortcutsSolid = function useShowcaseShortcutsSolid(
    optionsSolid: Readonly<UseShowcaseShortcutsOptions>,
  ): { focusCardAt: (indexSolid: number) => void } {
    const handleGlobalKeyDownSolid = function handleGlobalKeyDownSolid(
      eventSolid: LockedDOMKeyboardEvent,
    ): void {
      handleShowcaseShortcutEventSolid(eventSolid, optionsSolid);
    };
    onSettled((): (() => void) => {
      addEventListener("keydown", handleGlobalKeyDownSolid);
      return (): void => {
        removeEventListener("keydown", handleGlobalKeyDownSolid);
      };
    });
    return {
      focusCardAt: (indexSolid: number): void => {
        focusCardAtSolid(optionsSolid, indexSolid);
      },
    };
  };

export default useShowcaseShortcutsSolid;
