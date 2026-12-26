"use no memo";

import { useEffect, useEffectEvent, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type DomainTypes from "../types/domain";
import type ShowcaseViewTypes from "./showcase-view-types";
import domTypeGuards from "./dom-guards";
import routesModule from "./routes";
import showcaseGridFocusModule from "./showcase-grid-focus";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";
import showcaseViewHelpersModule from "./showcase-view-helpers";
import showcaseViewState from "./use-showcase-view-state";

type ShowcaseViewContext = ShowcaseViewTypes["ShowcaseViewContext"];
type ShowcaseViewDerived = ShowcaseViewTypes["ShowcaseViewDerived"];
type ShowcaseViewDisplayFields = ShowcaseViewTypes["ShowcaseViewDisplayFields"];
type ShowcaseViewMetricFields = ShowcaseViewTypes["ShowcaseViewMetricFields"];
type UseShowcaseViewOptions = ShowcaseViewTypes["UseShowcaseViewOptions"];
type UseShowcaseViewResult = ShowcaseViewTypes["UseShowcaseViewResult"];

// What the URL and the filter make of the tree: the drilled level, its cards,
// The counts and meter, and the live-region sentence. The keyboard hand-off
// After a level jump lives here too, because both read the same path.
const { showcaseCardSelector } = showcaseScreenModule,
  { isShowcaseGridNodeRevealed } = showcaseGridFocusModule,
  { SHOWCASE_ROUTES, showcaseNodeSearch } = routesModule,
  { resolveNavigateTargetId, searchWithoutNode, showcaseAnnouncement } =
    showcaseViewHelpersModule,
  { calculateOwnedPercent, isFilterEmptyState, resolveViewDerived } =
    showcaseViewState,
  hasFocusedExistingCard = function hasFocusedExistingCard(
    section: LockedHTMLElement,
    selector: string,
  ): boolean {
    const card = section.querySelector<HTMLElement>(selector);
    if (card) {
      card.focus();
      return true;
    }
    return false;
  },
  openShowcaseNode = function openShowcaseNode(
    context: Readonly<ShowcaseViewContext>,
    node: DomainTypes.ShowcaseNode | undefined,
  ): void {
    if (!node || node.node_type === "category") {
      return;
    }
    Reflect.set(context.restoreFocusReference, "current", node.id);
    void context.navigate({ search: showcaseNodeSearch(node.id) });
  },
  navigateToShowcaseIndex = function navigateToShowcaseIndex(
    context: Readonly<ShowcaseViewContext>,
    targetIndex: number,
  ): void {
    Reflect.set(
      context.restoreFocusReference,
      "current",
      context.derived.drill.displayNode?.id ?? undefined,
    );
    const targetId = resolveNavigateTargetId(
      context.options.nodes,
      context.derived.drill.urlDrillIds,
      targetIndex,
    );
    void context.navigate({ search: showcaseNodeSearch(targetId) });
  },
  isStaleNodeEntry = function isStaleNodeEntry(
    context: Readonly<ShowcaseViewContext>,
  ): boolean {
    if (
      context.options.loading ||
      context.derived.entryNode === null ||
      context.derived.entryNode === ""
    ) {
      return false;
    }
    return (
      showcaseTreeModule.findNodeIdPath(
        context.options.nodes,
        Number(context.derived.entryNode),
      ).length === 0
    );
  },
  clearStaleNodeParameter = function clearStaleNodeParameter(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    if (!isStaleNodeEntry(context)) {
      return;
    }
    const searchValue = searchWithoutNode(context.location.search);
    void context.navigate(
      {
        hash: context.location.hash,
        pathname: context.location.pathname,
        search: searchValue,
      },
      { replace: true },
    );
  },
  announceShowcaseLevel = function announceShowcaseLevel(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    // A filter change re-announces on purpose: the count is the answer to the
    // Filter, so the live region names the filter it counted.
    context.options.setAnnouncement(
      showcaseAnnouncement({
        activeFilter: context.derived.filter.activeFilter,
        announcedCount: context.derived.metrics.announcedCount,
        cardFilter: context.options.cardFilter,
        displayNode: context.derived.drill.displayNode,
        showcaseName: context.options.showcaseName,
      }),
    );
  },
  restoreShowcaseCardFocus = function restoreShowcaseCardFocus(
    sectionReference: Readonly<LockedReferenceObject<LockedHTMLElement | null>>,
    nodeId: number,
  ): void {
    const section = sectionReference.current,
      selector = showcaseCardSelector(nodeId);
    if (!section || hasFocusedExistingCard(section, selector)) {
      return;
    }
    isShowcaseGridNodeRevealed(
      domTypeGuards.requireElement(section),
      nodeId,
      selector,
    );
  },
  restorePendingCardFocus = function restorePendingCardFocus(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    const nodeId = context.restoreFocusReference.current;
    if (nodeId === undefined) {
      return;
    }
    Reflect.set(context.restoreFocusReference, "current", undefined);
    restoreShowcaseCardFocus(context.options.sectionRef, nodeId);
  },
  useShowcaseIdRouteGuard = function useShowcaseIdRouteGuard(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    const { navigate } = context,
      { showcaseId } = context.options;
    useEffect(() => {
      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        void navigate(SHOWCASE_ROUTES.showcases, { replace: true });
      }
    }, [navigate, showcaseId]);
  },
  // A `?node=` that no longer resolves falls back to the root, keeping the
  // Editor hash beside it.
  useShowcaseStaleNodeEffect = function useShowcaseStaleNodeEffect(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    const clearStale = useEffectEvent(() => {
      clearStaleNodeParameter(context);
    });
    useEffect(() => {
      clearStale();
    }, [
      context.derived.entryNode,
      context.options.loading,
      context.location.hash,
      context.location.pathname,
      context.location.search,
      context.navigate,
      context.options.nodes,
    ]);
  },
  useShowcaseAnnouncementEffect = function useShowcaseAnnouncementEffect(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    const announce = useEffectEvent(() => {
      announceShowcaseLevel(context);
    });
    useEffect(() => {
      if (!context.options.loading) {
        announce();
      }
    }, [
      context.derived.filter.activeFilter,
      context.derived.metrics.announcedCount,
      context.options.cardFilter,
      context.derived.drill.displayNode,
      context.options.loading,
      context.options.setAnnouncement,
      context.options.showcaseName,
    ]);
  },
  useShowcaseFocusRestoreEffect = function useShowcaseFocusRestoreEffect(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    const restorePending = useEffectEvent(() => {
      restorePendingCardFocus(context);
    });
    useEffect(() => {
      if (!context.options.loading) {
        restorePending();
      }
    }, [context.drillKey, context.options.loading, context.options.sectionRef]);
  },
  useShowcaseViewEffects = function useShowcaseViewEffects(
    context: Readonly<ShowcaseViewContext>,
  ): void {
    useShowcaseIdRouteGuard(context);
    useShowcaseStaleNodeEffect(context);
    useShowcaseAnnouncementEffect(context);
    useShowcaseFocusRestoreEffect(context);
  },
  buildViewDisplayResult = function buildViewDisplayResult(
    context: Readonly<ShowcaseViewContext>,
  ): ShowcaseViewDisplayFields {
    return {
      activeFilter: context.derived.filter.activeFilter,
      announcedCount: context.derived.metrics.announcedCount,
      displayNode: context.derived.drill.displayNode,
      displayPath: context.derived.drill.displayPath,
      filterActive: context.derived.filter.isFilterActive,
      filterEmpty: isFilterEmptyState(
        context.derived.drill.displayNode?.children ?? context.options.nodes,
        context.derived.filter.filteredDisplayChildren,
        context.derived.filter.isFilterActive,
      ),
      filteredDisplayChildren: context.derived.filter.filteredDisplayChildren,
      isRootExpanded: context.derived.drill.displayNode === undefined,
    };
  },
  buildViewMetricResult = function buildViewMetricResult(
    context: Readonly<ShowcaseViewContext>,
  ): ShowcaseViewMetricFields {
    return {
      levelTotals: context.derived.metrics.levelTotals,
      meterAria: context.derived.metrics.meterAria,
      navigateTo: (targetIndex): void => {
        navigateToShowcaseIndex(context, targetIndex);
      },
      openNode: (node): void => {
        openShowcaseNode(context, node);
      },
      ownedPercent: calculateOwnedPercent(context.derived.metrics.levelTotals),
      urlDrillIds: context.derived.drill.urlDrillIds,
    };
  },
  useShowcaseViewResult = function useShowcaseViewResult(
    context: Readonly<ShowcaseViewContext>,
  ): UseShowcaseViewResult {
    return {
      ...buildViewDisplayResult(context),
      ...buildViewMetricResult(context),
    };
  },
  useDerivedView = function useDerivedView(
    options: Readonly<UseShowcaseViewOptions>,
    search: string,
  ): ShowcaseViewDerived {
    const { cardFilter, nodes } = options;
    return useMemo(
      () => resolveViewDerived({ cardFilter, nodes }, { search }),
      [cardFilter, nodes, search],
    );
  },
  useShowcaseView = function useShowcaseView(
    options: Readonly<UseShowcaseViewOptions>,
  ): UseShowcaseViewResult {
    const location = useLocation(),
      navigate = useNavigate(),
      restoreFocusReference = useRef<number | undefined>(undefined),
      derived = useDerivedView(options, location.search),
      context: ShowcaseViewContext = {
        derived,
        drillKey: derived.drill.urlDrillIds.join("/"),
        location,
        navigate,
        options,
        restoreFocusReference,
      };
    useShowcaseViewEffects(context);
    return useShowcaseViewResult(context);
  };

export default useShowcaseView;
