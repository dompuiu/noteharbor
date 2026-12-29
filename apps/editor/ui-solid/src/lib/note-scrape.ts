/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-unused-vars, eslint/one-var, eslint/sort-imports, import/no-anonymous-default-export, import/no-named-export, typescript/no-base-to-string, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- Scrape parsing, planning, and browser readiness helpers share one domain module. */
import { scrapeTimeoutMessage } from "./api-scrape";
import errorsModule from "./errors";
import noteFormModule from "./note-form";
import type DomainTypes from "../types/domain";
import type ApiTypes from "../types/api";
import textValue from "./text";

type ConflictDecision = "keep" | "replace";
type GradingCompany = "PMG" | "PCGS" | "TQG" | undefined;
type ScrapeSummaryReason = "filled" | "match" | "kept";

interface ScrapeConflict {
  readonly currentValue: string;
  readonly fieldName: string;
  readonly label: string;
  readonly scrapedValue: string;
}

interface ScrapeProgress {
  readonly count: number;
  readonly source: string;
}

interface ScrapeSummary {
  readonly reason: ScrapeSummaryReason;
}

interface ScrapeResolution {
  readonly autoFillUpdates: Readonly<Record<string, string>>;
  readonly conflicts: readonly ScrapeConflict[];
}

interface ResolveScrapeFieldUpdateOptions {
  readonly currentForm: Record<string, unknown>;
  readonly fieldName: string;
  readonly nextValue: string;
  readonly result: ScrapeResolution;
}

interface ScrapePlan {
  readonly autoFillUpdates: Readonly<Record<string, string>>;
  readonly conflicts: readonly ScrapeConflict[];
  readonly details: DomainTypes.JsonValue | undefined;
  readonly mappedUpdates: Readonly<Record<string, unknown>>;
  readonly pageFieldNames: readonly string[];
  readonly pendingImages: Readonly<Record<string, string | undefined>>;
  readonly source: string;
}

interface BrowserStatusLike {
  readonly available: boolean;
  readonly error: string | undefined;
}

interface DesktopBridgeLike {
  readonly getScrapeBrowserStatus?: () => Promise<BrowserStatusLike>;
  readonly openScrapeBrowser?: () => Promise<BrowserStatusLike>;
}

const { NOTE_FIELD_LABELS, isTextFieldName } = noteFormModule,
  fieldLabelSolid = function fieldLabelSolid(fieldName: string): string {
    if (isTextFieldName(fieldName)) {
      return NOTE_FIELD_LABELS[fieldName];
    }
    return fieldName;
  },
  inferGradingCompanySolid = function inferGradingCompanySolid(
    urlSolid: string,
  ): GradingCompany {
    const lowerSolid = urlSolid.toLowerCase();
    if (lowerSolid.includes("pmgnotes.com")) {
      return "PMG";
    }
    if (lowerSolid.includes("pcgs.com/banknotes/cert/")) {
      return "PCGS";
    }
    if (lowerSolid.includes("tqggrading.com")) {
      return "TQG";
    }
    return undefined;
  },
  addScrapedValueSolid = function addScrapedValueSolid(
    updatesSolid: Record<string, unknown>,
    fieldName: string,
    valueSolid: unknown,
  ): void {
    if (
      valueSolid !== null &&
      valueSolid !== undefined &&
      valueSolid !== "" &&
      valueSolid !== false &&
      valueSolid !== 0 &&
      !(typeof valueSolid === "number" && Number.isNaN(valueSolid))
    ) {
      Reflect.set(updatesSolid, fieldName, valueSolid);
    }
  },
  catalogNumberWithoutRegionSolid = function catalogNumberWithoutRegionSolid(
    normalizedSolid: string,
    regionValueSolid?: unknown,
  ): string | undefined {
    const regionSolid = textValue(regionValueSolid ?? "").trim();
    if (
      !regionSolid ||
      !normalizedSolid.toUpperCase().startsWith(regionSolid.toUpperCase())
    ) {
      return undefined;
    }
    const catalogNumberSolid = normalizedSolid.slice(regionSolid.length).trim();
    if (!catalogNumberSolid) {
      return undefined;
    }
    return catalogNumberSolid;
  },
  catalogNumberFromDigitRunSolid = function catalogNumberFromDigitRunSolid(
    normalizedSolid: string,
  ): string | undefined {
    const compactSolid = normalizedSolid.replaceAll(/[\s_-]+/g, ""),
      matchSolid = /(?<catalogNumber>\d+[A-Za-z]*)/.exec(compactSolid);
    if (!matchSolid) {
      return undefined;
    }
    return matchSolid[1];
  },
  extractCatalogNumberFromPmNoteSolid =
    function extractCatalogNumberFromPmNoteSolid(
      noteValueSolid: unknown,
      regionValueSolid?: unknown,
    ): string | undefined {
      const normalizedSolid = textValue(noteValueSolid ?? "").trim();
      if (!normalizedSolid) {
        return undefined;
      }
      return (
        catalogNumberWithoutRegionSolid(normalizedSolid, regionValueSolid) ??
        catalogNumberFromDigitRunSolid(normalizedSolid)
      );
    },
  normalizePmgDescriptionSolid = function normalizePmgDescriptionSolid(
    valueSolid: unknown,
  ): string {
    return textValue(valueSolid ?? "")
      .replaceAll(/\s+/g, " ")
      .trim();
  },
  cleanPmgDescriptionSolid = function cleanPmgDescriptionSolid(
    normalizedSolid: string,
  ): string {
    return normalizedSolid
      .replaceAll(/\s*"SPECIMEN"\s*/gi, " ")
      .replace(/\s+-\s+Wmk:\s*.+$/i, "")
      .replace(/\s+-\s*Printer:\s*.+$/i, "")
      .replace(/\s+-\s*(?:Uncut\s+)?Sheets?\s+of\s+\d+.*$/i, "")
      .replace(/\s+(?:Uncut\s+)?Sheets?\s+of\s+\d+\s*$/i, "")
      .replace(
        /(?<date>\b(?:\d{3,4}|ND\s*\([^)]*\)))\s+-\s+(?!\d).+$/i,
        "$<date>",
      )
      .trim();
  },
  parsePmgIssueDateSolid = function parsePmgIssueDateSolid(
    cleanedSolid: string,
  ): {
    readonly denominationSource: string;
    readonly issueDate: string | undefined;
  } {
    const ndMatchSolid = /\bND\s*\((?<date>[^)]+)\)\s*$/i.exec(cleanedSolid),
      trailingDateMatchSolid = /(?<date>\d{4}(?:\s*-\s*\d{1,4})?)\s*$/.exec(
        cleanedSolid,
      );
    if (ndMatchSolid) {
      return {
        denominationSource: cleanedSolid.slice(0, ndMatchSolid.index).trim(),
        issueDate: ndMatchSolid[1].trim(),
      };
    }
    if (trailingDateMatchSolid) {
      return {
        denominationSource: cleanedSolid
          .slice(0, trailingDateMatchSolid.index)
          .trim(),
        issueDate: trailingDateMatchSolid[1].replaceAll(/\s+/g, ""),
      };
    }
    return { denominationSource: cleanedSolid, issueDate: undefined };
  },
  stripPmgCatalogReferencesSolid = function stripPmgCatalogReferencesSolid(
    denominationSource: string,
  ): string {
    return denominationSource
      .replace(/\s+[A-Za-z]+-?\d+[A-Za-z0-9-]*$/, "")
      .replace(/\s+Pick(?:\s+Unlisted)?$/i, "")
      .trim();
  },
  matchPmgDenominationSolid = function matchPmgDenominationSolid(
    denominationSource: string,
  ): string | undefined {
    const denominationMatchSolid =
        /(?<denomination>\d[\d,./]*\s+[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,2})\s*$/.exec(
          denominationSource,
        ),
      denominationSolid = denominationMatchSolid?.[1]?.trim();
    if (denominationSolid === undefined || denominationSolid === "") {
      return undefined;
    }
    return denominationSolid;
  },
  extractPmgDescriptionFieldsSolid = function extractPmgDescriptionFieldsSolid(
    valueSolid?: unknown,
  ): { readonly denomination?: string; readonly issueDate?: string } {
    const normalizedSolid = normalizePmgDescriptionSolid(valueSolid),
      cleanedSolid = cleanPmgDescriptionSolid(normalizedSolid),
      { denominationSource, issueDate } = parsePmgIssueDateSolid(cleanedSolid);
    if (!normalizedSolid) {
      return {};
    }
    return {
      denomination: matchPmgDenominationSolid(
        stripPmgCatalogReferencesSolid(denominationSource),
      ),
      issueDate,
    };
  },
  formatPcgsGradeSolid = function formatPcgsGradeSolid(
    gradeSolid: string,
    hasPpqSolid: boolean,
  ): string {
    if (hasPpqSolid) {
      return `${gradeSolid} PPQ`;
    }
    return gradeSolid;
  },
  hasPpqGradeSolid = function hasPpqGradeSolid(
    scrapedDataSolid: Readonly<Record<string, unknown>>,
    explicitGradeSolid: string,
  ): boolean {
    return (
      textValue(scrapedDataSolid.grade_desc ?? "").includes("PPQ") ||
      explicitGradeSolid.includes("PPQ") ||
      scrapedDataSolid.opq === true
    );
  },
  formatExplicitPcgsGradeSolid = function formatExplicitPcgsGradeSolid(
    explicitGradeSolid: string,
    hasPpqSolid: boolean,
  ): string {
    const numericGradeSolid =
      /\b(?<grade>\d{1,3})\b/.exec(explicitGradeSolid)?.[1] ?? undefined;
    if (numericGradeSolid === undefined || numericGradeSolid.length === 0) {
      return explicitGradeSolid;
    }
    return formatPcgsGradeSolid(numericGradeSolid, hasPpqSolid);
  },
  normalizePcgsGradeSolid = function normalizePcgsGradeSolid(
    scrapedDataSolid: Readonly<Record<string, unknown>>,
  ): string | undefined {
    const displayGradeSolid = textValue(
        scrapedDataSolid.display_grade ?? "",
      ).trim(),
      explicitGradeSolid = textValue(scrapedDataSolid.grade ?? "").trim(),
      hasPpqSolid = hasPpqGradeSolid(scrapedDataSolid, explicitGradeSolid);
    if (displayGradeSolid) {
      return formatPcgsGradeSolid(displayGradeSolid, hasPpqSolid);
    }
    if (!explicitGradeSolid) {
      return undefined;
    }
    return formatExplicitPcgsGradeSolid(explicitGradeSolid, hasPpqSolid);
  },
  extractWatermarkFromPmSignaturesVignettesSolid =
    function extractWatermarkFromPmSignaturesVignettesSolid(
      valueSolid: unknown,
    ): string | undefined {
      const normalizedSolid = textValue(valueSolid ?? "").trim();
      if (!normalizedSolid) {
        return undefined;
      }
      const matchSolid = /\bWmk:\s*(?<mark>.+?)(?:\s*[;,|]\s*|$)/i.exec(
          normalizedSolid,
        ),
        markSolid = matchSolid?.[1]?.trim();
      if (markSolid === undefined || markSolid.length === 0) {
        return undefined;
      }
      return markSolid;
    },
  pickScrapedIssueDateSolid = function pickScrapedIssueDateSolid(
    companySolid: GradingCompany,
    dataSolid: Readonly<Record<string, unknown>>,
    fallbackSolid: unknown,
  ): unknown {
    if (dataSolid.issue_date !== null && dataSolid.issue_date !== undefined) {
      return dataSolid.issue_date;
    }
    if (dataSolid.year !== null && dataSolid.year !== undefined) {
      return dataSolid.year;
    }
    if (dataSolid.date !== null && dataSolid.date !== undefined) {
      return dataSolid.date;
    }
    if (
      companySolid === "TQG" &&
      dataSolid.years !== null &&
      dataSolid.years !== undefined
    ) {
      return dataSolid.years;
    }
    return fallbackSolid;
  },
  pickGradeSolid = function pickGradeSolid(optionsSolid: {
    readonly company: GradingCompany;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    if (optionsSolid.company === "PCGS") {
      const pcgsGradeSolid = normalizePcgsGradeSolid(optionsSolid.data);
      if (pcgsGradeSolid !== undefined && pcgsGradeSolid.length > 0) {
        return pcgsGradeSolid;
      }
    } else if (optionsSolid.company === "TQG") {
      return [optionsSolid.data.grade, optionsSolid.data.designation]
        .filter(Boolean)
        .join(" ");
    }
    return optionsSolid.data.grade;
  },
  pickSerialSolid = function pickSerialSolid(optionsSolid: {
    readonly company: GradingCompany;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    if (optionsSolid.company === "PCGS") {
      return optionsSolid.data.serial_number;
    }
    if (optionsSolid.company === "TQG") {
      return optionsSolid.data.serial_no;
    }
    return optionsSolid.data.serial_number ?? optionsSolid.data.serial;
  },
  pickPmgCatalogNumberSolid = function pickPmgCatalogNumberSolid(
    dataSolid: Readonly<Record<string, unknown>>,
  ): unknown {
    return (
      extractCatalogNumberFromPmNoteSolid(dataSolid.note, dataSolid.region) ??
      dataSolid.pmg_cert ??
      dataSolid.cert_no ??
      dataSolid.certificate_no ??
      dataSolid.certificate_number ??
      dataSolid.cert
    );
  },
  pickCatalogNumberSolid = function pickCatalogNumberSolid(optionsSolid: {
    readonly company: GradingCompany;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    if (optionsSolid.company === "PCGS") {
      return optionsSolid.data.catalog_number;
    }
    if (optionsSolid.company === "TQG") {
      return optionsSolid.data.world_pick;
    }
    return pickPmgCatalogNumberSolid(optionsSolid.data);
  },
  pickDenominationSolid = function pickDenominationSolid(optionsSolid: {
    readonly company: GradingCompany;
    readonly data: Readonly<Record<string, unknown>>;
    readonly pmgDescriptionFields: Readonly<{
      readonly denomination?: string;
      readonly issueDate?: string;
    }>;
  }): unknown {
    if (
      optionsSolid.data.denomination !== null &&
      optionsSolid.data.denomination !== undefined
    ) {
      return optionsSolid.data.denomination;
    }
    if (
      optionsSolid.company === "TQG" &&
      optionsSolid.data.face_value !== null &&
      optionsSolid.data.face_value !== undefined
    ) {
      return optionsSolid.data.face_value;
    }
    return optionsSolid.pmgDescriptionFields.denomination;
  },
  pickIssueDateSolid = function pickIssueDateSolid(optionsSolid: {
    readonly company: GradingCompany;
    readonly data: Readonly<Record<string, unknown>>;
    readonly pmgDescriptionFields: Readonly<{
      readonly denomination?: string;
      readonly issueDate?: string;
    }>;
  }): unknown {
    if (
      optionsSolid.company === "PCGS" &&
      optionsSolid.data.date !== null &&
      optionsSolid.data.date !== undefined
    ) {
      return optionsSolid.data.date;
    }
    return pickScrapedIssueDateSolid(
      optionsSolid.company,
      optionsSolid.data,
      optionsSolid.pmgDescriptionFields.issueDate,
    );
  },
  pickWatermarkSolid = function pickWatermarkSolid(
    dataSolid: Readonly<Record<string, unknown>>,
  ): unknown {
    if (dataSolid.watermark !== null && dataSolid.watermark !== undefined) {
      return dataSolid.watermark;
    }
    return extractWatermarkFromPmSignaturesVignettesSolid(
      dataSolid.signatures_vignettes,
    );
  },
  pickNotesSolid = function pickNotesSolid(optionsSolid: {
    readonly company: GradingCompany;
    readonly data: Readonly<Record<string, unknown>>;
  }): unknown {
    if (optionsSolid.company !== "PCGS") {
      return undefined;
    }
    return (
      optionsSolid.data.banknote_details ??
      optionsSolid.data.details ??
      undefined
    );
  },
  extractScrapedPmgFieldsSolid = function extractScrapedPmgFieldsSolid(
    companySolid: GradingCompany,
    scrapedDataSolid: Readonly<Record<string, unknown>>,
  ): ReturnType<typeof extractPmgDescriptionFieldsSolid> {
    if (companySolid === "PMG") {
      return extractPmgDescriptionFieldsSolid(
        scrapedDataSolid.note_description ?? scrapedDataSolid.description,
      );
    }
    return {};
  },
  mapScrapedFieldsSolid = function mapScrapedFieldsSolid(
    scrapedDataSolid: Readonly<Record<string, unknown>>,
    urlSolid: string,
  ): Record<string, unknown> {
    const updatesSolid: Record<string, unknown> = {},
      companySolid = inferGradingCompanySolid(urlSolid),
      pickerDataSolid = { company: companySolid, data: scrapedDataSolid },
      pmgDescriptionFieldsSolid = extractScrapedPmgFieldsSolid(
        companySolid,
        scrapedDataSolid,
      );
    addScrapedValueSolid(
      updatesSolid,
      "grade",
      pickGradeSolid(pickerDataSolid),
    );
    addScrapedValueSolid(
      updatesSolid,
      "serial",
      pickSerialSolid(pickerDataSolid),
    );
    addScrapedValueSolid(
      updatesSolid,
      "catalog_number",
      pickCatalogNumberSolid(pickerDataSolid),
    );
    addScrapedValueSolid(
      updatesSolid,
      "watermark",
      pickWatermarkSolid(scrapedDataSolid),
    );
    addScrapedValueSolid(
      updatesSolid,
      "notes",
      pickNotesSolid(pickerDataSolid),
    );
    addScrapedValueSolid(updatesSolid, "grading_company", companySolid);
    addScrapedValueSolid(
      updatesSolid,
      "denomination",
      pickDenominationSolid({
        company: companySolid,
        data: scrapedDataSolid,
        pmgDescriptionFields: pmgDescriptionFieldsSolid,
      }),
    );
    addScrapedValueSolid(
      updatesSolid,
      "issue_date",
      pickIssueDateSolid({
        company: companySolid,
        data: scrapedDataSolid,
        pmgDescriptionFields: pmgDescriptionFieldsSolid,
      }),
    );
    return updatesSolid;
  },
  appendScrapeConflictSolid = function appendScrapeConflictSolid(
    resultSolid: ScrapeResolution,
    conflictSolid: ScrapeConflict,
  ): void {
    Reflect.set(resultSolid, "conflicts", [
      ...resultSolid.conflicts,
      conflictSolid,
    ]);
  },
  resolveScrapeFieldUpdateSolid = function resolveScrapeFieldUpdateSolid(
    optionsSolid: ResolveScrapeFieldUpdateOptions,
  ): void {
    const currentValueSolid = String(
      optionsSolid.currentForm[optionsSolid.fieldName] ?? "",
    ).trim();
    if (!currentValueSolid) {
      Reflect.set(
        optionsSolid.result.autoFillUpdates,
        optionsSolid.fieldName,
        optionsSolid.nextValue,
      );
      return;
    }
    if (currentValueSolid === optionsSolid.nextValue) {
      return;
    }
    appendScrapeConflictSolid(optionsSolid.result, {
      currentValue: currentValueSolid,
      fieldName: optionsSolid.fieldName,
      label: fieldLabelSolid(optionsSolid.fieldName),
      scrapedValue: optionsSolid.nextValue,
    });
  },
  resolveScrapeUpdatesSolid = function resolveScrapeUpdatesSolid(
    currentFormSolid: Record<string, unknown>,
    scrapedUpdatesSolid: Readonly<Record<string, unknown>>,
  ): ScrapeResolution {
    const resultSolid: ScrapeResolution = {
      autoFillUpdates: {},
      conflicts: [],
    };
    for (const [fieldName, scrapedValue] of Object.entries(
      scrapedUpdatesSolid,
    )) {
      const nextValueSolid = textValue(scrapedValue ?? "").trim();
      if (nextValueSolid) {
        resolveScrapeFieldUpdateSolid({
          currentForm: currentFormSolid,
          fieldName,
          nextValue: nextValueSolid,
          result: resultSolid,
        });
      }
    }
    return resultSolid;
  },
  urlHostnameSolid = function urlHostnameSolid(urlSolid: string): string {
    try {
      const parsedUrlSolid = new URL(urlSolid);
      return parsedUrlSolid.hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  },
  resolveScrapeSourceSolid = function resolveScrapeSourceSolid(
    urlSolid: string,
  ): string {
    const companySolid = inferGradingCompanySolid(urlSolid);
    if (companySolid !== undefined) {
      return companySolid;
    }
    const hostnameSolid = urlHostnameSolid(urlSolid);
    if (hostnameSolid.length > 0) {
      return hostnameSolid;
    }
    return "the page";
  },
  isJsonPrimitiveSolid = function isJsonPrimitiveSolid(
    valueSolid: unknown,
  ): valueSolid is null | string | number | boolean {
    return (
      valueSolid === null ||
      typeof valueSolid === "string" ||
      typeof valueSolid === "number" ||
      typeof valueSolid === "boolean"
    );
  },
  isJsonValueSolid = function isJsonValueSolid(
    valueSolid: unknown,
  ): valueSolid is DomainTypes.JsonValue {
    if (valueSolid === undefined) {
      return false;
    }
    if (isJsonPrimitiveSolid(valueSolid)) {
      return true;
    }
    if (Array.isArray(valueSolid)) {
      return valueSolid.every((entrySolid) => isJsonValueSolid(entrySolid));
    }
    if (typeof valueSolid === "object") {
      return Object.values(valueSolid).every((entrySolid) =>
        isJsonValueSolid(entrySolid),
      );
    }
    return false;
  },
  jsonDetailsForSolid = function jsonDetailsForSolid(
    valueSolid: Readonly<Record<string, unknown>>,
  ): DomainTypes.JsonValue | undefined {
    if (Object.keys(valueSolid).length === 0 || !isJsonValueSolid(valueSolid)) {
      return undefined;
    }
    return valueSolid;
  },
  pendingScrapedImagesFromPreviewSolid =
    function pendingScrapedImagesFromPreviewSolid(
      imagesSolid: readonly ApiTypes.ScrapePreviewImage[],
    ): Record<string, string | undefined> {
      const pendingImagesSolid: Record<string, string | undefined> = {};
      for (const imageSolid of imagesSolid) {
        pendingImagesSolid[`image_${imageSolid.type}_${imageSolid.variant}`] =
          imageSolid.sourceUrl;
      }
      return pendingImagesSolid;
    },
  scrapePageFieldNamesSolid = function scrapePageFieldNamesSolid(
    mappedUpdatesSolid: Readonly<Record<string, unknown>>,
  ): string[] {
    return Object.keys(mappedUpdatesSolid).filter(
      (fieldName) => fieldName !== "grading_company",
    );
  },
  planScrapeResultSolid = function planScrapeResultSolid(optionsSolid: {
    readonly currentForm: Record<string, unknown>;
    readonly result: ApiTypes.ScrapePreviewResult;
    readonly url: string;
  }): ScrapePlan {
    const mappedUpdatesSolid = mapScrapedFieldsSolid(
        optionsSolid.result.scraped_data,
        optionsSolid.url,
      ),
      { autoFillUpdates, conflicts } = resolveScrapeUpdatesSolid(
        optionsSolid.currentForm,
        mappedUpdatesSolid,
      );
    return {
      autoFillUpdates,
      conflicts,
      details: jsonDetailsForSolid(optionsSolid.result.scraped_data),
      mappedUpdates: mappedUpdatesSolid,
      pageFieldNames: scrapePageFieldNamesSolid(mappedUpdatesSolid),
      pendingImages: pendingScrapedImagesFromPreviewSolid(
        optionsSolid.result.images,
      ),
      source: resolveScrapeSourceSolid(optionsSolid.url),
    };
  },
  scrapeCountLabelSolid = function scrapeCountLabelSolid(
    countSolid: number,
  ): string {
    if (countSolid === 1) {
      return "field";
    }
    return "fields";
  },
  formatScrapeSummarySolid = function formatScrapeSummarySolid(optionsSolid: {
    readonly count: number;
    readonly reason: ScrapeSummaryReason;
    readonly source: string;
  }): string {
    if (optionsSolid.count) {
      return `Filled ${optionsSolid.count} ${scrapeCountLabelSolid(optionsSolid.count)} from ${optionsSolid.source}.`;
    }
    if (optionsSolid.reason === "kept") {
      return "No fields changed; the current values were kept.";
    }
    return `No fields changed; the note already matches ${optionsSolid.source}.`;
  },
  isCdpUnreachableErrorSolid = function isCdpUnreachableErrorSolid(
    errorSolid: unknown,
  ): boolean {
    const messageSolid = errorsModule.errorMessage(errorSolid);
    return /Unable to reach the configured CDP|CDP browser .* unavailable|json\/version|Received no response from the chromium|Browser tab vanished/i.test(
      messageSolid,
    );
  },
  SCRAPE_TOAST_MS = 4000,
  NO_FIELDS_MESSAGE =
    "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.",
  EMPTY_SCRAPE_DETAIL_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  scrapeResultReasonSolid = function scrapeResultReasonSolid(
    countSolid: number,
  ): ScrapeSummaryReason {
    if (countSolid) {
      return "filled";
    }
    return "kept";
  },
  scrapePlanReasonSolid = function scrapePlanReasonSolid(
    countSolid: number,
  ): ScrapeSummaryReason {
    if (countSolid) {
      return "filled";
    }
    return "match";
  },
  conflictReplacementUpdatesSolid = function conflictReplacementUpdatesSolid(
    conflicts: readonly ScrapeConflict[],
    selectionsSolid: Readonly<Record<string, ConflictDecision>>,
  ): Record<string, string> {
    const selectedUpdatesSolid: Record<string, string> = {};
    for (const conflictSolid of conflicts) {
      if (selectionsSolid[conflictSolid.fieldName] === "replace") {
        selectedUpdatesSolid[conflictSolid.fieldName] =
          conflictSolid.scrapedValue;
      }
    }
    return selectedUpdatesSolid;
  },
  selectionsForSolid = function selectionsForSolid(
    conflicts: readonly ScrapeConflict[],
    decisionSolid: ConflictDecision,
  ): Record<string, ConflictDecision> {
    const selectionsSolid: Record<string, ConflictDecision> = {};
    for (const conflictSolid of conflicts) {
      selectionsSolid[conflictSolid.fieldName] = decisionSolid;
    }
    return selectionsSolid;
  },
  autoPopulateErrorToastSolid = function autoPopulateErrorToastSolid(
    errorSolid: unknown,
  ): string {
    const messageSolid =
      errorsModule.errorMessage(errorSolid) || "Scraping failed.";
    if (/timed out|timeout .*exceeded/i.test(messageSolid)) {
      return scrapeTimeoutMessage;
    }
    return messageSolid;
  },
  applyScrapePlanMetadataSolid = function applyScrapePlanMetadataSolid(
    planSolid: ScrapePlan,
    settersSolid: {
      readonly setPendingScrapedImages: (
        images: Readonly<Record<string, string | undefined>>,
      ) => void;
      readonly setScrapeDetails: (details: DomainTypes.JsonValue) => void;
    },
  ): void {
    if (
      planSolid.details !== undefined &&
      planSolid.details !== null &&
      !EMPTY_SCRAPE_DETAIL_VALUES.has(planSolid.details)
    ) {
      settersSolid.setScrapeDetails(planSolid.details);
    }
    settersSolid.setPendingScrapedImages(planSolid.pendingImages);
  },
  applyScrapePlanFieldsSolid = function applyScrapePlanFieldsSolid(
    planSolid: ScrapePlan,
    actionsSolid: {
      readonly applyScrapedValues: (
        updates: Readonly<Record<string, string>>,
      ) => number;
      readonly openScrapeConflictOverlay: (
        conflicts: readonly ScrapeConflict[],
      ) => void;
      readonly reportScrapeResult: (reason: ScrapeSummaryReason) => void;
      readonly setScrapeProgress: (progress: ScrapeProgress) => void;
    },
  ): void {
    const autoFilledCountSolid = actionsSolid.applyScrapedValues(
      planSolid.autoFillUpdates,
    );
    actionsSolid.setScrapeProgress({
      count: autoFilledCountSolid,
      source: planSolid.source,
    });
    if (planSolid.conflicts.length > 0) {
      actionsSolid.openScrapeConflictOverlay(planSolid.conflicts);
      return;
    }
    actionsSolid.reportScrapeResult(
      scrapePlanReasonSolid(autoFilledCountSolid),
    );
  };

export type {
  ConflictDecision,
  ScrapeConflict,
  ScrapePlan,
  ScrapeProgress,
  ScrapeSummary,
  ScrapeSummaryReason,
};
export default {
  EMPTY_SCRAPE_DETAIL_VALUES,
  NO_FIELDS_MESSAGE,
  SCRAPE_TOAST_MS,
  applyScrapePlanFields: applyScrapePlanFieldsSolid,
  applyScrapePlanMetadata: applyScrapePlanMetadataSolid,
  autoPopulateErrorToast: autoPopulateErrorToastSolid,
  conflictReplacementUpdates: conflictReplacementUpdatesSolid,
  extractPmgDescriptionFields: extractPmgDescriptionFieldsSolid,
  formatScrapeSummary: formatScrapeSummarySolid,
  inferGradingCompany: inferGradingCompanySolid,
  isCdpUnreachableError: isCdpUnreachableErrorSolid,
  mapScrapedFields: mapScrapedFieldsSolid,
  pendingScrapedImagesFromPreview: pendingScrapedImagesFromPreviewSolid,
  planScrapeResult: planScrapeResultSolid,
  resolveScrapeUpdates: resolveScrapeUpdatesSolid,
  scrapePlanReason: scrapePlanReasonSolid,
  scrapeResultReason: scrapeResultReasonSolid,
  selectionsFor: selectionsForSolid,
  urlHostname: urlHostnameSolid,
};
