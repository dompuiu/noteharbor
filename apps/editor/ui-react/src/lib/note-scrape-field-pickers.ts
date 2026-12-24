import type NoteScrapeTypes from "./note-scrape-types";
import extractCatalogNumberFromPmNote from "./pmg-catalog-number";
import type extractPmgDescriptionFields from "./pmg-description";
import textValue from "./text";

type GradingCompany = NoteScrapeTypes["GradingCompany"];

interface CompanyDataOptions {
  readonly company: GradingCompany;
  readonly data: Readonly<Record<string, unknown>>;
}

interface FieldPickerOptions extends CompanyDataOptions {
  readonly pmgDescriptionFields: Readonly<
    ReturnType<typeof extractPmgDescriptionFields>
  >;
}

const formatPcgsGrade = function formatPcgsGrade(
    grade: string,
    hasPpq: boolean,
  ): string {
    if (hasPpq) {
      return `${grade} PPQ`;
    }
    return grade;
  },
  hasPpqGrade = function hasPpqGrade(
    scrapedData: Readonly<Record<string, unknown>>,
    explicitGrade: string,
  ): boolean {
    return (
      textValue(scrapedData.grade_desc ?? "").includes("PPQ") ||
      explicitGrade.includes("PPQ") ||
      scrapedData.opq === true
    );
  },
  formatExplicitPcgsGrade = function formatExplicitPcgsGrade(
    explicitGrade: string,
    hasPpq: boolean,
  ): string {
    const numericGrade =
      /\b(?<grade>\d{1,3})\b/.exec(explicitGrade)?.[1] ?? undefined;

    if (numericGrade === undefined || numericGrade.length === 0) {
      return explicitGrade;
    }

    return formatPcgsGrade(numericGrade, hasPpq);
  },
  normalizePcgsGrade = function normalizePcgsGrade(
    scrapedData: Readonly<Record<string, unknown>>,
  ): string | undefined {
    const displayGrade = textValue(scrapedData.display_grade ?? "").trim(),
      explicitGrade = textValue(scrapedData.grade ?? "").trim(),
      hasPpq = hasPpqGrade(scrapedData, explicitGrade);

    if (displayGrade) {
      return formatPcgsGrade(displayGrade, hasPpq);
    }
    if (!explicitGrade) {
      return undefined;
    }
    return formatExplicitPcgsGrade(explicitGrade, hasPpq);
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
  pickScrapedIssueDate = function pickScrapedIssueDate(
    company: GradingCompany,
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
  pickGrade = function pickGrade({
    company,
    data,
  }: CompanyDataOptions): unknown {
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
  }: CompanyDataOptions): unknown {
    if (company === "PCGS") {
      return data.serial_number;
    }
    if (company === "TQG") {
      return data.serial_no;
    }
    return data.serial_number ?? data.serial;
  },
  pickPmgCatalogNumber = function pickPmgCatalogNumber(
    data: Readonly<Record<string, unknown>>,
  ): unknown {
    return (
      extractCatalogNumberFromPmNote(data.note, data.region) ??
      data.pmg_cert ??
      data.cert_no ??
      data.certificate_no ??
      data.certificate_number ??
      data.cert
    );
  },
  pickCatalogNumber = function pickCatalogNumber({
    company,
    data,
  }: CompanyDataOptions): unknown {
    if (company === "PCGS") {
      return data.catalog_number;
    }
    if (company === "TQG") {
      return data.world_pick;
    }

    return pickPmgCatalogNumber(data);
  },
  pickDenomination = function pickDenomination({
    company,
    data,
    pmgDescriptionFields,
  }: FieldPickerOptions): unknown {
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
  }: FieldPickerOptions): unknown {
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
  }: CompanyDataOptions): unknown {
    if (company !== "PCGS") {
      return undefined;
    }
    return data.banknote_details ?? data.details ?? undefined;
  },
  noteScrapeFieldPickersModule = {
    pickCatalogNumber,
    pickDenomination,
    pickGrade,
    pickIssueDate,
    pickNotes,
    pickSerial,
    pickWatermark,
  };

export default noteScrapeFieldPickersModule;
