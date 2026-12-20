import type { NoteFormState, TextFieldName } from "./noteForm";
import type { ScrapePreviewImage, ScrapePreviewResult } from "../types/api";
import type { JsonValue } from "../types/domain";
import { NOTE_FIELD_LABELS } from "./noteForm";
import { chooseLazy } from "./chooseLazy";
import { errorMessage } from "./errors";
import { extractCatalogNumberFromPmNote } from "./pmgCatalogNumber";
import { extractPmgDescriptionFields } from "./pmgDescription";
import { textValue } from "./text";

export type ConflictDecision = "keep" | "replace";
export type ScrapeSummaryReason = "filled" | "match" | "kept";

export interface ScrapeConflict {
  fieldName: string;
  label: string;
  currentValue: string;
  scrapedValue: string;
}

export interface ScrapeProgress {
  source: string;
  count: number;
}

export interface ScrapeSummary {
  reason: ScrapeSummaryReason;
}

let normalizePcgsGrade = function normalizePcgsGrade(
    scrapedData: Record<string, unknown>,
  ): string | undefined {
    const displayGrade = textValue(scrapedData.display_grade ?? "").trim(),
      explicitGrade = textValue(scrapedData.grade ?? "").trim(),
      hasPpq =
        textValue(scrapedData.grade_desc ?? "").includes("PPQ") ||
        explicitGrade.includes("PPQ") ||
        scrapedData.opq === true;

    if (displayGrade) {
      let value;
      if (hasPpq) {
        value = "PPQ";
      } else {
        value = undefined;
      }
      return [displayGrade, value].filter(Boolean).join(" ");
    }

    if (!explicitGrade) {
      return undefined;
    }

    {
      const numericGrade =
        /\b(\d{1,3})\b/.exec(explicitGrade)?.[1] ?? undefined;
      if (!numericGrade) {
        return explicitGrade;
      }

      let value2;
      if (hasPpq) {
        value2 = "PPQ";
      } else {
        value2 = undefined;
      }
      return [numericGrade, value2].filter(Boolean).join(" ");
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
    return pmgDescriptionFields.issueDate;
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

export const inferGradingCompany = function inferGradingCompany(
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
      company = inferGradingCompany(url);
    let pmgDescriptionFields, grade;
    if (company === "PMG") {
      pmgDescriptionFields = extractPmgDescriptionFields(
        scrapedData.note_description ?? scrapedData.description,
      );
    } else {
      pmgDescriptionFields = {};
    }

    grade = pickGrade({ company, data: scrapedData });
    if (grade) {
      updates.grade = grade;
    }

    {
      const serial = pickSerial({ company, data: scrapedData });
      if (serial) {
        updates.serial = serial;
      }
    }

    {
      const catalogNumber = pickCatalogNumber({ company, data: scrapedData });
      if (catalogNumber) {
        updates.catalog_number = catalogNumber;
      }
    }

    {
      const denomination = pickDenomination({
        company,
        data: scrapedData,
        pmgDescriptionFields,
      });
      if (denomination) {
        updates.denomination = denomination;
      }
    }

    {
      const issueDate = pickIssueDate({
        company,
        data: scrapedData,
        pmgDescriptionFields,
      });
      if (issueDate) {
        updates.issue_date = issueDate;
      }
    }

    {
      const watermark = pickWatermark(scrapedData);
      if (watermark) {
        updates.watermark = watermark;
      }
    }

    {
      const notes = pickNotes({ company, data: scrapedData });
      if (notes) {
        updates.notes = notes;
      }
    }

    if (company) {
      updates.grading_company = company;
    }

    return updates;
  },
  resolveScrapeUpdates = function resolveScrapeUpdates(
    currentForm: NoteFormState,
    scrapedUpdates: Record<string, unknown>,
  ): { autoFillUpdates: Record<string, string>; conflicts: ScrapeConflict[] } {
    const result: {
      autoFillUpdates: Record<string, string>;
      conflicts: ScrapeConflict[];
    } = { autoFillUpdates: {}, conflicts: [] };

    for (const [fieldName, scrapedValue] of Object.entries(scrapedUpdates)) {
      const nextValue = textValue(scrapedValue ?? "").trim();

      if (!nextValue) {
        continue;
      }

      {
        const currentValue = String(currentForm[fieldName] ?? "").trim();

        if (!currentValue) {
          result.autoFillUpdates[fieldName] = nextValue;
          continue;
        }

        if (currentValue === nextValue) {
          continue;
        }

        result.conflicts.push({
          currentValue,
          fieldName,
          label: NOTE_FIELD_LABELS[fieldName as TextFieldName],
          scrapedValue: nextValue,
        });
      }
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
  };

export interface ScrapePlan {
  autoFillUpdates: Record<string, string>;
  conflicts: ScrapeConflict[];
  details: JsonValue | undefined;
  mappedUpdates: Record<string, unknown>;
  pageFieldNames: string[];
  pendingImages: Record<string, string | undefined>;
  source: string;
}
