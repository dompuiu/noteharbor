import type { CardFilter, CardFilterOption } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "./showcase-tree";

const { findNodeById } = showcaseTreeModule,
  resolveNavigateTargetId = function resolveNavigateTargetId(
    nodes: readonly DomainTypes.ShowcaseNode[],
    urlDrillIds: readonly number[],
    targetIndex: number,
  ): number | undefined {
    let rawTargetId: number | undefined = urlDrillIds[targetIndex];
    if (targetIndex < 0) {
      rawTargetId = undefined;
    }

    if (rawTargetId === undefined) {
      return undefined;
    }

    const target = findNodeById(nodes, rawTargetId);
    if (target?.node_type === "category") {
      return undefined;
    }
    return rawTargetId;
  },
  searchQuerySuffix = function searchQuerySuffix(text: string): string {
    if (text) {
      return `?${text}`;
    }
    return "";
  },
  searchWithoutNode = function searchWithoutNode(search: string): string {
    const parameters = new URLSearchParams(search);
    parameters.delete("node");
    return searchQuerySuffix(parameters.toString());
  },
  showcaseDisplayName = function showcaseDisplayName(
    displayNode: DomainTypes.ShowcaseNode | undefined,
    showcaseName: string,
  ): string | undefined {
    if (displayNode) {
      return displayNode.name;
    }
    return showcaseName;
  },
  showcaseCountNoun = function showcaseCountNoun(count: number): string {
    if (count === 1) {
      return "card";
    }
    return "cards";
  },
  showcaseFilterSuffix = function showcaseFilterSuffix(
    cardFilter: CardFilter,
    activeFilter: CardFilterOption,
  ): string {
    if (cardFilter !== "all") {
      return `, ${activeFilter.label.toLowerCase()} filter`;
    }
    return "";
  },
  showcaseAnnouncement = function showcaseAnnouncement({
    activeFilter,
    announcedCount,
    cardFilter,
    displayNode,
    showcaseName,
  }: {
    readonly activeFilter: CardFilterOption;
    readonly announcedCount: number;
    readonly cardFilter: CardFilter;
    readonly displayNode: DomainTypes.ShowcaseNode | undefined;
    readonly showcaseName: string;
  }): string {
    const name = showcaseDisplayName(displayNode, showcaseName),
      noun = showcaseCountNoun(announcedCount),
      filterSuffix = showcaseFilterSuffix(cardFilter, activeFilter);
    return `${name}, ${announcedCount} ${noun}${filterSuffix}`;
  },
  showcaseViewHelpersModule = {
    resolveNavigateTargetId,
    searchWithoutNode,
    showcaseAnnouncement,
  };

export default showcaseViewHelpersModule;
