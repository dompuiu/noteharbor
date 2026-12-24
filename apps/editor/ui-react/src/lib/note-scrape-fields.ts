import type NoteScrapeTypes from "./note-scrape-types";
import extractPmgDescriptionFields from "./pmg-description";
import noteScrapeFieldPickersModule from "./note-scrape-field-pickers";

type GradingCompany = NoteScrapeTypes["GradingCompany"];

interface ScrapedPickerData {
  readonly company: GradingCompany;
  readonly data: Readonly<Record<string, unknown>>;
}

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
  populateBasicScrapedFields = function populateBasicScrapedFields(
    updates: Readonly<Record<string, unknown>>,
    pickerData: ScrapedPickerData,
  ): void {
    const { company, data } = pickerData;

    addScrapedValue(updates, "grade", pickGrade(pickerData));
    addScrapedValue(updates, "serial", pickSerial(pickerData));
    addScrapedValue(updates, "catalog_number", pickCatalogNumber(pickerData));
    addScrapedValue(updates, "watermark", pickWatermark(data));
    addScrapedValue(updates, "notes", pickNotes(pickerData));
    addScrapedValue(updates, "grading_company", company);
  },
  populatePmgScrapedFields = function populatePmgScrapedFields(
    updates: Readonly<Record<string, unknown>>,
    pickerData: ScrapedPickerData,
    pmgDescriptionFields: Readonly<
      ReturnType<typeof extractPmgDescriptionFields>
    >,
  ): void {
    const { company, data } = pickerData;

    addScrapedValue(
      updates,
      "denomination",
      pickDenomination({ company, data, pmgDescriptionFields }),
    );
    addScrapedValue(
      updates,
      "issue_date",
      pickIssueDate({ company, data, pmgDescriptionFields }),
    );
  },
  mapScrapedFields = function mapScrapedFields(
    scrapedData: Readonly<Record<string, unknown>>,
    url: string,
  ): Record<string, unknown> {
    const updates: Record<string, unknown> = {},
      company = inferGradingCompany(url),
      pickerData = { company, data: scrapedData },
      pmgDescriptionFields = extractScrapedPmgFields(company, scrapedData);

    populateBasicScrapedFields(updates, pickerData);
    populatePmgScrapedFields(updates, pickerData, pmgDescriptionFields);

    return updates;
  },
  noteScrapeFieldsModule = {
    inferGradingCompany,
    mapScrapedFields,
  };

export default noteScrapeFieldsModule;
