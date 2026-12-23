import type NoteScrapeTypes from "./note-scrape-types";
import extractPmgDescriptionFields from "./pmg-description";
import noteScrapeFieldPickersModule from "./note-scrape-field-pickers";

type GradingCompany = NoteScrapeTypes["GradingCompany"];

const {
    pickCatalogNumber,
    pickDenomination,
    pickGrade,
    pickIssueDate,
    pickNotes,
    pickSerial,
    pickWatermark,
  } = noteScrapeFieldPickersModule,
  inferGradingCompany = function inferGradingCompany(
    url: string,
  ): GradingCompany {
    const lower = url.toLowerCase();
    if (lower.includes("pmgnotes.com")) {
      return "PMG";
    }
    if (lower.includes("pcgs.com/banknotes/cert/")) {
      return "PCGS";
    }
    if (lower.includes("tqggrading.com")) {
      return "TQG";
    }
    return undefined;
  },
  addScrapedValue = function addScrapedValue(
    updates: Readonly<Record<string, unknown>>,
    fieldName: string,
    value: unknown,
  ): void {
    if (
      value !== null &&
      value !== undefined &&
      value !== "" &&
      value !== false &&
      value !== 0 &&
      !(typeof value === "number" && Number.isNaN(value))
    ) {
      Reflect.set(updates, fieldName, value);
    }
  },
  extractScrapedPmgFields = function extractScrapedPmgFields(
    company: GradingCompany,
    scrapedData: Readonly<Record<string, unknown>>,
  ): ReturnType<typeof extractPmgDescriptionFields> {
    if (company === "PMG") {
      return extractPmgDescriptionFields(
        scrapedData.note_description ?? scrapedData.description,
      );
    }
    return {};
  },
  mapScrapedFields = function mapScrapedFields(
    scrapedData: Readonly<Record<string, unknown>>,
    url: string,
  ): Record<string, unknown> {
    const updates: Record<string, unknown> = {},
      company = inferGradingCompany(url),
      pmgDescriptionFields = extractScrapedPmgFields(company, scrapedData);

    addScrapedValue(
      updates,
      "grade",
      pickGrade({ company, data: scrapedData }),
    );
    addScrapedValue(
      updates,
      "serial",
      pickSerial({ company, data: scrapedData }),
    );
    addScrapedValue(
      updates,
      "catalog_number",
      pickCatalogNumber({ company, data: scrapedData }),
    );
    addScrapedValue(
      updates,
      "denomination",
      pickDenomination({
        company,
        data: scrapedData,
        pmgDescriptionFields,
      }),
    );
    addScrapedValue(
      updates,
      "issue_date",
      pickIssueDate({
        company,
        data: scrapedData,
        pmgDescriptionFields,
      }),
    );
    addScrapedValue(updates, "watermark", pickWatermark(scrapedData));
    addScrapedValue(
      updates,
      "notes",
      pickNotes({ company, data: scrapedData }),
    );
    addScrapedValue(updates, "grading_company", company);

    return updates;
  },
  noteScrapeFieldsModule = {
    inferGradingCompany,
    mapScrapedFields,
  };

export default noteScrapeFieldsModule;
