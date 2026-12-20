import { describe, expect, test } from "vitest";
import {
  formatScrapeSummary,
  inferGradingCompany,
  mapScrapedFields,
  pendingScrapedImagesFromPreview,
  planScrapeResult,
  resolveScrapeUpdates,
  urlHostname,
} from "./noteScrape";
import { emptyNoteForm } from "./noteForm";

describe("scraped field mapping", () => {
  test("maps a PMG certificate, including its description fields", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields(
        {
          note_description:
            "Romania / German Occupation WWI, 1000 Lei ND (1917)",
          note: "ROMM8",
          region: "ROM",
          serial: "A574029",
          grade: "65 EPQ",
          signatures_vignettes: "Wmk: 1000; Sg: A",
          watermark: "",
        },
        "https://www.pmgnotes.com/certlookup/123456",
      ),
    ).toMatchObject({
      catalog_number: "M8",
      denomination: "1000 Lei",
      grading_company: "PMG",
      grade: "65 EPQ",
      issue_date: "1917",
      serial: "A574029",
    });
  });

  test("reads a watermark out of PMG signatures when the field is absent", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields(
        { signatures_vignettes: "Wmk: 1000; Sg: A" },
        "https://www.pmgnotes.com/certlookup/123456",
      ),
    ).toMatchObject({ watermark: "1000" });
  });

  test("normalizes a PCGS display grade and keeps its details as notes", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields(
        {
          display_grade: "65",
          grade_desc: "PPQ",
          banknote_details: "Toning",
          serial_number: "123",
          catalog_number: "P-1",
          date: "1917",
          denomination: "1 Dollar",
        },
        "https://www.pcgs.com/banknotes/cert/123",
      ),
    ).toMatchObject({
      catalog_number: "P-1",
      denomination: "1 Dollar",
      grading_company: "PCGS",
      grade: "65 PPQ",
      issue_date: "1917",
      notes: "Toning",
      serial: "123",
    });
  });

  test("maps the TQG field names", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields(
        {
          grade: "66",
          designation: "EPQ",
          serial_no: "TQG-1",
          world_pick: "P-2",
          face_value: "2 Dollars",
          years: "1928",
        },
        "https://www.tqggrading.com/cert/1",
      ),
    ).toMatchObject({
      catalog_number: "P-2",
      denomination: "2 Dollars",
      grading_company: "TQG",
      grade: "66 EPQ",
      issue_date: "1928",
      serial: "TQG-1",
    });
  });

  test("keeps the scraped identity separate from the page URL", () => {
    expect.hasAssertions();
    expect(inferGradingCompany("https://example.com/note")).toBeNull();
    expect(urlHostname("https://www.example.com/note")).toBe("example.com");
    expect(urlHostname("not a url")).toBe("");
  });
});

describe("scrape conflict decisions", () => {
  test("fills empty fields and reports the ones that already have a value", () => {
    expect.hasAssertions();

    const result = resolveScrapeUpdates(
      {
        ...emptyNoteForm,
        denomination: "1 Dollar",
        grade: "",
      },
      {
        denomination: "2 Dollars",
        grade: "65 EPQ",
        serial: "  ",
      },
    );

    expect(result.autoFillUpdates).toEqual({ grade: "65 EPQ" });
    expect(result.conflicts).toEqual([
      {
        fieldName: "denomination",
        label: "Denomination",
        currentValue: "1 Dollar",
        scrapedValue: "2 Dollars",
      },
    ]);
  });

  test("plans one scrape preview into fills, conflicts, details and images", () => {
    expect.hasAssertions();

    const plan = planScrapeResult({
      currentForm: {
        ...emptyNoteForm,
        denomination: "1 Dollar",
        grade: "",
      },
      result: {
        scraped_data: {
          denomination: "2 Dollars",
          grade: "65 EPQ",
          serial_number: "123",
        },
        images: [{ type: "front", variant: "full", sourceUrl: "front.jpg" }],
      },
      url: "https://www.pmgnotes.com/certlookup/123456",
    });

    expect(plan.source).toBe("PMG");
    expect(plan.autoFillUpdates).toEqual({
      grade: "65 EPQ",
      grading_company: "PMG",
      serial: "123",
    });
    expect(plan.conflicts).toEqual([
      {
        fieldName: "denomination",
        label: "Denomination",
        currentValue: "1 Dollar",
        scrapedValue: "2 Dollars",
      },
    ]);
    expect(plan.details).toMatchObject({ grade: "65 EPQ" });
    expect(plan.pendingImages).toEqual({ image_front_full: "front.jpg" });
    expect(plan.pageFieldNames).toEqual(["grade", "serial", "denomination"]);
  });

  test("plans an empty page as no fields", () => {
    expect.hasAssertions();

    const plan = planScrapeResult({
      currentForm: emptyNoteForm,
      result: { scraped_data: {}, images: [] },
      url: "https://www.pmgnotes.com/certlookup/123456",
    });

    expect(plan.mappedUpdates).toEqual({ grading_company: "PMG" });
    expect(plan.pageFieldNames).toEqual([]);
    expect(plan.details).toBeNull();
  });

  test("turns preview images into slot URLs", () => {
    expect.hasAssertions();
    expect(
      pendingScrapedImagesFromPreview([
        { type: "front", variant: "full", sourceUrl: "front.jpg" },
        { type: "back", variant: "thumbnail", sourceUrl: null },
      ]),
    ).toEqual({
      image_front_full: "front.jpg",
      image_back_thumbnail: null,
    });
  });

  test("names the source and the field count in the scrape report", () => {
    expect.hasAssertions();
    expect(
      formatScrapeSummary({ count: 1, reason: "filled", source: "PMG" }),
    ).toBe("Filled 1 field from PMG.");
    expect(
      formatScrapeSummary({ count: 0, reason: "match", source: "PMG" }),
    ).toBe("No fields changed; the note already matches PMG.");
    expect(
      formatScrapeSummary({ count: 0, reason: "kept", source: "PMG" }),
    ).toBe("No fields changed; the current values were kept.");
  });
});
