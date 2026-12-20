import { textValue } from "./text";
// Parses the PMG note description (e.g. "Romania, Banca Nationala,
// 500,000 Lei 2000-04 - Wmk: A. Vlaicu") into denomination and issue date.
const extractPmgDescriptionFields = function extractPmgDescriptionFields(
  value: unknown,
): {
  denomination?: string;
  issueDate?: string;
} {
  const normalized = textValue(value ?? "")
    .replaceAll(/\s+/g, " ")
    .trim();
  if (!normalized) {
    return {};
  }

  {
    const cleaned = normalized
      .replaceAll(/\s*"SPECIMEN"\s*/gi, " ")
      .replace(/\s+-\s+Wmk:\s*.+$/i, "")
      .replace(/\s+-\s*Printer:\s*.+$/i, "")
      // Multiples are listed after the date ("10,000 Lei 2000 - Sheet of 4"):
      // Strip the qualifier so the trailing date/denomination anchors match.
      .replace(/\s+-\s*(Uncut\s+)?Sheets?\s+of\s+\d+.*$/i, "")
      .replace(/\s+(Uncut\s+)?Sheets?\s+of\s+\d+\s*$/i, "")
      // Other descriptions end with a free-form qualifier ("- Navrom",
      // "- Harare"): drop trailing dash segments when the date sits before
      // Them. A dash followed by digits stays, as it continues a date range.
      .replace(/(\b(?:\d{3,4}|ND\s*\([^)]*\)))\s+-\s+(?!\d).+$/i, "$1")
      .trim();

    let issueDate: string | undefined = undefined,
      denominationSource = cleaned;
    {
      const ndMatch = /\bND\s*\(([^)]+)\)\s*$/i.exec(cleaned);
      if (ndMatch) {
        issueDate = ndMatch[1].trim();
        denominationSource = cleaned.slice(0, ndMatch.index).trim();
      } else {
        const trailingDateMatch = /(\d{4}(?:\s*-\s*\d{1,4})?)\s*$/.exec(
          cleaned,
        );
        if (trailingDateMatch) {
          issueDate = trailingDateMatch[1].replaceAll(/\s+/g, "");
          denominationSource = cleaned.slice(0, trailingDateMatch.index).trim();
        }
      }
    }

    // A catalog reference can sit between the denomination and the date
    // ("500 Lei SB445 1944"): strip it so the trailing amount anchor matches.
    // The token starts with letters and contains digits, so pure-alpha
    // Currency names ("Lei", "Mark") are untouched.
    denominationSource = denominationSource
      .replace(/\s+[A-Za-z]+-?\d+[A-Za-z0-9-]*$/, "")
      // "Pick Unlisted" is PMG's placeholder when no Pick number exists.
      .replace(/\s+Pick(?:\s+Unlisted)?$/i, "")
      .trim();

    // Match the trailing amount on the full source. Splitting on commas
    // Breaks thousands separators ("500,000 Lei" -> "000 Lei").
    {
      const denominationMatch =
          /(\d[\d,./]*\s+[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,2})\s*$/.exec(
            denominationSource,
          ),
        denomination = denominationMatch?.[1]?.trim() || undefined;

      return {
        denomination,
        issueDate,
      };
    }
  }
};

export { extractPmgDescriptionFields };
