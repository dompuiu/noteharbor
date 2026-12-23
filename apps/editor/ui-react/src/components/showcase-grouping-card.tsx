import { type JSX, type ReactNode, useId } from "react";
import type DomainTypes from "../types/domain";
import resolveGroupingCover from "../lib/showcase-covers";
import showcaseImagesModule from "../lib/showcase-images";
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

interface ShowcaseGroupingCardProperties {
  readonly grip?: LockedReactNode;
  readonly layout?: string;
  readonly menu?: LockedReactNode;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onOpen: () => void;
  readonly springing?: boolean;
}

// The spring's progress bar is drawn inside the photo well, not on the cell:
// The hold fills under the picture, the same place the prototype puts it.
const { firstAvailableNoteImage } = showcaseImagesModule,
  { isCatalogEntry } = showcaseTreeModule,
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
        <path
          d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  GroupingCover = function GroupingCover({
    coverPath,
  }: {
    readonly coverPath: string | undefined;
  }): JSX.Element {
    if (coverPath !== undefined && coverPath !== "") {
      return <img alt="" className="showcase-grouping-photo" src={coverPath} />;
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
  GroupingRailContent = function GroupingRailContent({
    action,
    cover,
    nodeName,
    springing,
    summary,
    total,
  }: GroupingContentProperties): JSX.Element {
    return (
      <>
        <span className="showcase-grouping-rail-main">
          <GroupingRailWell cover={cover} springing={springing} />
          <GroupingRailBody
            nodeName={nodeName}
            summary={summary}
            total={total}
          />
        </span>
        {action}
      </>
    );
  },
  GroupingLabelsContent = function GroupingLabelsContent({
    action,
    cover,
    nodeName,
    springing,
    summary,
  }: GroupingContentProperties): JSX.Element {
    return (
      <>
        <span className="showcase-grouping-head">
          <FolderIcon elementClass="showcase-grouping-head-icon" />
          <span className="showcase-grouping-name-text">{nodeName}</span>
        </span>
        <span className="showcase-grouping-well">
          {cover}
          {springing && <SpringMeter />}
        </span>
        <span className="showcase-grouping-meta">{summary}</span>
        {action}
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
  groupingCardClassName = function groupingCardClassName(
    isRail: boolean,
    hasGrip: boolean,
    hasMenu: boolean,
  ): string {
    let elementClass = "showcase-grouping";

    if (isRail) {
      elementClass += " showcase-grouping--rail";
    }

    if (hasGrip) {
      elementClass += " showcase-grouping--grip";
    }

    if (hasMenu) {
      elementClass += " showcase-grouping--menu";
    }

    return elementClass;
  },
  groupingButtonClassName = function groupingButtonClassName(
    isRail: boolean,
  ): string {
    if (isRail) {
      return "showcase-card showcase-card--grouping showcase-card--grouping-rail";
    }

    return "showcase-card showcase-card--grouping";
  },
  // The Grouping card. The reveal chrome is folded into the card rather than
  // Sitting in a second bar above it: the grip lives in the header's left
  // Gutter, the actions menu in its right gutter, and both are siblings of the
  // Card button because the menu trigger is its own button.
  //
  // - `folio` (labels layout): one header, a hairline photo well, a contents row
  //   And an action row. The four rows match a catalog card's header, photo,
  //   Metadata and ownership rows, so the cards line up in one grid row.
  // - `rail` (Auction rail): the rail-label composition — photo left, the
  //   Identity rail right with the folder-led GROUPING kicker, name, contents and
  //   The large count, and the same action row under both columns.
  ShowcaseGroupingCard = function ShowcaseGroupingCard({
    grip,
    layout = "labels",
    menu,
    node,
    onOpen,
    springing = false,
  }: ShowcaseGroupingCardProperties): JSX.Element {
    const coverImage = firstAvailableNoteImage(resolveGroupingCover(node)),
      counts = countContents(node.children),
      contents = groupingContents(counts),
      total = counts.notes + counts.entries,
      contentsId = useId(),
      isRail = layout === "rail",
      elementClass = groupingCardClassName(
        isRail,
        Boolean(grip),
        Boolean(menu),
      ),
      summary = (
        <span className="showcase-grouping-summary" id={contentsId}>
          {contents}
        </span>
      ),
      action = <span className="showcase-grouping-action">Open →</span>,
      cover = <GroupingCover coverPath={coverImage?.path} />,
      contentProperties: GroupingContentProperties = {
        action,
        cover,
        nodeName: node.name,
        springing,
        summary,
        total,
      };

    return (
      <div className={elementClass}>
        <button
          aria-describedby={contentsId}
          aria-label={`Open grouping ${node.name}`}
          className={groupingButtonClassName(isRail)}
          data-showcase-node-id={node.id}
          onClick={onOpen}
          type="button"
        >
          <GroupingContent {...contentProperties} rail={isRail} />
        </button>
        {grip}
        {menu}
      </div>
    );
  };

export default ShowcaseGroupingCard;
