/* oxlint-disable eslint/max-lines-per-function -- The showcase-view-helpers module keeps the ported React structure and co-located handlers. */
import type { CardFilter, CardFilterOption } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "./showcase-tree";

const { findNodeById: findNodeByIdSolid } = showcaseTreeModule,
  resolveNavigateTargetIdSolid = function resolveNavigateTargetIdSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    urlDrillIdsSolid: readonly number[],
    targetIndexSolid: number,
  ): number | undefined {
    let rawTargetIdSolid: number | undefined =
      urlDrillIdsSolid[targetIndexSolid];
    if (targetIndexSolid < 0) {
      rawTargetIdSolid = undefined;
    }

    if (rawTargetIdSolid === undefined) {
      return undefined;
    }

    const targetSolid = findNodeByIdSolid(nodesSolid, rawTargetIdSolid);
    if (targetSolid?.node_type === "category") {
      return undefined;
    }
    return rawTargetIdSolid;
  },
  searchQuerySuffixSolid = function searchQuerySuffixSolid(
    textSolid: string,
  ): string {
    if (textSolid) {
      return `?${textSolid}`;
    }
    return "";
  },
  searchWithoutNodeSolid = function searchWithoutNodeSolid(
    searchSolid: string,
  ): string {
    const parametersSolid = new URLSearchParams(searchSolid);
    parametersSolid.delete("node");
    return searchQuerySuffixSolid(parametersSolid.toString());
  },
  showcaseDisplayNameSolid = function showcaseDisplayNameSolid(
    displayNodeSolid: DomainTypes.ShowcaseNode | undefined,
    showcaseNameSolid: string,
  ): string | undefined {
    if (displayNodeSolid) {
      return displayNodeSolid.name;
    }
    return showcaseNameSolid;
  },
  showcaseCountNounSolid = function showcaseCountNounSolid(
    countSolid: number,
  ): string {
    if (countSolid === 1) {
      return "card";
    }
    return "cards";
  },
  showcaseFilterSuffixSolid = function showcaseFilterSuffixSolid(
    cardFilterSolid: CardFilter,
    activeFilterSolid: CardFilterOption,
  ): string {
    if (cardFilterSolid !== "all") {
      return `, ${activeFilterSolid.label.toLowerCase()} filter`;
    }
    return "";
  },
  showcaseAnnouncementSolid = function showcaseAnnouncementSolid({
    activeFilter: activeFilterSolid,
    announcedCount: announcedCountSolid,
    cardFilter: cardFilterSolid,
    displayNode: displayNodeSolid,
    showcaseName: showcaseNameSolid,
  }: {
    readonly activeFilter: CardFilterOption;
    readonly announcedCount: number;
    readonly cardFilter: CardFilter;
    readonly displayNode: DomainTypes.ShowcaseNode | undefined;
    readonly showcaseName: string;
  }): string {
    const nameSolid = showcaseDisplayNameSolid(
        displayNodeSolid,
        showcaseNameSolid,
      ),
      nounSolid = showcaseCountNounSolid(announcedCountSolid),
      filterSuffixSolid = showcaseFilterSuffixSolid(
        cardFilterSolid,
        activeFilterSolid,
      );
    return `${nameSolid}, ${announcedCountSolid} ${nounSolid}${filterSuffixSolid}`;
  },
  showcaseViewHelpersModuleSolid = {
    resolveNavigateTargetId: resolveNavigateTargetIdSolid,
    searchWithoutNode: searchWithoutNodeSolid,
    showcaseAnnouncement: showcaseAnnouncementSolid,
  };

export default showcaseViewHelpersModuleSolid;
