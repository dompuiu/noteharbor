import { describe, expect, test } from "vitest";
import noteScrapeModule, { type ScrapePlan } from "../../src/lib/note-scrape";
import noteFormModule from "../../src/lib/note-form";

const {
    formatScrapeSummary,
    inferGradingCompany,
    mapScrapedFields,
    pendingScrapedImagesFromPreview,
    planScrapeResult,
    resolveScrapeUpdates,
    urlHostname,
  } = noteScrapeModule,
  { emptyNoteForm } = noteFormModule,
  planExampleScrape = function planExampleScrape(): ScrapePlan {
    return planScrapeResult({
      currentForm: {
        ...emptyNoteForm,
        denomination: "1 Dollar",
        grade: "",
      },
      result: {
        images: [{ sourceUrl: "front.jpg", type: "front", variant: "full" }],
        scraped_data: {
          denomination: "2 Dollars",
          grade: "65 EPQ",
          serial_number: "123",
        },
      },
      url: "https://www.pmgnotes.com/certlookup/123456",
    });
  };

describe("scraped field mapping", () => {
  test("maps a PMG certificate, including its description fields", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields(
        {
          grade: "65 EPQ",
          note: "ROMM8",
          note_description:
            "Romania / German Occupation WWI, 1000 Lei ND (1917)",
          region: "ROM",
          serial: "A574029",
          signatures_vignettes: "Wmk: 1000; Sg: A",
          watermark: "",
        },
        "https://www.pmgnotes.com/certlookup/123456",
      ),
    ).toMatchObject({
      catalog_number: "M8",
      denomination: "1000 Lei",
      grade: "65 EPQ",
      grading_company: "PMG",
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
          banknote_details: "Toning",
          catalog_number: "P-1",
          date: "1917",
          denomination: "1 Dollar",
          display_grade: "65",
          grade_desc: "PPQ",
          serial_number: "123",
        },
        "https://www.pcgs.com/banknotes/cert/123",
      ),
    ).toMatchObject({
      catalog_number: "P-1",
      denomination: "1 Dollar",
      grade: "65 PPQ",
      grading_company: "PCGS",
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
          designation: "EPQ",
          face_value: "2 Dollars",
          grade: "66",
          serial_no: "TQG-1",
          world_pick: "P-2",
          years: "1928",
        },
        "https://www.tqggrading.com/cert/1",
      ),
    ).toMatchObject({
      catalog_number: "P-2",
      denomination: "2 Dollars",
      grade: "66 EPQ",
      grading_company: "TQG",
      issue_date: "1928",
      serial: "TQG-1",
    });
  });

  test("keeps the scraped identity separate from the page URL", () => {
    expect.hasAssertions();
    expect(inferGradingCompany("https://example.com/note")).toBeUndefined();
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

    expect(result.autoFillUpdates).toStrictEqual({ grade: "65 EPQ" });
    expect(result.conflicts).toStrictEqual([
      {
        currentValue: "1 Dollar",
        fieldName: "denomination",
        label: "Denomination",
        scrapedValue: "2 Dollars",
      },
    ]);
  });

  test("plans one scrape preview into fills and conflicts", () => {
    expect.hasAssertions();

    const plan = planExampleScrape();

    expect(plan.source).toBe("PMG");
    expect(plan.autoFillUpdates).toStrictEqual({
      grade: "65 EPQ",
      grading_company: "PMG",
      serial: "123",
    });
    expect(plan.conflicts).toStrictEqual([
      {
        currentValue: "1 Dollar",
        fieldName: "denomination",
        label: "Denomination",
        scrapedValue: "2 Dollars",
      },
    ]);
  });

  test("plans scrape details, images, and page fields", () => {
    expect.hasAssertions();

    const plan = planExampleScrape();

    expect(plan.details).toMatchObject({ grade: "65 EPQ" });
    expect(plan.pendingImages).toStrictEqual({ image_front_full: "front.jpg" });
    expect(plan.pageFieldNames).toStrictEqual([
      "grade",
      "serial",
      "denomination",
    ]);
  });

  test("plans an empty page as no fields", () => {
    expect.hasAssertions();

    const plan = planScrapeResult({
      currentForm: emptyNoteForm,
      result: { images: [], scraped_data: {} },
      url: "https://www.pmgnotes.com/certlookup/123456",
    });

    expect(plan.mappedUpdates).toStrictEqual({ grading_company: "PMG" });
    expect(plan.pageFieldNames).toStrictEqual([]);
    expect(plan.details).toBeUndefined();
  });

  test("turns preview images into slot URLs", () => {
    expect.hasAssertions();
    expect(
      pendingScrapedImagesFromPreview([
        { sourceUrl: "front.jpg", type: "front", variant: "full" },
        { sourceUrl: undefined, type: "back", variant: "thumbnail" },
      ]),
    ).toStrictEqual({
      image_back_thumbnail: undefined,
      image_front_full: "front.jpg",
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
