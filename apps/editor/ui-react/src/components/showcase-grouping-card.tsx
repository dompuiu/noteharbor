"use no memo";

import { type ComponentProps, type JSX, useId } from "react";
import type DomainTypes from "../types/domain";
import resolveGroupingCover from "../lib/showcase-covers";
import showcaseGroupingPartsModule from "./showcase-grouping-parts";
import showcaseImagesModule from "../lib/showcase-images";

interface ShowcaseGroupingCardProperties {
  readonly grip?: LockedReactNode;
  readonly layout?: string;
  readonly menu?: LockedReactNode;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onOpen: () => void;
  readonly springing?: boolean;
}

interface GroupingCardData {
  readonly contents: string;
  readonly coverImage: ReturnType<typeof firstThumbnailNoteImage>;
  readonly isRail: boolean;
  readonly total: number;
}

interface GroupingCardContentOptions {
  readonly action: LockedReactNode;
  readonly cover: LockedReactNode;
  readonly nodeName: string | undefined;
  readonly rail: boolean;
  readonly springing: boolean;
  readonly summary: LockedReactNode;
  readonly total: number;
}

interface GroupingCardView {
  readonly buttonProperties: GroupingCardButtonProperties;
  readonly contentProperties: GroupingCardContentOptions;
  readonly elementClass: string;
  readonly isRail: boolean;
}

type GroupingCardButtonProperties = Omit<
  ComponentProps<"button">,
  "children" | "className" | "type"
> & { readonly "data-showcase-node-id": number };

const { firstThumbnailNoteImage } = showcaseImagesModule,
  { GroupingContent, GroupingCover, countContents, groupingContents } =
    showcaseGroupingPartsModule,
  createClassSuffix = function createClassSuffix(
    isActive: boolean,
    elementClass: string,
  ): string {
    if (isActive) {
      return ` ${elementClass}`;
    }
    return "";
  },
  groupingCardClassName = function groupingCardClassName(
    isRail: boolean,
    hasGrip: boolean,
    hasMenu: boolean,
  ): string {
    return `showcase-grouping${createClassSuffix(isRail, "showcase-grouping--rail")}${createClassSuffix(hasGrip, "showcase-grouping--grip")}${createClassSuffix(hasMenu, "showcase-grouping--menu")}`;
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
  GroupingCardSummary = function GroupingCardSummary(properties: {
    readonly contents: string;
    readonly contentsId: string;
  }): JSX.Element {
    return (
      <span className="showcase-grouping-summary" id={properties.contentsId}>
        {properties.contents}
      </span>
    );
  },
  resolveGroupingCardData = function resolveGroupingCardData(
    properties: ShowcaseGroupingCardProperties,
  ): GroupingCardData {
    const counts = countContents(properties.node.children);
    return {
      contents: groupingContents(counts),
      coverImage: firstThumbnailNoteImage(
        resolveGroupingCover(properties.node),
      ),
      isRail: (properties.layout ?? "labels") === "rail",
      total: counts.notes + counts.entries,
    };
  },
  buildGroupingContentProperties = function buildGroupingContentProperties(
    properties: ShowcaseGroupingCardProperties,
    contentsId: string,
    data: LockNode<GroupingCardData>,
  ): GroupingCardContentOptions {
    return {
      action: <span className="showcase-grouping-action">Open →</span>,
      cover: <GroupingCover coverPath={data.coverImage?.path} />,
      nodeName: properties.node.name,
      rail: data.isRail,
      springing: properties.springing ?? false,
      summary: (
        <GroupingCardSummary contents={data.contents} contentsId={contentsId} />
      ),
      total: data.total,
    };
  },
  buildGroupingCardButtonProperties =
    function buildGroupingCardButtonProperties(
      properties: ShowcaseGroupingCardProperties,
      contentsId: string,
    ): GroupingCardButtonProperties {
      return {
        "aria-describedby": contentsId,
        "aria-label": `Open grouping ${properties.node.name}`,
        "data-showcase-node-id": properties.node.id,
        onClick: properties.onOpen,
      };
    },
  resolveGroupingCardElementClass = function resolveGroupingCardElementClass(
    properties: ShowcaseGroupingCardProperties,
    data: LockNode<GroupingCardData>,
  ): string {
    return groupingCardClassName(
      data.isRail,
      Boolean(properties.grip),
      Boolean(properties.menu),
    );
  },
  buildGroupingCardView = function buildGroupingCardView(
    properties: ShowcaseGroupingCardProperties,
    contentsId: string,
  ): GroupingCardView {
    const data = resolveGroupingCardData(properties);
    return {
      buttonProperties: buildGroupingCardButtonProperties(
        properties,
        contentsId,
      ),
      contentProperties: buildGroupingContentProperties(
        properties,
        contentsId,
        data,
      ),
      elementClass: resolveGroupingCardElementClass(properties, data),
      isRail: data.isRail,
    };
  },
  ShowcaseGroupingCard = function ShowcaseGroupingCard(
    properties: ShowcaseGroupingCardProperties,
  ): JSX.Element {
    const contentsId = useId(),
      view = buildGroupingCardView(properties, contentsId);
    return (
      <div className={view.elementClass}>
        <button
          {...view.buttonProperties}
          className={groupingButtonClassName(view.isRail)}
          type="button"
        >
          <GroupingContent {...view.contentProperties} />
        </button>
        {properties.grip}
        {properties.menu}
      </div>
    );
  };

export default ShowcaseGroupingCard;
