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

const { CARD_FILTERS, showcaseMeterAria } = showcaseScreenModule,
  { catalogCounts, filterCatalogTree } = showcaseTreeModule,
  { buildShowcaseTreeIndex, findNodeIdPathFromIndex } = showcaseTreeIndexModule,
  resolveEntryNode = function resolveEntryNode(search: string): string | null {
    const parameters = new URLSearchParams(search);
    return parameters.get("node");
  },
  resolveUrlDrillIds = function resolveUrlDrillIds(
    index: Readonly<ReturnType<typeof buildShowcaseTreeIndex>>,
    entryNode: string | null,
  ): readonly number[] {
    return chooseLazy(
      entryNode,
      () => findNodeIdPathFromIndex(index, Number(entryNode)),
      () => [],
    );
  },
  resolveDrillPathNodes = function resolveDrillPathNodes(
    index: Readonly<ReturnType<typeof buildShowcaseTreeIndex>>,
    urlDrillIds: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const currentPath: DomainTypes.ShowcaseNode[] = [];
    for (const id of urlDrillIds) {
      const entry = index.byId[id],
        expectedParent = currentPath.at(-1)?.id;
      if (!entry || entry.parentId !== expectedParent) {
        break;
      }
      currentPath.push(entry.node);
    }
    return currentPath;
  },
  resolveDrillPath = function resolveDrillPath(
    index: Readonly<ReturnType<typeof buildShowcaseTreeIndex>>,
    urlDrillIds: readonly number[],
  ): ShowcaseDrillPath {
    const currentPath = resolveDrillPathNodes(index, urlDrillIds),
      currentNode = currentPath.at(-1),
      displayNode = chooseLazy(
        currentNode?.node_type === "category",
        (): undefined => undefined,
        () => currentNode,
      );
    return {
      displayNode,
      displayPath: chooseLazy(
        displayNode,
        () => currentPath,
        () => [],
      ),
    };
  },
  resolveShowcaseDrill = function resolveShowcaseDrill(
    index: Readonly<ReturnType<typeof buildShowcaseTreeIndex>>,
    entryNode: string | null,
  ): ShowcaseDrillState {
    const urlDrillIds = resolveUrlDrillIds(index, entryNode),
      path = resolveDrillPath(index, urlDrillIds);
    return {
      displayNode: path.displayNode,
      displayPath: path.displayPath,
      urlDrillIds,
    };
  },
  resolveShowcaseFilter = function resolveShowcaseFilter(
    displayChildren: readonly DomainTypes.ShowcaseNode[],
    cardFilter: CardFilter,
  ): ShowcaseFilterState {
    const isFilterActive = cardFilter !== "all",
      filteredDisplayChildren = chooseLazy(
        isFilterActive,
        () => filterCatalogTree(displayChildren, cardFilter),
        () => displayChildren,
      ),
      activeFilter =
        CARD_FILTERS.find((filter) => filter.value === cardFilter) ??
        CARD_FILTERS[0];
    return { activeFilter, filteredDisplayChildren, isFilterActive };
  },
  resolveLevelMetrics = function resolveLevelMetrics(
    displayChildren: readonly DomainTypes.ShowcaseNode[],
    filteredDisplayChildren: readonly DomainTypes.ShowcaseNode[],
    isFilterActive: boolean,
  ): LevelMetrics {
    const levelTotals = catalogCounts(displayChildren),
      announcedCount = chooseLazy(
        isFilterActive,
        () => catalogCounts(filteredDisplayChildren).total,
        () => levelTotals.total,
      );
    return {
      announcedCount,
      levelTotals,
      meterAria: showcaseMeterAria(levelTotals),
    };
  },
  isFilterEmptyState = function isFilterEmptyState(
    displayChildren: readonly DomainTypes.ShowcaseNode[],
    filteredDisplayChildren: readonly DomainTypes.ShowcaseNode[],
    isFilterActive: boolean,
  ): boolean {
    return (
      isFilterActive &&
      filteredDisplayChildren.length === 0 &&
      displayChildren.length > 0
    );
  },
  calculateOwnedPercent = function calculateOwnedPercent(
    levelTotals: Readonly<CatalogCounts>,
  ): number {
    let ownedPercentValue = 0;
    if (levelTotals.total) {
      ownedPercentValue = Math.round(
        (levelTotals.owned / levelTotals.total) * PERCENT_SCALE,
      );
    }
    return ownedPercentValue;
  },
  resolveFilterAndMetrics = function resolveFilterAndMetrics(
    options: Readonly<ShowcaseViewDerivedOptions>,
    drill: Readonly<ShowcaseDrillState>,
  ): { readonly filter: ShowcaseFilterState; readonly metrics: LevelMetrics } {
    const displayChildren = drill.displayNode?.children ?? options.nodes,
      filter = resolveShowcaseFilter(displayChildren, options.cardFilter),
      metrics = resolveLevelMetrics(
        displayChildren,
        filter.filteredDisplayChildren,
        filter.isFilterActive,
      );
    return { filter, metrics };
  },
  resolveViewDerived = function resolveViewDerived(
    options: Readonly<ShowcaseViewDerivedOptions>,
    location: Readonly<Pick<ShowcaseLocationView, "search">>,
  ): ShowcaseViewDerived {
    const entryNode = resolveEntryNode(location.search),
      index = buildShowcaseTreeIndex(options.nodes),
      drill = resolveShowcaseDrill(index, entryNode),
      { filter, metrics } = resolveFilterAndMetrics(options, drill);
    return {
      drill,
      entryNode,
      entryNodeFound: Boolean(entryNode) && drill.urlDrillIds.length > 0,
      filter,
      metrics,
    };
  },
  showcaseViewState = {
    calculateOwnedPercent,
    isFilterEmptyState,
    resolveViewDerived,
  };

export default showcaseViewState;
