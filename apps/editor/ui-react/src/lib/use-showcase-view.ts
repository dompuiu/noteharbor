import showcaseScreenModule, {
  type CardFilter,
  type CardFilterOption,
  type MeterAria,
} from "./showcase-screen";
import showcaseTreeModule, { type CatalogCounts } from "./showcase-tree";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type DomainTypes from "../types/domain";
import PERCENT_SCALE from "./percent";
import chooseLazy from "./choose-lazy";
import routesModule from "./routes";
import showcaseViewHelpersModule from "./showcase-view-helpers";

interface UseShowcaseViewOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly loading: boolean;
  readonly cardFilter: CardFilter;
  readonly showcaseId: number;
  readonly showcaseName: string;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setAnnouncement: (message: string) => void;
}

// What the URL and the filter make of the tree: the drilled level, its cards,
// The counts and meter, and the live-region sentence. The keyboard hand-off
// After a level jump lives here too, because both read the same path.
const { CARD_FILTERS, showcaseCardSelector, showcaseMeterAria } =
    showcaseScreenModule,
  { SHOWCASE_ROUTES, showcaseNodeSearch } = routesModule,
  { catalogCounts, filterCatalogTree, findNodeIdPath, findNodePath } =
    showcaseTreeModule,
  { resolveNavigateTargetId, searchWithoutNode, showcaseAnnouncement } =
    showcaseViewHelpersModule,
  useShowcaseView = function useShowcaseView({
    nodes,
    loading,
    cardFilter,
    showcaseId,
    showcaseName,
    sectionRef,
    setAnnouncement,
  }: UseShowcaseViewOptions): {
    activeFilter: CardFilterOption;
    announcedCount: number;
    displayNode: DomainTypes.ShowcaseNode | undefined;
    displayPath: readonly DomainTypes.ShowcaseNode[];
    filterActive: boolean;
    filterEmpty: boolean;
    filteredDisplayChildren: readonly DomainTypes.ShowcaseNode[];
    isRootExpanded: boolean;
    levelTotals: CatalogCounts;
    meterAria: MeterAria;
    navigateTo: (targetIndex: number) => void;
    openNode: (node: DomainTypes.ShowcaseNode | undefined) => void;
    ownedPercent: number;
    urlDrillIds: readonly number[];
  } {
    const location = useLocation(),
      navigate = useNavigate(),
      searchParameters = new URLSearchParams(location.search),
      entryNode = searchParameters.get("node"),
      urlDrillIds: readonly number[] = chooseLazy(
        entryNode,
        () => findNodeIdPath(nodes, Number(entryNode)),
        () => [],
      ),
      currentPath: readonly DomainTypes.ShowcaseNode[] = findNodePath(
        nodes,
        urlDrillIds,
      ),
      currentNode: DomainTypes.ShowcaseNode | undefined =
        currentPath.at(-1) ?? undefined,
      displayNode = chooseLazy(
        currentNode?.node_type === "category",
        (): undefined => {},
        () => currentNode,
      ),
      displayPath: readonly DomainTypes.ShowcaseNode[] = chooseLazy(
        displayNode,
        () => currentPath,
        () => [],
      ),
      displayChildren: readonly DomainTypes.ShowcaseNode[] =
        displayNode?.children ?? nodes,
      isFilterActive = cardFilter !== "all",
      filteredDisplayChildren: readonly DomainTypes.ShowcaseNode[] = chooseLazy(
        isFilterActive,
        () => filterCatalogTree(displayChildren, cardFilter),
        () => displayChildren,
      ),
      isRootExpanded = displayNode === undefined,
      // An empty Showcase already has its own invitation; a filter on it must not
      // Stack a second empty box on top.
      isFilterEmpty =
        isFilterActive &&
        filteredDisplayChildren.length === 0 &&
        displayChildren.length > 0,
      activeFilter: CardFilterOption =
        CARD_FILTERS.find((filter) => filter.value === cardFilter) ??
        CARD_FILTERS[0],
      // One slide per owned card: a catalog entry uses its primary, a note leaf
      // Its own Note. Seen and unseen cards are skipped. A presentation-only
      // Showcase reads note leaves through the same owned flag.
      levelTotals = catalogCounts(displayChildren),
      meterAria = showcaseMeterAria(levelTotals),
      // The chips and the meter describe the level on screen, never the whole
      // Showcase: drilled into a Grouping, "All 3" has to agree with the three
      // Cards beneath it. At the root the two readings are the same.
      announcedCount = chooseLazy(
        isFilterActive,
        () => catalogCounts(filteredDisplayChildren).total,
        () => levelTotals.total,
      ),
      // Card to refocus after a drill or a level jump.
      restoreFocusNodeIdReference = useRef<number | undefined>(undefined),
      drillKey = urlDrillIds.join("/"),
      openNode = function openNode(
        node: DomainTypes.ShowcaseNode | undefined,
      ): void {
        if (!node || node.node_type === "category") {
          return;
        }

        restoreFocusNodeIdReference.current = node.id;
        void navigate({ search: showcaseNodeSearch(node.id) });
      },
      navigateTo = function navigateTo(targetIndex: number): void {
        restoreFocusNodeIdReference.current = displayNode?.id ?? undefined;
        const targetId = resolveNavigateTargetId(
          nodes,
          urlDrillIds,
          targetIndex,
        );
        void navigate({ search: showcaseNodeSearch(targetId) });
      };

    // The hub-owned `new` draft route is retired: a showcase row exists before
    // Its view opens, so a non-numeric id can only be a stale bookmark.
    useEffect(() => {
      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        void navigate(SHOWCASE_ROUTES.showcases, { replace: true });
      }
    }, [navigate, showcaseId]);

    // A `?node=` that no longer resolves falls back to the root, keeping the
    // Editor hash beside it.
    useEffect(() => {
      if (
        loading ||
        entryNode === null ||
        entryNode === "" ||
        findNodeIdPath(nodes, Number(entryNode)).length > 0
      ) {
        return;
      }

      const searchValue = searchWithoutNode(location.search);
      void navigate(
        {
          hash: location.hash,
          pathname: location.pathname,
          search: searchValue,
        },
        { replace: true },
      );
    }, [
      entryNode,
      loading,
      location.hash,
      location.pathname,
      location.search,
      navigate,
      nodes,
    ]);

    useEffect(() => {
      if (loading) {
        return;
      }

      // A filter change re-announces on purpose: the count is the answer to the
      // Filter, so the live region names the filter it counted.
      setAnnouncement(
        showcaseAnnouncement({
          activeFilter,
          announcedCount,
          cardFilter,
          displayNode,
          showcaseName,
        }),
      );
    }, [
      activeFilter,
      announcedCount,
      cardFilter,
      displayNode,
      loading,
      setAnnouncement,
      showcaseName,
    ]);

    useEffect(() => {
      if (loading) {
        return;
      }

      const nodeId = restoreFocusNodeIdReference.current;

      if (nodeId === undefined) {
        return;
      }

      restoreFocusNodeIdReference.current = undefined;

      {
        const card = sectionRef.current?.querySelector<HTMLElement>(
          showcaseCardSelector(nodeId),
        );

        card?.focus();
      }
    }, [drillKey, loading, sectionRef]);

    let ownedPercentValue = 0;
    if (levelTotals.total) {
      ownedPercentValue = Math.round(
        (levelTotals.owned / levelTotals.total) * PERCENT_SCALE,
      );
    }
    return {
      activeFilter,
      announcedCount,
      displayNode,
      displayPath,
      filterActive: isFilterActive,
      filterEmpty: isFilterEmpty,
      filteredDisplayChildren,
      isRootExpanded,
      levelTotals,
      meterAria,
      navigateTo,
      openNode,
      ownedPercent: ownedPercentValue,
      urlDrillIds,
    };
  };

export default useShowcaseView;
