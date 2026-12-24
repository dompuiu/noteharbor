import { describe, expect, test } from "vitest";
import { screen } from "@testing-library/react";
import slideshowSupport from "./slideshow.support";

const { expectScrapedCuratedDetails, expectScrapedDisclosure, slideshow } =
    slideshowSupport,
  CURATED_DETAILS = [
    "Country: Romania",
    "Catalog: P-1",
    "Date: 1920",
    "Grade: 65",
    "Comment: Guaranteed genuine.",
  ],
  DISCLOSURE_DETAILS = [
    "Cert No: 12345",
    "Population: 12",
    "Source: www.pmgnotes.com",
  ],
  fullScrapedSlideshow = function fullScrapedSlideshow(): void {
    slideshow({
      noteOverrides: {
        scraped_data: {
          catalog_number: "P-1",
          cert_no: "12345",
          country: "Romania",
          date: "1920",
          grade: "65",
          page_comments: "Guaranteed genuine.",
          population: 12,
          source_url: "https://www.pmgnotes.com/certlookup/12345",
        },
      },
    });
  },
  synonymSlideshow = function synonymSlideshow(): void {
    slideshow({
      noteOverrides: {
        scraped_data: {
          country: "Romania",
          region: "Wallachia",
          source_url: "https://www.pmgnotes.com/certlookup/12345",
        },
      },
    });
  },
  noImageScenario = function noImageScenario(): void {
    slideshow();

    expect(document.querySelectorAll(".slide-empty-state")).toHaveLength(1);
    expect(document.querySelectorAll(".slide-thumb-btn")).toHaveLength(0);
    expect(screen.queryByText("Front")).toBeNull();
    expect(screen.queryByText("Back")).toBeNull();
  },
  emptyDenominationScenario = function emptyDenominationScenario(): void {
    slideshow({ noteOverrides: { denomination: "" } });

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Untitled note",
    );
  },
  curatedDetailsScenario = function curatedDetailsScenario(): void {
    fullScrapedSlideshow();

    const curated = document.querySelector(".scraped-details-grid--curated");

    expectScrapedCuratedDetails(curated, CURATED_DETAILS);
    expectScrapedDisclosure(
      "Scraped details · 3",
      DISCLOSURE_DETAILS,
      "https://www.pmgnotes.com/certlookup/12345",
    );
  },
  pcgsCommentScenario = function pcgsCommentScenario(): void {
    slideshow({
      noteOverrides: {
        grading_company: "PCGS",
        scraped_data: {
          banknote_details: "Crisp, bright paper.",
          country: "Romania",
          source_url: "https://www.pcgs.com/banknotes/cert/999",
        },
      },
    });

    const curated = document.querySelector(".scraped-details-grid--curated");

    expect(curated).toHaveTextContent("Comment: Crisp, bright paper.");
    expect(document.querySelector(".scraped-details-more")).toHaveTextContent(
      "Scraped details · 1",
    );
  },
  synonymScenario = function synonymScenario(): void {
    synonymSlideshow();

    const curated = document.querySelector(".scraped-details-grid--curated");

    expect(curated).toHaveTextContent("Country: Romania");
    expect(curated).not.toHaveTextContent("Wallachia");

    {
      const more = document.querySelector(".scraped-details-more");

      expect(more).toHaveTextContent("Region: Wallachia");
      expect(more).toHaveTextContent("Scraped details · 2");
    }
  },
  noScrapedDataScenario = function noScrapedDataScenario(): void {
    slideshow();

    expect(document.querySelector(".scraped-details-panel")).toBeNull();
    expect(document.querySelector(".scraped-details-more")).toBeNull();
  },
  registerDisplayTests = function registerDisplayTests(): void {
    test("a note without images gets one empty state, not two placeholders", () => {
      expect.hasAssertions();

      noImageScenario();
    });

    test("an empty denomination reads as Untitled note", () => {
      expect.hasAssertions();

      emptyDenominationScenario();
    });

    test("the curated scraped details sit on the slide and the rest in the disclosure", () => {
      expect.hasAssertions();

      curatedDetailsScenario();
    });
  },
  registerScrapeTests = function registerScrapeTests(): void {
    test("a PCGS banknote detail is the curated comment", () => {
      expect.hasAssertions();

      pcgsCommentScenario();
    });

    test("a synonym with a different value stays in the disclosure", () => {
      expect.hasAssertions();

      synonymScenario();
    });

    test("a note without scraped data shows neither panel nor disclosure", () => {
      expect.hasAssertions();

      noScrapedDataScenario();
    });
  };

describe("slideshow slide card", () => {
  registerDisplayTests();
  registerScrapeTests();
});
