import { type JSX, useId } from "react";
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

const { firstAvailableNoteImage } = showcaseImagesModule,
  { GroupingContent, GroupingCover, countContents, groupingContents } =
    showcaseGroupingPartsModule,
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
      contentProperties = {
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
