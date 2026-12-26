"use no memo";

import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "../lib/showcase-tree";

interface GroupingContents {
  readonly notes: number;
  readonly entries: number;
  readonly groupings: number;
}

interface GroupingContentProperties {
  readonly action: LockedReactNode;
  readonly cover: LockedReactNode;
  readonly nodeName: string | undefined;
  readonly springing: boolean;
  readonly summary: LockedReactNode;
  readonly total: number;
}

interface GroupingContentOptions extends GroupingContentProperties {
  readonly rail: boolean;
}

interface GroupingRailWellProperties {
  readonly cover: LockedReactNode;
  readonly springing: boolean;
}

interface GroupingRailBodyProperties {
  readonly nodeName: string | undefined;
  readonly summary: LockedReactNode;
  readonly total: number;
}

// The spring's progress bar is drawn inside the photo well, not on the cell:
// The hold fills under the picture, the same place the prototype puts it.
const { isCatalogEntry } = showcaseTreeModule,
  SpringMeter = function SpringMeter(): JSX.Element {
    return <span aria-hidden="true" className="showcase-spring-meter" />;
  },
  countLabel = function countLabel(
    count: number,
    singular: string,
    plural: string,
  ): string {
    let text = plural;
    if (count === 1) {
      text = singular;
    }
    return `${count} ${text}`;
  },
  countContents = function countContents(
    children: readonly DomainTypes.ShowcaseNode[],
  ): GroupingContents {
    return {
      entries: children.filter((child) => isCatalogEntry(child)).length,
      groupings: children.filter((node) => node.node_type === "grouping")
        .length,
      notes: children.filter((node) => node.node_type === "note").length,
    };
  },
  groupingPartLabel = function groupingPartLabel(
    count: number,
    singular: string,
    plural: string,
  ): string {
    if (count > 0) {
      return countLabel(count, singular, plural);
    }

    return "";
  },
  // The footer states what sits directly inside the Grouping. Notes, catalog
  // Placeholders and nested Groupings each get their own count; an empty
  // Grouping says so instead of printing three zeroes.
  groupingContents = function groupingContents({
    notes,
    entries,
    groupings,
  }: GroupingContents): string {
    if (notes + entries + groupings === 0) {
      return "No items yet";
    }

    const parts = [
      groupingPartLabel(notes, "note", "notes"),
      groupingPartLabel(entries, "placeholder", "placeholders"),
      groupingPartLabel(groupings, "grouping", "groupings"),
    ];

    return parts.filter(Boolean).join(" · ");
  },
  FolderIconPath = function FolderIconPath(): JSX.Element {
    return (
      <path
        d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    );
  },
  FolderIcon = function FolderIcon({
    elementClass,
  }: {
    readonly elementClass: string;
  }): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className={elementClass}
        focusable="false"
        height="14"
        viewBox="0 0 24 24"
        width="14"
      >
        <FolderIconPath />
      </svg>
    );
  },
  GroupingCoverPhoto = function GroupingCoverPhoto({
    coverPath,
  }: {
    readonly coverPath: string;
  }): JSX.Element {
    return (
      <img
        alt=""
        className="showcase-grouping-photo"
        decoding="async"
        loading="lazy"
        src={coverPath}
      />
    );
  },
  GroupingCover = function GroupingCover({
    coverPath,
  }: {
    readonly coverPath: string | undefined;
  }): JSX.Element {
    if (coverPath !== undefined && coverPath !== "") {
      return <GroupingCoverPhoto coverPath={coverPath} />;
    }

    return (
      <span aria-hidden="true" className="showcase-grouping-empty">
        <FolderIcon elementClass="showcase-grouping-empty-icon" />
        <span>No cover</span>
      </span>
    );
  },
  railStatsNode = function railStatsNode(total: number): ReactNode {
    if (total <= 0) {
      return undefined;
    }

    let unit = "items";

    if (total === 1) {
      unit = "item";
    }

    return (
      <span className="showcase-grouping-rail-stats">
        <span className="showcase-grouping-rail-count">{total}</span>
        <span className="showcase-grouping-rail-unit">{unit}</span>
      </span>
    );
  },
  GroupingKicker = function GroupingKicker(): JSX.Element {
    return (
      <span className="showcase-grouping-kicker">
        <FolderIcon elementClass="showcase-grouping-kicker-icon" />
        <span>Grouping</span>
      </span>
    );
  },
  GroupingRailWell = function GroupingRailWell({
    cover,
    springing,
  }: GroupingRailWellProperties): JSX.Element {
    return (
      <span className="showcase-grouping-well">
        {cover}
        {springing && <SpringMeter />}
      </span>
    );
  },
  GroupingRailBody = function GroupingRailBody({
    nodeName,
    summary,
    total,
  }: GroupingRailBodyProperties): JSX.Element {
    return (
      <span className="showcase-grouping-rail-body">
        <span aria-hidden="true" className="showcase-grouping-rail-gutter" />
        <GroupingKicker />
        <span className="showcase-grouping-name-text">{nodeName}</span>
        {summary}
        {railStatsNode(total)}
      </span>
    );
  },
  GroupingRailContent = function GroupingRailContent(
    properties: GroupingContentProperties,
  ): JSX.Element {
    return (
      <>
        <span className="showcase-grouping-rail-main">
          <GroupingRailWell
            cover={properties.cover}
            springing={properties.springing}
          />
          <GroupingRailBody
            nodeName={properties.nodeName}
            summary={properties.summary}
            total={properties.total}
          />
        </span>
        {properties.action}
      </>
    );
  },
  GroupingLabelsContent = function GroupingLabelsContent(
    properties: GroupingContentProperties,
  ): JSX.Element {
    return (
      <>
        <span className="showcase-grouping-head">
          <FolderIcon elementClass="showcase-grouping-head-icon" />
          <span className="showcase-grouping-name-text">
            {properties.nodeName}
          </span>
        </span>
        <span className="showcase-grouping-well">
          {properties.cover}
          {properties.springing && <SpringMeter />}
        </span>
        <span className="showcase-grouping-meta">{properties.summary}</span>
        {properties.action}
      </>
    );
  },
  GroupingContent = function GroupingContent({
    rail,
    ...properties
  }: GroupingContentOptions): JSX.Element {
    if (rail) {
      return <GroupingRailContent {...properties} />;
    }

    return <GroupingLabelsContent {...properties} />;
  },
  showcaseGroupingPartsModule = {
    GroupingContent,
    GroupingCover,
    countContents,
    groupingContents,
  };

export default showcaseGroupingPartsModule;
