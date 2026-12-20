import {
  CARD_FILTERS,
  findNodeById,
  showcaseCardSelector,
  showcaseMeterAria,
} from "./showcaseScreen";
import type { CardFilter, CardFilterOption } from "./showcaseScreen";
import { SHOWCASE_ROUTES, showcaseNodeSearch } from "./routes";
import {
  catalogCounts,
  filterCatalogTree,
  findNodeIdPath,
  findNodePath,
} from "./showcaseTree";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PERCENT_SCALE } from "./percent";
import type { RefObject } from "react";
import type { ShowcaseNode } from "../types/domain";
import { chooseLazy } from "./chooseLazy";

interface UseShowcaseViewOptions {
  nodes: ShowcaseNode[];
  loading: boolean;
  cardFilter: CardFilter;
  showcaseId: number;
  showcaseName: string;
  sectionRef: RefObject<HTMLElement | null>;
  setAnnouncement: (message: string) => void;
}

// What the URL and the filter make of the tree: the drilled level, its cards,
// The counts and meter, and the live-region sentence. The keyboard hand-off
// After a level jump lives here too, because both read the same path.
export const useShowcaseView = function useShowcaseView({
  nodes,
  loading,
  cardFilter,
  showcaseId,
  showcaseName,
  sectionRef,
  setAnnouncement,
}: UseShowcaseViewOptions) {
  const location = useLocation(),
    navigate = useNavigate(),
    entryNode = new URLSearchParams(location.search).get("node"),
    urlDrillIds: number[] = chooseLazy(
      entryNode,
      () => findNodeIdPath(nodes, Number(entryNode)),
      () => [],
    ),
    currentPath: ShowcaseNode[] = findNodePath(nodes, urlDrillIds),
    currentNode: ShowcaseNode | undefined = currentPath.at(-1) ?? undefined,
    displayNode = chooseLazy(
      currentNode?.node_type === "category",
      () => undefined,
      () => currentNode,
    ),
    displayPath: ShowcaseNode[] = chooseLazy(
      displayNode,
      () => currentPath,
      () => [],
    ),
    displayChildren: ShowcaseNode[] = displayNode?.children ?? nodes,
    filterActive = cardFilter !== "all",
    filteredDisplayChildren: ShowcaseNode[] = chooseLazy(
      filterActive,
      () => filterCatalogTree(displayChildren, cardFilter),
      () => displayChildren,
    ),
    isRootExpanded = displayNode == undefined,
    // An empty Showcase already has its own invitation; a filter on it must not
    // Stack a second empty box on top.
    filterEmpty =
      filterActive &&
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
      filterActive,
      () => catalogCounts(filteredDisplayChildren).total,
      () => levelTotals.total,
    ),
    // Card to refocus after a drill or a level jump.
    restoreFocusNodeIdRef = useRef<number | undefined>(undefined),
    drillKey = urlDrillIds.join("/");

  let openNode = function openNode(node: ShowcaseNode | undefined) {
      if (!node || node.node_type === "category") {
        return;
      }

      restoreFocusNodeIdRef.current = node.id;
      void navigate({ search: showcaseNodeSearch(node.id) });
    },
    navigateTo = function navigateTo(targetIndex: number) {
      restoreFocusNodeIdRef.current = displayNode?.id ?? undefined;
      let rawTargetId, target, targetId;
      if (targetIndex < 0) {
        rawTargetId = undefined;
      } else {
        rawTargetId = urlDrillIds[targetIndex] ?? undefined;
      }

      if (rawTargetId == undefined) {
        target = undefined;
      } else {
        target = findNodeById(nodes, rawTargetId);
      }

      if (target?.node_type === "category") {
        targetId = undefined;
      } else {
        targetId = rawTargetId;
      }

      void navigate({ search: showcaseNodeSearch(targetId) });
    },
    ownedPercentValue;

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
    if (loading || !entryNode) {
      return;
    }

    if (findNodeIdPath(nodes, Number(entryNode)).length === 0) {
      const params = new URLSearchParams(location.search);
      params.delete("node");
      {
        const text = params.toString();
        let searchValue;
        if (text) {
          searchValue = `?${text}`;
        } else {
          searchValue = "";
        }
        void navigate(
          {
            hash: location.hash,
            pathname: location.pathname,
            search: searchValue,
          },
          { replace: true },
        );
      }
    }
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

    let name, noun, filterSuffix;
    if (displayNode) {
      name = displayNode.name;
    } else {
      name = showcaseName;
    }

    if (announcedCount === 1) {
      noun = "card";
    } else {
      noun = "cards";
    }

    // A filter change re-announces on purpose: the count is the answer to the
    // Filter, so the live region names the filter it counted.
    if (cardFilter !== "all") {
      filterSuffix = `, ${activeFilter.label.toLowerCase()} filter`;
    } else {
      filterSuffix = "";
    }

    setAnnouncement(`${name}, ${announcedCount} ${noun}${filterSuffix}`);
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

    const nodeId = restoreFocusNodeIdRef.current;

    if (nodeId == undefined) {
      return;
    }

    restoreFocusNodeIdRef.current = undefined;

    {
      const card = sectionRef.current?.querySelector<HTMLElement>(
        showcaseCardSelector(nodeId),
      );

      card?.focus();
    }
  }, [drillKey, loading, sectionRef]);

  if (levelTotals.total) {
    ownedPercentValue = Math.round(
      (levelTotals.owned / levelTotals.total) * PERCENT_SCALE,
    );
  } else {
    ownedPercentValue = 0;
  }
  return {
    activeFilter,
    announcedCount,
    displayNode,
    displayPath,
    filterActive,
    filterEmpty,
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
