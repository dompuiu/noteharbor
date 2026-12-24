import textValue from "./text";

interface ParsedPmgIssueDate {
  readonly denominationSource: string;
  readonly issueDate: string | undefined;
}

interface PmgDescriptionFields {
  readonly denomination?: string;
  readonly issueDate?: string;
}
// Parses the PMG note description (e.g. "Romania, Banca Nationala,
// 500,000 Lei 2000-04 - Wmk: A. Vlaicu") into denomination and issue date.
const normalizePmgDescription = function normalizePmgDescription(
    value: unknown,
  ): string {
    return textValue(value ?? "")
      .replaceAll(/\s+/g, " ")
      .trim();
  },
  // Multiples are listed after the date ("10,000 Lei 2000 - Sheet of 4"):
  // Strip the qualifier so the trailing date/denomination anchors match.
  // Other descriptions end with a free-form qualifier ("- Navrom",
  // "- Harare"): drop trailing dash segments when the date sits before
  // Them. A dash followed by digits stays, as it continues a date range.
  cleanPmgDescription = function cleanPmgDescription(
    normalized: string,
  ): string {
    return normalized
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
  parsePmgIssueDate = function parsePmgIssueDate(
    cleaned: string,
  ): ParsedPmgIssueDate {
    const ndMatch = /\bND\s*\((?<date>[^)]+)\)\s*$/i.exec(cleaned),
      trailingDateMatch = /(?<date>\d{4}(?:\s*-\s*\d{1,4})?)\s*$/.exec(cleaned);

    if (ndMatch) {
      return {
        denominationSource: cleaned.slice(0, ndMatch.index).trim(),
        issueDate: ndMatch[1].trim(),
      };
    }
    if (trailingDateMatch) {
      return {
        denominationSource: cleaned.slice(0, trailingDateMatch.index).trim(),
        issueDate: trailingDateMatch[1].replaceAll(/\s+/g, ""),
      };
    }
    return { denominationSource: cleaned, issueDate: undefined };
  },
  stripPmgCatalogReferences = function stripPmgCatalogReferences(
    denominationSource: string,
  ): string {
    // A catalog reference can sit between the denomination and the date
    // ("500 Lei SB445 1944"): strip it so the trailing amount anchor matches.
    // The token starts with letters and contains digits, so pure-alpha
    // Currency names ("Lei", "Mark") are untouched.
    return (
      denominationSource
        .replace(/\s+[A-Za-z]+-?\d+[A-Za-z0-9-]*$/, "")
        // "Pick Unlisted" is PMG's placeholder when no Pick number exists.
        .replace(/\s+Pick(?:\s+Unlisted)?$/i, "")
        .trim()
    );
  },
  matchPmgDenomination = function matchPmgDenomination(
    denominationSource: string,
  ): string | undefined {
    // Match the trailing amount on the full source. Splitting on commas
    // Breaks thousands separators ("500,000 Lei" -> "000 Lei").
    const denominationMatch =
        /(?<denomination>\d[\d,./]*\s+[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,2})\s*$/.exec(
          denominationSource,
        ),
      denomination = denominationMatch?.[1]?.trim();

    if (denomination === undefined || denomination === "") {
      return undefined;
    }
    return denomination;
  },
  extractPmgDescriptionFields = function extractPmgDescriptionFields(
    value?: unknown,
  ): PmgDescriptionFields {
    const normalized = normalizePmgDescription(value),
      cleaned = cleanPmgDescription(normalized),
      { denominationSource, issueDate } = parsePmgIssueDate(cleaned);

    if (!normalized) {
      return {};
    }

    return {
      denomination: matchPmgDenomination(
        stripPmgCatalogReferences(denominationSource),
      ),
      issueDate,
    };
  };

export default extractPmgDescriptionFields;
