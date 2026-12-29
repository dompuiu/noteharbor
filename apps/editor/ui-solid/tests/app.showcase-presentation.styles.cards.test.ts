import { describe, expect, test } from "vitest";
import scenariosModule from "./app.showcase-presentation.styles.cards.scenarios";

const {
    auctionRailCases,
    folioHeaderCases,
    groupingCoverCases,
    metadataCases,
    reorderCellCases,
    topCases,
  } = scenariosModule,
  registerCases = function registerCases(
    cases: readonly {
      readonly scenario: () => void;
      readonly title: string;
    }[],
  ): void {
    test.each(cases)(
      "$title",
      ({ scenario }: { readonly scenario: () => void }) => {
        expect.hasAssertions();

        scenario();
      },
    );
  },
  registerFolioHeader = function registerFolioHeader(): void {
    describe("the folio header takes the catalog card's top-line metrics", () => {
      registerCases(folioHeaderCases);
    });
  },
  registerReorderCell = function registerReorderCell(): void {
    describe("the reorder cell is a window: a bar, then the photo, one frame", () => {
      registerCases(reorderCellCases);
    });
  },
  registerGroupingCover = function registerGroupingCover(): void {
    describe("the grouping cover sits on the catalog photo plate", () => {
      registerCases(groupingCoverCases);
    });
  },
  registerMetadataRows = function registerMetadataRows(): void {
    describe("the contents and action rows mirror catalog metadata and ownership", () => {
      registerCases(metadataCases);
    });
  },
  registerAuctionRail = function registerAuctionRail(): void {
    describe("the auction rail uses the rail-label split", () => {
      registerCases(auctionRailCases);
    });
  };

describe("showcase note/grouping card heights", () => {
  registerFolioHeader();

  registerReorderCell();
  registerCases(topCases);

  registerGroupingCover();

  registerMetadataRows();

  registerAuctionRail();
});
