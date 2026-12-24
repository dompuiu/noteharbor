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
  },
  pmgFields: Parameters<typeof mapScrapedFields>[0] = {
    grade: "65 EPQ",
    note: "ROMM8",
    note_description: "Romania / German Occupation WWI, 1000 Lei ND (1917)",
    region: "ROM",
    serial: "A574029",
    signatures_vignettes: "Wmk: 1000; Sg: A",
    watermark: "",
  },
  pmgExpected = {
    catalog_number: "M8",
    denomination: "1000 Lei",
    grade: "65 EPQ",
    grading_company: "PMG",
    issue_date: "1917",
    serial: "A574029",
  },
  pcgsFields: Parameters<typeof mapScrapedFields>[0] = {
    banknote_details: "Toning",
    catalog_number: "P-1",
    date: "1917",
    denomination: "1 Dollar",
    display_grade: "65",
    grade_desc: "PPQ",
    serial_number: "123",
  },
  pcgsExpected = {
    catalog_number: "P-1",
    denomination: "1 Dollar",
    grade: "65 PPQ",
    grading_company: "PCGS",
    issue_date: "1917",
    notes: "Toning",
    serial: "123",
  },
  tqgFields: Parameters<typeof mapScrapedFields>[0] = {
    designation: "EPQ",
    face_value: "2 Dollars",
    grade: "66",
    serial_no: "TQG-1",
    world_pick: "P-2",
    years: "1928",
  },
  tqgExpected = {
    catalog_number: "P-2",
    denomination: "2 Dollars",
    grade: "66 EPQ",
    grading_company: "TQG",
    issue_date: "1928",
    serial: "TQG-1",
  },
  denominationConflict = {
    currentValue: "1 Dollar",
    fieldName: "denomination",
    label: "Denomination",
    scrapedValue: "2 Dollars",
  },
  runPmgMapping = function runPmgMapping(): void {
    expect(
      mapScrapedFields(pmgFields, "https://www.pmgnotes.com/certlookup/123456"),
    ).toMatchObject(pmgExpected);
  },
  runPcgsMapping = function runPcgsMapping(): void {
    expect(
      mapScrapedFields(pcgsFields, "https://www.pcgs.com/banknotes/cert/123"),
    ).toMatchObject(pcgsExpected);
  },
  runTqgMapping = function runTqgMapping(): void {
    expect(
      mapScrapedFields(tqgFields, "https://www.tqggrading.com/cert/1"),
    ).toMatchObject(tqgExpected);
  },
  runResolveScrape = function runResolveScrape(): void {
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
    expect(result.conflicts).toStrictEqual([denominationConflict]);
  },
  runPlanPreview = function runPlanPreview(): void {
    const plan = planExampleScrape();

    expect(plan.source).toBe("PMG");
    expect(plan.autoFillUpdates).toStrictEqual({
      grade: "65 EPQ",
      grading_company: "PMG",
      serial: "123",
    });
    expect(plan.conflicts).toStrictEqual([denominationConflict]);
  };

describe("scraped field mapping", () => {
  test("maps a PMG certificate, including its description fields", () => {
    expect.hasAssertions();

    runPmgMapping();
  });
});

describe("scraped field mapping part 2", () => {
  test("reads a watermark out of PMG signatures when the field is absent", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields(
        { signatures_vignettes: "Wmk: 1000; Sg: A" },
        "https://www.pmgnotes.com/certlookup/123456",
      ),
    ).toMatchObject({ watermark: "1000" });
  });
});

describe("scraped field mapping part 3", () => {
  test("normalizes a PCGS display grade and keeps its details as notes", () => {
    expect.hasAssertions();

    runPcgsMapping();
  });
});

describe("scraped field mapping part 4", () => {
  test("maps the TQG field names", () => {
    expect.hasAssertions();

    runTqgMapping();
  });
});

describe("scraped field mapping part 5", () => {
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

    runResolveScrape();
  });
});

describe("scrape conflict decisions part 2", () => {
  test("plans one scrape preview into fills and conflicts", () => {
    expect.hasAssertions();

    runPlanPreview();
  });
});

describe("scrape conflict decisions part 3", () => {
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
});

describe("scrape conflict decisions part 4", () => {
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
});

describe("scrape conflict decisions part 5", () => {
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
});

describe("scrape conflict decisions part 6", () => {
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
