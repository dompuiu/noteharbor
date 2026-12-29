/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, unicorn-js/no-adjacent-block-comments -- The use-showcase-view-state module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import showcaseScreenModule, {
  type CardFilter,
  type CardFilterOption,
  type MeterAria,
} from "./showcase-screen";
import showcaseTreeModule, { type CatalogCounts } from "./showcase-tree";
import type DomainTypes from "../types/domain";
import PERCENT_SCALE from "./percent";
import chooseLazy from "./choose-lazy";
import showcaseTreeIndexModule from "./showcase-tree-index";

interface ShowcaseViewOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly loading: boolean;
  readonly cardFilter: CardFilter;
  readonly showcaseId: number;
  readonly showcaseName: string;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setAnnouncement: (message: string) => void;
}

type ShowcaseViewDerivedOptions = Readonly<
  Pick<ShowcaseViewOptions, "cardFilter" | "nodes">
>;

interface ShowcaseLocationView {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface ShowcaseDrillPath {
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly displayPath: readonly DomainTypes.ShowcaseNode[];
}

interface ShowcaseDrillState extends ShowcaseDrillPath {
  readonly urlDrillIds: readonly number[];
}

interface ShowcaseFilterState {
  readonly activeFilter: CardFilterOption;
  readonly filteredDisplayChildren: readonly DomainTypes.ShowcaseNode[];
  readonly isFilterActive: boolean;
}

interface LevelMetrics {
  readonly announcedCount: number;
  readonly levelTotals: CatalogCounts;
  readonly meterAria: MeterAria;
}

interface ShowcaseViewDerived {
  readonly drill: ShowcaseDrillState;
  readonly entryNode: string | null;
  readonly entryNodeFound: boolean;
  readonly filter: ShowcaseFilterState;
  readonly metrics: LevelMetrics;
}

const {
    CARD_FILTERS: CARD_FILTERSSolid,
    /* jscpd:ignore-end */
    showcaseMeterAria: showcaseMeterAriaSolid,
  } = showcaseScreenModule,
  {
    catalogCounts: catalogCountsSolid,
    filterCatalogTree: filterCatalogTreeSolid,
  } = showcaseTreeModule,
  {
    buildShowcaseTreeIndex: buildShowcaseTreeIndexSolid,
    findNodeIdPathFromIndex: findNodeIdPathFromIndexSolid,
  } = showcaseTreeIndexModule,
  resolveEntryNodeSolid = function resolveEntryNodeSolid(
    searchSolid: string,
  ): string | null {
    const parametersSolid = new URLSearchParams(searchSolid);
    return parametersSolid.get("node");
  },
  resolveUrlDrillIdsSolid = function resolveUrlDrillIdsSolid(
    indexSolid: Readonly<ReturnType<typeof buildShowcaseTreeIndexSolid>>,
    entryNodeSolid: string | null,
  ): readonly number[] {
    return chooseLazy(
      entryNodeSolid,
      () => findNodeIdPathFromIndexSolid(indexSolid, Number(entryNodeSolid)),
      () => [],
    );
  },
  resolveDrillPathNodesSolid = function resolveDrillPathNodesSolid(
    indexSolid: Readonly<ReturnType<typeof buildShowcaseTreeIndexSolid>>,
    urlDrillIdsSolid: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const currentPathSolid: DomainTypes.ShowcaseNode[] = [];
    for (const idSolid of urlDrillIdsSolid) {
      const entrySolid = indexSolid.byId[idSolid],
        expectedParentSolid = currentPathSolid.at(-1)?.id;
      if (!entrySolid || entrySolid.parentId !== expectedParentSolid) {
        break;
      }
      currentPathSolid.push(entrySolid.node);
    }
    return currentPathSolid;
  },
  resolveDrillPathSolid = function resolveDrillPathSolid(
    indexSolid: Readonly<ReturnType<typeof buildShowcaseTreeIndexSolid>>,
    urlDrillIdsSolid: readonly number[],
  ): ShowcaseDrillPath {
    const currentPathSolid = resolveDrillPathNodesSolid(
        indexSolid,
        urlDrillIdsSolid,
      ),
      currentNodeSolid = currentPathSolid.at(-1),
      displayNodeSolid = chooseLazy(
        currentNodeSolid?.node_type === "category",
        (): undefined => undefined,
        () => currentNodeSolid,
      );
    return {
      displayNode: displayNodeSolid,
      displayPath: chooseLazy(
        displayNodeSolid,
        () => currentPathSolid,
        () => [],
      ),
    };
  },
  resolveShowcaseDrillSolid = function resolveShowcaseDrillSolid(
    indexSolid: Readonly<ReturnType<typeof buildShowcaseTreeIndexSolid>>,
    entryNodeSolid: string | null,
  ): ShowcaseDrillState {
    const urlDrillIdsSolid = resolveUrlDrillIdsSolid(
        indexSolid,
        entryNodeSolid,
      ),
      pathSolid = resolveDrillPathSolid(indexSolid, urlDrillIdsSolid);
    return {
      displayNode: pathSolid.displayNode,
      displayPath: pathSolid.displayPath,
      urlDrillIds: urlDrillIdsSolid,
    };
  },
  resolveShowcaseFilterSolid = function resolveShowcaseFilterSolid(
    displayChildrenSolid: readonly DomainTypes.ShowcaseNode[],
    cardFilterSolid: CardFilter,
  ): ShowcaseFilterState {
    const isFilterActiveSolid = cardFilterSolid !== "all",
      filteredDisplayChildrenSolid = chooseLazy(
        isFilterActiveSolid,
        () => filterCatalogTreeSolid(displayChildrenSolid, cardFilterSolid),
        () => displayChildrenSolid,
      ),
      activeFilterSolid =
        CARD_FILTERSSolid.find(
          (filterSolid) => filterSolid.value === cardFilterSolid,
        ) ?? CARD_FILTERSSolid[0];
    return {
      activeFilter: activeFilterSolid,
      filteredDisplayChildren: filteredDisplayChildrenSolid,
      isFilterActive: isFilterActiveSolid,
    };
  },
  resolveLevelMetricsSolid = function resolveLevelMetricsSolid(
    displayChildrenSolid: readonly DomainTypes.ShowcaseNode[],
    filteredDisplayChildrenSolid: readonly DomainTypes.ShowcaseNode[],
    isFilterActiveSolid: boolean,
  ): LevelMetrics {
    const levelTotalsSolid = catalogCountsSolid(displayChildrenSolid),
      announcedCountSolid = chooseLazy(
        isFilterActiveSolid,
        () => catalogCountsSolid(filteredDisplayChildrenSolid).total,
        () => levelTotalsSolid.total,
      );
    return {
      announcedCount: announcedCountSolid,
      levelTotals: levelTotalsSolid,
      meterAria: showcaseMeterAriaSolid(levelTotalsSolid),
    };
  },
  isFilterEmptyStateSolid = function isFilterEmptyStateSolid(
    displayChildrenSolid: readonly DomainTypes.ShowcaseNode[],
    filteredDisplayChildrenSolid: readonly DomainTypes.ShowcaseNode[],
    isFilterActiveSolid: boolean,
  ): boolean {
    return (
      isFilterActiveSolid &&
      filteredDisplayChildrenSolid.length === 0 &&
      displayChildrenSolid.length > 0
    );
  },
  calculateOwnedPercentSolid = function calculateOwnedPercentSolid(
    levelTotalsSolid: Readonly<CatalogCounts>,
  ): number {
    let ownedPercentValueSolid = 0;
    if (levelTotalsSolid.total) {
      ownedPercentValueSolid = Math.round(
        (levelTotalsSolid.owned / levelTotalsSolid.total) * PERCENT_SCALE,
      );
    }
    return ownedPercentValueSolid;
  },
  resolveFilterAndMetricsSolid = function resolveFilterAndMetricsSolid(
    optionsSolid: Readonly<ShowcaseViewDerivedOptions>,
    drillSolid: Readonly<ShowcaseDrillState>,
  ): { readonly filter: ShowcaseFilterState; readonly metrics: LevelMetrics } {
    const displayChildrenSolid =
        drillSolid.displayNode?.children ?? optionsSolid.nodes,
      filterSolid = resolveShowcaseFilterSolid(
        displayChildrenSolid,
        optionsSolid.cardFilter,
      ),
      metricsSolid = resolveLevelMetricsSolid(
        displayChildrenSolid,
        filterSolid.filteredDisplayChildren,
        filterSolid.isFilterActive,
      );
    return { filter: filterSolid, metrics: metricsSolid };
  },
  resolveViewDerivedSolid = function resolveViewDerivedSolid(
    optionsSolid: Readonly<ShowcaseViewDerivedOptions>,
    locationSolid: Readonly<Pick<ShowcaseLocationView, "search">>,
  ): ShowcaseViewDerived {
    const entryNodeSolid = resolveEntryNodeSolid(locationSolid.search),
      indexSolid = buildShowcaseTreeIndexSolid(optionsSolid.nodes),
      drillSolid = resolveShowcaseDrillSolid(indexSolid, entryNodeSolid),
      { filter: filterSolid, metrics: metricsSolid } =
        resolveFilterAndMetricsSolid(optionsSolid, drillSolid);
    return {
      drill: drillSolid,
      entryNode: entryNodeSolid,
      entryNodeFound:
        Boolean(entryNodeSolid) && drillSolid.urlDrillIds.length > 0,
      filter: filterSolid,
      metrics: metricsSolid,
    };
  },
  showcaseViewStateSolid = {
    calculateOwnedPercent: calculateOwnedPercentSolid,
    isFilterEmptyState: isFilterEmptyStateSolid,
    resolveViewDerived: resolveViewDerivedSolid,
  };

export default showcaseViewStateSolid;
