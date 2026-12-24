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

const stripCatalogPrefix = function stripCatalogPrefix(
    trimmed: string,
  ): string {
    return trimmed
      .replace(/^pick\s*/i, "")
      .replace(/^p\s*/i, "")
      .trim();
  },
  formatCompactCatalogNumber = function formatCompactCatalogNumber(
    bare: string,
    isCompact: boolean,
  ): string {
    if (isCompact) {
      if (bare) {
        return `P${bare}`;
      }
      return "";
    }
    return `Pick ${bare}`.trim();
  },
  formatShowcaseCatalogNumber = function formatShowcaseCatalogNumber({
    compact = false,
    value,
  }: { readonly compact?: boolean; readonly value?: unknown } = {}): string {
    const trimmed = textValue(value ?? "").trim();

    if (!trimmed) {
      return "";
    }
    return formatCompactCatalogNumber(stripCatalogPrefix(trimmed), compact);
  },
  showcaseNoteDisplayParts = function showcaseNoteDisplayParts(
    note: ShowcaseNoteLabelSource | undefined,
  ): readonly string[] {
    const denomination = (note?.denomination ?? "").trim(),
      catalogNumber = formatShowcaseCatalogNumber({
        value: note?.catalog_number,
      }),
      issueDate = (note?.issue_date ?? "").trim();

    return [denomination, catalogNumber, issueDate].filter(Boolean);
  },
  // A showcase card's title, in the order the bar reads: the catalog number is
  // The position's identifier and leads, the issue date follows, and the
  // Denomination closes the line.
  showcaseNoteTitleParts = function showcaseNoteTitleParts(
    note: ShowcaseNoteLabelSource | undefined,
    { compact = false }: { readonly compact?: boolean } = {},
  ): readonly string[] {
    const catalogNumber = formatShowcaseCatalogNumber({
        compact,
        value: note?.catalog_number,
      }),
      issueDate = (note?.issue_date ?? "").trim(),
      denomination = (note?.denomination ?? "").trim();

    return [catalogNumber, issueDate, denomination].filter(Boolean);
  },
  showcaseNoteLabelsModule = {
    formatShowcaseCatalogNumber,
    showcaseNoteDisplayParts,
    showcaseNoteTitleParts,
  };

export default showcaseNoteLabelsModule;
