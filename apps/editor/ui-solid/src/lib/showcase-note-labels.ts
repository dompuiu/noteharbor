import textValue from "./text";
// Shared showcase note label parts. A note's caption shows the denomination,
// The catalog number, and the issue date in that order; the catalog number
// Renders with its Pick prefix (`17` -> `Pick 17`, `22a` -> `Pick 22a`).
// Values already carrying a `P`/`Pick` prefix are normalized so stored `P17`
// Or `Pick17` never becomes `Pick Pick 17`.
//
// `compact` shortens the prefix to `P` (`P17`) for a small card's title bar,
// Where the whole line has to survive in about 130px.
interface ShowcaseNoteLabelSource {
  readonly catalog_number?: string;
  readonly denomination?: string;
  readonly issue_date?: string;
}

const stripCatalogPrefixSolid = function stripCatalogPrefixSolid(
    trimmedSolid: string,
  ): string {
    return trimmedSolid
      .replace(/^pick\s*/i, "")
      .replace(/^p\s*/i, "")
      .trim();
  },
  formatCompactCatalogNumberSolid = function formatCompactCatalogNumberSolid(
    bareSolid: string,
    isCompactSolid: boolean,
  ): string {
    if (isCompactSolid) {
      if (bareSolid) {
        return `P${bareSolid}`;
      }
      return "";
    }
    return `Pick ${bareSolid}`.trim();
  },
  formatShowcaseCatalogNumberSolid = function formatShowcaseCatalogNumberSolid({
    compact: compactSolid = false,
    value: valueSolid,
  }: { readonly compact?: boolean; readonly value?: unknown } = {}): string {
    const trimmedSolid = textValue(valueSolid ?? "").trim();

    if (!trimmedSolid) {
      return "";
    }
    return formatCompactCatalogNumberSolid(
      stripCatalogPrefixSolid(trimmedSolid),
      compactSolid,
    );
  },
  showcaseNoteDisplayPartsSolid = function showcaseNoteDisplayPartsSolid(
    noteSolid: ShowcaseNoteLabelSource | undefined,
  ): readonly string[] {
    const denominationSolid = (noteSolid?.denomination ?? "").trim(),
      catalogNumberSolid = formatShowcaseCatalogNumberSolid({
        value: noteSolid?.catalog_number,
      }),
      issueDateSolid = (noteSolid?.issue_date ?? "").trim();

    return [denominationSolid, catalogNumberSolid, issueDateSolid].filter(
      Boolean,
    );
  },
  // A showcase card's title, in the order the bar reads: the catalog number is
  // The position's identifier and leads, the issue date follows, and the
  // Denomination closes the line.
  showcaseNoteTitlePartsSolid = function showcaseNoteTitlePartsSolid(
    noteSolid: ShowcaseNoteLabelSource | undefined,
    { compact: compactSolid = false }: { readonly compact?: boolean } = {},
  ): readonly string[] {
    const catalogNumberSolid = formatShowcaseCatalogNumberSolid({
        compact: compactSolid,
        value: noteSolid?.catalog_number,
      }),
      issueDateSolid = (noteSolid?.issue_date ?? "").trim(),
      denominationSolid = (noteSolid?.denomination ?? "").trim();

    return [catalogNumberSolid, issueDateSolid, denominationSolid].filter(
      Boolean,
    );
  },
  showcaseNoteLabelsModuleSolid = {
    formatShowcaseCatalogNumber: formatShowcaseCatalogNumberSolid,
    showcaseNoteDisplayParts: showcaseNoteDisplayPartsSolid,
    showcaseNoteTitleParts: showcaseNoteTitlePartsSolid,
  };

export default showcaseNoteLabelsModuleSolid;
