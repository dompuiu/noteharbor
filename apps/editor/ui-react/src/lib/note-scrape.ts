import noteFormModule, { type NoteFormState } from "./note-form";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import errorsModule from "./errors";
import extractCatalogNumberFromPmNote from "./pmg-catalog-number";
import extractPmgDescriptionFields from "./pmg-description";
import textValue from "./text";

type ConflictDecision = "keep" | "replace";
type ScrapeSummaryReason = "filled" | "match" | "kept";

interface ScrapeConflict {
  readonly fieldName: string;
  readonly label: string;
  readonly currentValue: string;
  readonly scrapedValue: string;
}

interface ScrapeProgress {
  readonly source: string;
  readonly count: number;
}

interface ScrapeSummary {
  readonly reason: ScrapeSummaryReason;
}

interface ScrapeResolution {
  readonly autoFillUpdates: Readonly<Record<string, string>>;
  readonly conflicts: readonly ScrapeConflict[];
}

interface ResolveScrapeFieldUpdateOptions {
  readonly currentForm: NoteFormState;
  readonly fieldName: string;
  readonly nextValue: string;
  readonly result: ScrapeResolution;
}

const { NOTE_FIELD_LABELS, isTextFieldName } = noteFormModule,
  { errorMessage } = errorsModule,
  scrapeFieldLabel = function scrapeFieldLabel(fieldName: string): string {
    if (isTextFieldName(fieldName)) {
      return NOTE_FIELD_LABELS[fieldName];
    }
    return fieldName;
  },
  formatPcgsGrade = function formatPcgsGrade(
    grade: string,
    hasPpq: boolean,
  ): string {
    if (hasPpq) {
      return `${grade} PPQ`;
    }
    return grade;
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
    company: ReturnType<typeof inferGradingCompany>,
    scrapedData: Readonly<Record<string, unknown>>,
  ): ReturnType<typeof extractPmgDescriptionFields> {
    if (company === "PMG") {
      return extractPmgDescriptionFields(
        scrapedData.note_description ?? scrapedData.description,
      );
    }
    return {};
  },
  resolveScrapeFieldUpdate = function resolveScrapeFieldUpdate({
    currentForm,
    fieldName,
    nextValue,
    result,
  }: ResolveScrapeFieldUpdateOptions): void {
    const currentValue = String(currentForm[fieldName] ?? "").trim();

    if (!currentValue) {
      Reflect.set(result.autoFillUpdates, fieldName, nextValue);
      return;
    }

    if (currentValue === nextValue) {
      return;
    }

    Reflect.set(result, "conflicts", [
      ...result.conflicts,
      {
        currentValue,
        fieldName,
        label: scrapeFieldLabel(fieldName),
        scrapedValue: nextValue,
      },
    ]);
  },
  pickScrapedIssueDate = function pickScrapedIssueDate(
    company: ReturnType<typeof inferGradingCompany>,
    data: Readonly<Record<string, unknown>>,
    fallback: unknown,
  ): unknown {
    if (data.issue_date !== null && data.issue_date !== undefined) {
      return data.issue_date;
    }
    if (data.year !== null && data.year !== undefined) {
      return data.year;
    }
    if (data.date !== null && data.date !== undefined) {
      return data.date;
    }
    if (company === "TQG" && data.years !== null && data.years !== undefined) {
      return data.years;
    }
    return fallback;
  },
  normalizePcgsGrade = function normalizePcgsGrade(
    scrapedData: Readonly<Record<string, unknown>>,
  ): string | undefined {
    const displayGrade = textValue(scrapedData.display_grade ?? "").trim(),
      explicitGrade = textValue(scrapedData.grade ?? "").trim(),
      hasPpq =
        textValue(scrapedData.grade_desc ?? "").includes("PPQ") ||
        explicitGrade.includes("PPQ") ||
        scrapedData.opq === true;

    if (displayGrade) {
      return formatPcgsGrade(displayGrade, hasPpq);
    }

    if (!explicitGrade) {
      return undefined;
    }

    {
      const numericGrade =
        /\b(?<grade>\d{1,3})\b/.exec(explicitGrade)?.[1] ?? undefined;

      if (numericGrade === undefined || numericGrade.length === 0) {
        return explicitGrade;
      }

      return formatPcgsGrade(numericGrade, hasPpq);
    }
  },
  extractWatermarkFromPmSignaturesVignettes =
    function extractWatermarkFromPmSignaturesVignettes(
      value: unknown,
    ): string | undefined {
      const normalized = textValue(value ?? "").trim();
      if (!normalized) {
        return undefined;
      }

      {
        const match = /\bWmk:\s*(?<mark>.+?)(?:\s*[;,|]\s*|$)/i.exec(
            normalized,
          ),
          mark = match?.[1]?.trim();
        if (mark === undefined || mark.length === 0) {
          return undefined;
        }
        return mark;
      }
    },
  pickGrade = function pickGrade({
    company,
    data,
  }: {
    readonly company: ReturnType<typeof inferGradingCompany>;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    if (company === "PCGS") {
      const pcgsGrade = normalizePcgsGrade(data);
      if (pcgsGrade !== undefined && pcgsGrade.length > 0) {
        return pcgsGrade;
      }
    } else if (company === "TQG") {
      return [data.grade, data.designation].filter(Boolean).join(" ");
    }

    return data.grade;
  },
  pickSerial = function pickSerial({
    company,
    data,
  }: {
    readonly company: ReturnType<typeof inferGradingCompany>;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    if (company === "PCGS") {
      return data.serial_number;
    }
    if (company === "TQG") {
      return data.serial_no;
    }
    return data.serial_number ?? data.serial;
  },
  pickCatalogNumber = function pickCatalogNumber({
    company,
    data,
  }: {
    readonly company: ReturnType<typeof inferGradingCompany>;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    const pmgNoteCatalogNumber = extractCatalogNumberFromPmNote(
      data.note,
      data.region,
    );

    if (company === "PCGS") {
      return data.catalog_number;
    }
    if (company === "TQG") {
      return data.world_pick;
    }

    return (
      pmgNoteCatalogNumber ??
      data.pmg_cert ??
      data.cert_no ??
      data.certificate_no ??
      data.certificate_number ??
      data.cert
    );
  },
  pickDenomination = function pickDenomination({
    company,
    data,
    pmgDescriptionFields,
  }: {
    readonly company: ReturnType<typeof inferGradingCompany>;
    readonly data: Readonly<Record<string, unknown>>;
    readonly pmgDescriptionFields: Readonly<
      ReturnType<typeof extractPmgDescriptionFields>
    >;
  }): unknown {
    if (data.denomination !== null && data.denomination !== undefined) {
      return data.denomination;
    }
    if (
      company === "TQG" &&
      data.face_value !== null &&
      data.face_value !== undefined
    ) {
      return data.face_value;
    }
    return pmgDescriptionFields.denomination;
  },
  pickIssueDate = function pickIssueDate({
    company,
    data,
    pmgDescriptionFields,
  }: {
    readonly company: ReturnType<typeof inferGradingCompany>;
    readonly data: Readonly<Record<string, unknown>>;
    readonly pmgDescriptionFields: Readonly<
      ReturnType<typeof extractPmgDescriptionFields>
    >;
  }): unknown {
    if (company === "PCGS" && data.date !== null && data.date !== undefined) {
      return data.date;
    }
    return pickScrapedIssueDate(company, data, pmgDescriptionFields.issueDate);
  },
  pickWatermark = function pickWatermark(
    data: Readonly<Record<string, unknown>>,
  ): unknown {
    if (data.watermark !== null && data.watermark !== undefined) {
      return data.watermark;
    }
    return extractWatermarkFromPmSignaturesVignettes(data.signatures_vignettes);
  },
  pickNotes = function pickNotes({
    company,
    data,
  }: {
    readonly company: ReturnType<typeof inferGradingCompany>;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    if (company !== "PCGS") {
      return undefined;
    }
    return data.banknote_details ?? data.details ?? undefined;
  },
  inferGradingCompany = function inferGradingCompany(
    url: string,
  ): "PMG" | "PCGS" | "TQG" | undefined {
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
  resolveScrapeUpdates = function resolveScrapeUpdates(
    currentForm: NoteFormState,
    scrapedUpdates: Readonly<Record<string, unknown>>,
  ): ScrapeResolution {
    const result: ScrapeResolution = { autoFillUpdates: {}, conflicts: [] };

    for (const [fieldName, scrapedValue] of Object.entries(scrapedUpdates)) {
      const nextValue = textValue(scrapedValue ?? "").trim();

      if (nextValue) {
        resolveScrapeFieldUpdate({ currentForm, fieldName, nextValue, result });
      }
    }

    return result;
  },
  urlHostname = function urlHostname(url: string): string {
    try {
      const parsedUrl = new URL(url);
      return parsedUrl.hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  },
  resolveScrapeSource = function resolveScrapeSource(url: string): string {
    const company = inferGradingCompany(url);
    if (company !== undefined) {
      return company;
    }
    {
      const hostname = urlHostname(url);
      if (hostname.length > 0) {
        return hostname;
      }
      return "the page";
    }
  },
  isJsonValue = function isJsonValue(
    value: unknown,
  ): value is DomainTypes.JsonValue {
    if (value === undefined) {
      return false;
    }
    if (
      value === null ||
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      return true;
    }
    if (Array.isArray(value)) {
      return value.every((entry) => isJsonValue(entry));
    }
    if (typeof value === "object") {
      return Object.values(value).every((entry) => isJsonValue(entry));
    }
    return false;
  },
  jsonDetailsFor = function jsonDetailsFor(
    value: Readonly<Record<string, unknown>>,
  ): DomainTypes.JsonValue | undefined {
    if (Object.keys(value).length === 0 || !isJsonValue(value)) {
      return undefined;
    }
    return value;
  },
  pendingScrapedImagesFromPreview = function pendingScrapedImagesFromPreview(
    images: readonly ApiTypes.ScrapePreviewImage[],
  ): Record<string, string | undefined> {
    const pendingImages: Record<string, string | undefined> = {};

    for (const image of images) {
      pendingImages[`image_${image.type}_${image.variant}`] = image.sourceUrl;
    }

    return pendingImages;
  },
  // One scrape preview in, everything the editor needs out: the fields it can
  // Fill, the conflicts that need a decision, the raw details it shows, the
  // Images it staged, and the source name its report uses.
  planScrapeResult = function planScrapeResult({
    currentForm,
    result,
    url,
  }: {
    readonly currentForm: NoteFormState;
    readonly result: ApiTypes.ScrapePreviewResult;
    readonly url: string;
  }): ScrapePlan {
    const mappedUpdates = mapScrapedFields(result.scraped_data, url),
      pageFieldNames = Object.keys(mappedUpdates).filter(
        (fieldName) => fieldName !== "grading_company",
      ),
      details = jsonDetailsFor(result.scraped_data),
      source = resolveScrapeSource(url),
      { autoFillUpdates, conflicts } = resolveScrapeUpdates(
        currentForm,
        mappedUpdates,
      );

    return {
      autoFillUpdates,
      conflicts,
      details,
      mappedUpdates,
      pageFieldNames,
      pendingImages: pendingScrapedImagesFromPreview(result.images),
      source,
    };
  },
  formatScrapeSummary = function formatScrapeSummary({
    count,
    reason,
    source,
  }: {
    readonly count: number;
    readonly reason: ScrapeSummaryReason;
    readonly source: string;
  }): string {
    if (count) {
      let text = "fields";
      if (count === 1) {
        text = "field";
      }
      return `Filled ${count} ${text} from ${source}.`;
    }

    if (reason === "kept") {
      return "No fields changed; the current values were kept.";
    }
    return `No fields changed; the note already matches ${source}.`;
  },
  isCdpUnreachableError = function isCdpUnreachableError(
    error: unknown,
  ): boolean {
    const message = errorMessage(error);
    return /Unable to reach the configured CDP|CDP browser .* unavailable|json\/version|Received no response from the chromium|Browser tab vanished/i.test(
      message,
    );
  },
  noteScrapeModule = {
    formatScrapeSummary,
    inferGradingCompany,
    isCdpUnreachableError,
    mapScrapedFields,
    pendingScrapedImagesFromPreview,
    planScrapeResult,
    resolveScrapeUpdates,
    urlHostname,
  };

interface ScrapePlan {
  readonly autoFillUpdates: Readonly<Record<string, string>>;
  readonly conflicts: readonly ScrapeConflict[];
  readonly details: DomainTypes.JsonValue | undefined;
  readonly mappedUpdates: Readonly<Record<string, unknown>>;
  readonly pageFieldNames: readonly string[];
  readonly pendingImages: Readonly<Record<string, string | undefined>>;
  readonly source: string;
}

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  ConflictDecision,
  ScrapeConflict,
  ScrapePlan,
  ScrapeProgress,
  ScrapeSummary,
  ScrapeSummaryReason,
};

export default noteScrapeModule;
