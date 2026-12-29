/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports -- Grouping parts render the shared cover, folder glyph, and labels/rail content for grouping cards. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";
import showcaseTreeModule from "../lib/showcase-tree";

interface GroupingContents {
  readonly notes: number;
  readonly entries: number;
  readonly groupings: number;
}

interface GroupingContentProperties {
  readonly action: ReadonlyContent;
  readonly cover: ReadonlyContent;
  readonly nodeName: string | undefined;
  readonly springing: boolean;
  readonly summary: ReadonlyContent;
  readonly total: number;
}

interface GroupingContentOptions extends GroupingContentProperties {
  readonly rail: boolean;
}

interface GroupingRailWellProperties {
  readonly cover: ReadonlyContent;
  readonly springing: boolean;
}

interface GroupingRailBodyProperties {
  readonly nodeName: string | undefined;
  readonly summary: ReadonlyContent;
  readonly total: number;
}

// The spring's progress bar is drawn inside the photo well, not on the cell:
// The hold fills under the picture, the same place the prototype puts it.
const { isCatalogEntry } = showcaseTreeModule,
  { pluralWord: pluralWordSolid } = showcaseCatalogCardHelpers,
  SpringMeter = function SpringMeter(): JSX.Element {
    return <span aria-hidden="true" class="showcase-spring-meter" />;
  },
  countContents = function countContents(
    childrenSolid: readonly DomainTypes.ShowcaseNode[],
  ): GroupingContents {
    return {
      entries: childrenSolid.filter((childSolid) => isCatalogEntry(childSolid))
        .length,
      groupings: childrenSolid.filter(
        (nodeSolid) => nodeSolid.node_type === "grouping",
      ).length,
      notes: childrenSolid.filter((nodeSolid) => nodeSolid.node_type === "note")
        .length,
    };
  },
  groupingPartLabelSolid = function groupingPartLabelSolid(
    countSolid: number,
    singularSolid: string,
    pluralSolid: string,
  ): string {
    if (countSolid > 0) {
      return `${countSolid} ${pluralWordSolid(countSolid, singularSolid, pluralSolid)}`;
    }

    return "";
  },
  // The footer states what sits directly inside the Grouping. Notes, catalog
  // Placeholders and nested Groupings each get their own count; an empty
  // Grouping says so instead of printing three zeroes.
  groupingContents = function groupingContents(contentsSolid: {
    readonly entries: number;
    readonly groupings: number;
    readonly notes: number;
  }): string {
    const {
      entries: entriesSolid,
      groupings: groupingsSolid,
      notes: notesSolid,
    } = contentsSolid;
    if (notesSolid + entriesSolid + groupingsSolid === 0) {
      return "No items yet";
    }

    const partsSolid = [
      groupingPartLabelSolid(notesSolid, "note", "notes"),
      groupingPartLabelSolid(entriesSolid, "placeholder", "placeholders"),
      groupingPartLabelSolid(groupingsSolid, "grouping", "groupings"),
    ];

    return partsSolid.filter(Boolean).join(" · ");
  },
  FolderIconPath = function FolderIconPath(): JSX.Element {
    return (
      <path
        d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-width="2"
      />
    );
  },
  FolderIcon = function FolderIcon(properties: {
    readonly elementClass: string;
  }): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class={properties.elementClass}
        {...{ focusable: "false" }}
        height="14"
        viewBox="0 0 24 24"
        width="14"
      >
        <FolderIconPath />
      </svg>
    );
  },
  GroupingCoverPhoto = function GroupingCoverPhoto(properties: {
    readonly coverPath: string;
  }): JSX.Element {
    return (
      <img
        alt=""
        class="showcase-grouping-photo"
        decoding="async"
        loading="lazy"
        src={properties.coverPath}
      />
    );
  },
  GroupingCover = function GroupingCover(properties: {
    readonly coverPath: string | undefined;
  }): JSX.Element {
    const hasCoverSolid = (): boolean =>
      properties.coverPath !== undefined && properties.coverPath !== "";
    return (
      <Show
        when={hasCoverSolid()}
        fallback={
          <span aria-hidden="true" class="showcase-grouping-empty">
            <FolderIcon elementClass="showcase-grouping-empty-icon" />
            <span>No cover</span>
          </span>
        }
      >
        <GroupingCoverPhoto coverPath={properties.coverPath ?? ""} />
      </Show>
    );
  },
  railStatsNodeSolid = function railStatsNodeSolid(
    totalSolid: number,
  ): JSX.Element | undefined {
    if (totalSolid <= 0) {
      return undefined;
    }

    let unitSolid = "items";

    if (totalSolid === 1) {
      unitSolid = "item";
    }

    return (
      <span class="showcase-grouping-rail-stats">
        <span class="showcase-grouping-rail-count">{totalSolid}</span>
        <span class="showcase-grouping-rail-unit">{unitSolid}</span>
      </span>
    );
  },
  GroupingKicker = function GroupingKicker(): JSX.Element {
    return (
      <span class="showcase-grouping-kicker">
        <FolderIcon elementClass="showcase-grouping-kicker-icon" />
        <span>Grouping</span>
      </span>
    );
  },
  GroupingRailWell = function GroupingRailWell(
    properties: GroupingRailWellProperties,
  ): JSX.Element {
    return (
      <span class="showcase-grouping-well">
        {properties.cover}
        <Show when={properties.springing}>
          <SpringMeter />
        </Show>
      </span>
    );
  },
  GroupingRailBody = function GroupingRailBody(
    properties: GroupingRailBodyProperties,
  ): JSX.Element {
    return (
      <span class="showcase-grouping-rail-body">
        <span aria-hidden="true" class="showcase-grouping-rail-gutter" />
        <GroupingKicker />
        <span class="showcase-grouping-name-text">{properties.nodeName}</span>
        {properties.summary}
        {railStatsNodeSolid(properties.total)}
      </span>
    );
  },
  GroupingRailContent = function GroupingRailContent(
    properties: GroupingContentProperties,
  ): JSX.Element {
    return (
      <>
        <span class="showcase-grouping-rail-main">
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
        <span class="showcase-grouping-head">
          <FolderIcon elementClass="showcase-grouping-head-icon" />
          <span class="showcase-grouping-name-text">{properties.nodeName}</span>
        </span>
        <span class="showcase-grouping-well">
          {properties.cover}
          <Show when={properties.springing}>
            <SpringMeter />
          </Show>
        </span>
        <span class="showcase-grouping-meta">{properties.summary}</span>
        {properties.action}
      </>
    );
  },
  GroupingContent = function GroupingContent(
    properties: GroupingContentOptions,
  ): JSX.Element {
    return (
      <Show
        when={properties.rail}
        fallback={
          <GroupingLabelsContent
            action={properties.action}
            cover={properties.cover}
            nodeName={properties.nodeName}
            springing={properties.springing}
            summary={properties.summary}
            total={properties.total}
          />
        }
      >
        <GroupingRailContent
          action={properties.action}
          cover={properties.cover}
          nodeName={properties.nodeName}
          springing={properties.springing}
          summary={properties.summary}
          total={properties.total}
        />
      </Show>
    );
  },
  showcaseGroupingPartsModule = {
    GroupingContent,
    GroupingCover,
    countContents,
    groupingContents,
  };

export default showcaseGroupingPartsModule;
