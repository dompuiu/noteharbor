import type { NoteFormState, TextFieldName } from "./noteForm";
import type { ScrapePreviewImage, ScrapePreviewResult } from "../types/api";
import type { JsonValue } from "../types/domain";
import chooseLazy from "./chooseLazy";
import errorsModule from "./errors";
import extractCatalogNumberFromPmNote from "./pmgCatalogNumber";
import extractPmgDescriptionFields from "./pmgDescription";
import noteFormModule from "./noteForm";
import textValue from "./text";

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type ConflictDecision = "keep" | "replace";
// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type ScrapeSummaryReason = "filled" | "match" | "kept";

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface ScrapeConflict {
  fieldName: string;
  label: string;
  currentValue: string;
  scrapedValue: string;
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface ScrapeProgress {
  source: string;
  count: number;
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface ScrapeSummary {
  reason: ScrapeSummaryReason;
}

interface ScrapeResolution {
  autoFillUpdates: Record<string, string>;
  conflicts: ScrapeConflict[];
}

interface ResolveScrapeFieldUpdateOptions {
  currentForm: NoteFormState;
  fieldName: string;
  nextValue: string;
  result: ScrapeResolution;
}

let { NOTE_FIELD_LABELS } = noteFormModule,
  { errorMessage } = errorsModule,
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
    updates: Record<string, unknown>,
    fieldName: string,
    value: unknown,
  ): void {
    if (value) {
      updates[fieldName] = value;
    }
  },
  extractScrapedPmgFields = function extractScrapedPmgFields(
    company: ReturnType<typeof inferGradingCompany>,
    scrapedData: Record<string, unknown>,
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
      result.autoFillUpdates[fieldName] = nextValue;
      return;
    }

    if (currentValue === nextValue) {
      return;
    }

    result.conflicts.push({
      currentValue,
      fieldName,
      label: NOTE_FIELD_LABELS[fieldName as TextFieldName],
      scrapedValue: nextValue,
    });
  },
  pickScrapedIssueDate = function pickScrapedIssueDate(
    company: ReturnType<typeof inferGradingCompany>,
    data: Record<string, unknown>,
    fallback: unknown,
  ): unknown {
    if (data.issue_date != undefined) {
      return data.issue_date;
    }
    if (data.year != undefined) {
      return data.year;
    }
    if (data.date != undefined) {
      return data.date;
    }
    if (company === "TQG" && data.years != undefined) {
      return data.years;
    }
    return fallback;
  },
  normalizePcgsGrade = function normalizePcgsGrade(
    scrapedData: Record<string, unknown>,
  ): string | undefined {
    const displayGrade = textValue(scrapedData.display_grade ?? "").trim(),
      explicitGrade = textValue(scrapedData.grade ?? "").trim(),
      hasPpq =
        textValue(scrapedData.grade_desc ?? "").includes("PPQ") ||
        explicitGrade.includes("PPQ") ||
        scrapedData.opq === true,
      numericGrade = /\b(\d{1,3})\b/.exec(explicitGrade)?.[1] ?? undefined;

    if (displayGrade) {
      return formatPcgsGrade(displayGrade, hasPpq);
    }

    if (!explicitGrade) {
      return undefined;
    }

    if (!numericGrade) {
      return explicitGrade;
    }

    return formatPcgsGrade(numericGrade, hasPpq);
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
        const match = /\bWmk:\s*(.+?)(?:\s*[;,|]\s*|$)/i.exec(normalized);
        return match?.[1]?.trim() || undefined;
      }
    },
  pickGrade = function pickGrade({
    company,
    data,
  }: {
    company: ReturnType<typeof inferGradingCompany>;
    data: Record<string, unknown>;
  }): unknown {
    let pcgsGrade;
    if (company === "PCGS") {
      pcgsGrade = normalizePcgsGrade(data);
    } else {
      pcgsGrade = undefined;
    }

    if (pcgsGrade) {
      return pcgsGrade;
    }

    if (company === "TQG") {
      return [data.grade, data.designation].filter(Boolean).join(" ");
    }

    return data.grade;
  },
  pickSerial = function pickSerial({
    company,
    data,
  }: {
    company: ReturnType<typeof inferGradingCompany>;
    data: Record<string, unknown>;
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
    company: ReturnType<typeof inferGradingCompany>;
    data: Record<string, unknown>;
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
    company: ReturnType<typeof inferGradingCompany>;
    data: Record<string, unknown>;
    pmgDescriptionFields: ReturnType<typeof extractPmgDescriptionFields>;
  }): unknown {
    if (data.denomination != undefined) {
      return data.denomination;
    }
    if (company === "TQG" && data.face_value != undefined) {
      return data.face_value;
    }
    return pmgDescriptionFields.denomination;
  },
  pickIssueDate = function pickIssueDate({
    company,
    data,
    pmgDescriptionFields,
  }: {
    company: ReturnType<typeof inferGradingCompany>;
    data: Record<string, unknown>;
    pmgDescriptionFields: ReturnType<typeof extractPmgDescriptionFields>;
  }): unknown {
    if (company === "PCGS" && data.date != undefined) {
      return data.date;
    }
    return pickScrapedIssueDate(company, data, pmgDescriptionFields.issueDate);
  },
  pickWatermark = function pickWatermark(
    data: Record<string, unknown>,
  ): unknown {
    if (data.watermark != undefined) {
      return data.watermark;
    }
    return extractWatermarkFromPmSignaturesVignettes(data.signatures_vignettes);
  },
  pickNotes = function pickNotes({
    company,
    data,
  }: {
    company: ReturnType<typeof inferGradingCompany>;
    data: Record<string, unknown>;
  }): unknown {
    if (company !== "PCGS") {
      return undefined;
    }
    return data.banknote_details ?? data.details ?? undefined;
  };

const inferGradingCompany = function inferGradingCompany(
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
    scrapedData: Record<string, unknown>,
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
    scrapedUpdates: Record<string, unknown>,
  ): ScrapeResolution {
    const result: ScrapeResolution = { autoFillUpdates: {}, conflicts: [] };

    for (const [fieldName, scrapedValue] of Object.entries(scrapedUpdates)) {
      const nextValue = textValue(scrapedValue ?? "").trim();

      if (!nextValue) {
        continue;
      }

      resolveScrapeFieldUpdate({ currentForm, fieldName, nextValue, result });
    }

    return result;
  },
  urlHostname = function urlHostname(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  },
  pendingScrapedImagesFromPreview = function pendingScrapedImagesFromPreview(
    images: ScrapePreviewImage[],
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
    currentForm: NoteFormState;
    result: ScrapePreviewResult;
    url: string;
  }): ScrapePlan {
    const mappedUpdates = mapScrapedFields(result.scraped_data, url),
      pageFieldNames = Object.keys(mappedUpdates).filter(
        (fieldName) => fieldName !== "grading_company",
      ),
      details = chooseLazy(
        Object.keys(result.scraped_data).length > 0,
        () => result.scraped_data as JsonValue,
        () => undefined,
      ),
      source = inferGradingCompany(url) || urlHostname(url) || "the page",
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
    count: number;
    reason: ScrapeSummaryReason;
    source: string;
  }): string {
    if (count) {
      let text;
      if (count === 1) {
        text = "field";
      } else {
        text = "fields";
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

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface ScrapePlan {
  autoFillUpdates: Record<string, string>;
  conflicts: ScrapeConflict[];
  details: JsonValue | undefined;
  mappedUpdates: Record<string, unknown>;
  pageFieldNames: string[];
  pendingImages: Record<string, string | undefined>;
  source: string;
}

export default noteScrapeModule;
