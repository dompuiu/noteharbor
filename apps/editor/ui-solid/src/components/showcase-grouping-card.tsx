/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Grouping card composes its cover, summary, count, and reveal chrome in one module. */
import { createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import reactiveModule from "../lib/reactive";
import resolveGroupingCover from "../lib/showcase-covers";
import showcaseGroupingPartsModule from "./showcase-grouping-parts";
import showcaseImagesModule from "../lib/showcase-images";

interface ShowcaseGroupingCardProperties {
  readonly grip?: ReadonlyContent;
  readonly layout?: string;
  readonly menu?: ReadonlyContent;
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

const { createDomId } = reactiveModule,
  { firstThumbnailNoteImage } = showcaseImagesModule,
  { GroupingContent, GroupingCover, countContents, groupingContents } =
    showcaseGroupingPartsModule,
  createClassSuffixSolid = function createClassSuffixSolid(
    isActiveSolid: boolean,
    elementClassSolid: string,
  ): string {
    if (isActiveSolid) {
      return ` ${elementClassSolid}`;
    }
    return "";
  },
  groupingCardClassNameSolid = function groupingCardClassNameSolid(
    isRailSolid: boolean,
    hasGripSolid: boolean,
    hasMenuSolid: boolean,
  ): string {
    return `showcase-grouping${createClassSuffixSolid(isRailSolid, "showcase-grouping--rail")}${createClassSuffixSolid(hasGripSolid, "showcase-grouping--grip")}${createClassSuffixSolid(hasMenuSolid, "showcase-grouping--menu")}`;
  },
  groupingButtonClassNameSolid = function groupingButtonClassNameSolid(
    isRailSolid: boolean,
  ): string {
    if (isRailSolid) {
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
      <span class="showcase-grouping-summary" id={properties.contentsId}>
        {properties.contents}
      </span>
    );
  },
  resolveGroupingCardDataSolid = function resolveGroupingCardDataSolid(
    propertiesSolid: ShowcaseGroupingCardProperties,
  ): GroupingCardData {
    const countsSolid = countContents(propertiesSolid.node.children);
    return {
      contents: groupingContents(countsSolid),
      coverImage: firstThumbnailNoteImage(
        resolveGroupingCover(propertiesSolid.node),
      ),
      isRail: (propertiesSolid.layout ?? "labels") === "rail",
      total: countsSolid.notes + countsSolid.entries,
    };
  },
  ShowcaseGroupingCard = function ShowcaseGroupingCard(
    properties: ShowcaseGroupingCardProperties,
  ): JSX.Element {
    const contentsId = createDomId("grouping-card"),
      data = createMemo(() => resolveGroupingCardDataSolid(properties));
    return (
      <div
        class={groupingCardClassNameSolid(
          data().isRail,
          Boolean(properties.grip),
          Boolean(properties.menu),
        )}
      >
        <button
          aria-describedby={contentsId}
          aria-label={`Open grouping ${properties.node.name}`}
          class={groupingButtonClassNameSolid(data().isRail)}
          data-showcase-node-id={properties.node.id}
          onClick={(): void => {
            properties.onOpen();
          }}
          type="button"
        >
          <GroupingContent
            action={<span class="showcase-grouping-action">Open →</span>}
            cover={<GroupingCover coverPath={data().coverImage?.path} />}
            nodeName={properties.node.name}
            rail={data().isRail}
            springing={properties.springing ?? false}
            summary={
              <GroupingCardSummary
                contents={data().contents}
                contentsId={contentsId}
              />
            }
            total={data().total}
          />
        </button>
        {properties.grip}
        {properties.menu}
      </div>
    );
  };

export default ShowcaseGroupingCard;
